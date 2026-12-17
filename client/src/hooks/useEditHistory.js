import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  HISTORY_GROUP_WINDOW_MS,
  recordHistoryEntry,
  groupEntriesIntoRecords,
  hydrateEditorJson,
  formatHistoryFullTimestamp,
} from '../utils/editHistory';

// ==========================================
// HOOK THEO DÕI, GHI & KHÔI PHỤC LỊCH SỬ CHỈNH SỬA (CỬA SỔ 5 PHÚT)
// ==========================================
export function useEditHistory({
  doc,
  viewState,
  roomId,
  editor,
  editorRef,
  currentUserRef,
  effectiveReadOnly,
  decryptErrorRef,
  hasSyncedHistoryRef,
  initialBaselineRef,
  hasEditedInRoomRef,
  setTitle,
  onShowToast,
}) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyEntries, setHistoryEntries] = useState([]);
  const isHistoryOpenRef = useRef(false);
  isHistoryOpenRef.current = isHistoryOpen;

  const historyTimerRef = useRef(null);
  const hasPendingHistoryEditRef = useRef(false);
  const isRestoringHistoryRef = useRef(false);

  // Reset khi chuyển tài liệu hoặc phòng
  useEffect(() => {
    hasEditedInRoomRef.current = false;
    hasPendingHistoryEditRef.current = false;
    initialBaselineRef.current = null;
    setIsHistoryOpen(false);
  }, [roomId, doc, hasEditedInRoomRef, initialBaselineRef]);

  // Lắng nghe mảng lịch sử E2EE trong Y.Doc
  useEffect(() => {
    const yHistory = doc.getArray('edit-history');
    setHistoryEntries(yHistory.toArray());

    const handleHistoryObserve = () => {
      setHistoryEntries(yHistory.toArray());
    };

    yHistory.observe(handleHistoryObserve);
    return () => {
      yHistory.unobserve(handleHistoryObserve);
    };
  }, [doc]);

  const historyRecords = useMemo(
    () => groupEntriesIntoRecords(historyEntries, HISTORY_GROUP_WINDOW_MS),
    [historyEntries]
  );

  // Chụp mốc gốc ban đầu cho bản nháp cục bộ
  useEffect(() => {
    if (viewState === 'LOCAL') {
      hasSyncedHistoryRef.current = true;
      if (editor && !editor.isDestroyed && !initialBaselineRef.current) {
        initialBaselineRef.current = {
          title: doc.getText('title').toString(),
          snapshot: editor.getJSON(),
        };
      }
    } else {
      hasSyncedHistoryRef.current = false;
    }
  }, [viewState, doc, editor, hasSyncedHistoryRef, initialBaselineRef]);

  const flushPendingHistoryRecord = useCallback(() => {
    if (historyTimerRef.current) {
      clearTimeout(historyTimerRef.current);
      historyTimerRef.current = null;
    }
    if (!hasPendingHistoryEditRef.current) return;
    if (!doc || doc.isDestroyed) return;
    if (!editorRef.current || editorRef.current.isDestroyed) return;
    if (effectiveReadOnly || decryptErrorRef.current || !hasSyncedHistoryRef.current) {
      hasPendingHistoryEditRef.current = false;
      return;
    }

    const user = currentUserRef.current;
    const recorded = recordHistoryEntry(
      doc,
      {
        authorId: user.id,
        authorName: user.name,
        authorColor: user.color,
        title: doc.getText('title').toString(),
        snapshot: editorRef.current.getJSON(),
        timestamp: Date.now(),
        baselineTitle: initialBaselineRef.current?.title,
        baselineSnapshot: initialBaselineRef.current?.snapshot,
      },
      HISTORY_GROUP_WINDOW_MS
    );

    hasPendingHistoryEditRef.current = false;
    if (recorded) {
      hasEditedInRoomRef.current = true;
    }
  }, [
    doc,
    effectiveReadOnly,
    editorRef,
    currentUserRef,
    decryptErrorRef,
    hasSyncedHistoryRef,
    initialBaselineRef,
    hasEditedInRoomRef,
  ]);

  // Lắng nghe chỉnh sửa cục bộ (nội dung & tiêu đề) và ghi lịch sử sau 1.2s ngừng gõ
  useEffect(() => {
    const handleDocEditForHistory = (_update, origin) => {
      if (
        origin === 'remote' ||
        origin === 'remote-sync' ||
        origin === 'chat-message' ||
        origin === 'edit-history' ||
        origin === 'doc-config' ||
        isRestoringHistoryRef.current
      ) {
        return;
      }
      if (!hasSyncedHistoryRef.current || effectiveReadOnly || decryptErrorRef.current) {
        return;
      }

      hasPendingHistoryEditRef.current = true;
      if (historyTimerRef.current) {
        clearTimeout(historyTimerRef.current);
      }
      historyTimerRef.current = setTimeout(() => {
        historyTimerRef.current = null;
        flushPendingHistoryRecord();
      }, 1200);
    };

    const handleBeforeUnload = () => {
      flushPendingHistoryRecord();
    };

    doc.on('update', handleDocEditForHistory);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      doc.off('update', handleDocEditForHistory);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      flushPendingHistoryRecord();
    };
  }, [doc, effectiveReadOnly, decryptErrorRef, flushPendingHistoryRecord]);

  const restoreHistoryRecord = useCallback(
    (record) => {
      if (!record?.finalEntry || !editorRef.current || editorRef.current.isDestroyed) return;
      if (effectiveReadOnly || decryptErrorRef.current) return;

      flushPendingHistoryRecord();

      const assetsMap = doc.getMap('edit-history-assets');
      const restoredJson = hydrateEditorJson(record.finalEntry.snapshot, assetsMap);
      const restoredTitle = record.finalEntry.title || 'Văn bản không tiêu đề';

      isRestoringHistoryRef.current = true;
      try {
        const yTitle = doc.getText('title');
        doc.transact(() => {
          yTitle.delete(0, yTitle.length);
          yTitle.insert(0, restoredTitle);
        });
        setTitle(restoredTitle);

        if (restoredJson) {
          editorRef.current.commands.setContent(restoredJson, false);
        }
      } finally {
        isRestoringHistoryRef.current = false;
      }

      const user = currentUserRef.current;
      recordHistoryEntry(
        doc,
        {
          authorId: user.id,
          authorName: user.name,
          authorColor: user.color,
          title: restoredTitle,
          snapshot: editorRef.current.getJSON(),
          timestamp: Date.now(),
          isRestore: true,
          restoredFromTime: record.savedAt,
        },
        HISTORY_GROUP_WINDOW_MS
      );
      hasEditedInRoomRef.current = true;
      setIsHistoryOpen(false);

      if (onShowToast) {
        onShowToast(
          `Đã khôi phục tài liệu về bản ghi lúc ${formatHistoryFullTimestamp(record.savedAt)}!`,
          'info'
        );
      }
    },
    [
      doc,
      effectiveReadOnly,
      editorRef,
      currentUserRef,
      decryptErrorRef,
      flushPendingHistoryRecord,
      setTitle,
      onShowToast,
    ]
  );

  return {
    isHistoryOpen,
    setIsHistoryOpen,
    isHistoryOpenRef,
    historyRecords,
    flushPendingHistoryRecord,
    restoreHistoryRecord,
  };
}
