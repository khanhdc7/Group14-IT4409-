import { useState, useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { Shield } from 'lucide-react';

import {
  CREATOR_FLAG_PREFIX,
  deriveAESKey,
  saveCreatorKeyToStorage,
  loadCreatorKeyFromStorage,
  clearCreatorSession,
} from './utils/crypto';
import {
  ACTIVE_LOCAL_DOC_KEY,
  extractDocPreview,
  saveHostDocs,
  saveDraftState,
  loadDraftStateIntoDoc,
  deleteDraftState,
  getInitialAppState,
} from './utils/hostStorage';

import Workspace from './components/Workspace';
import HostDocumentsDrawer from './components/HostDocumentsDrawer';
import {
  Toast,
  ShareModal,
  JoinRoomModal,
  UnlockScreen,
} from './components/RoomModals';

import './index.css';
import './App.css';

// ==========================================
// BỘ ĐIỀU HƯỚNG TRẠNG THÁI CHÍNH (App Root)
// ==========================================
export default function App() {
  const [bootState] = useState(() => getInitialAppState());
  const [doc, setDoc] = useState(() => bootState.initialDoc);
  const [hostDocs, setHostDocs] = useState(() => bootState.initialHostDocs);
  const [activeDocId, setActiveDocId] = useState(() => bootState.initialActiveDocId);

  const [viewState, setViewState] = useState(() => bootState.initialViewState);
  const [roomId, setRoomId] = useState(() => bootState.initialRoomId);
  const [aesKey, setAesKey] = useState(null);
  const [isCreator, setIsCreator] = useState(() => bootState.initialIsCreator);

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isDocsDrawerOpen, setIsDocsDrawerOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const docRef = useRef(doc);
  const hostDocsRef = useRef(hostDocs);
  const activeDocIdRef = useRef(activeDocId);
  const viewStateRef = useRef(viewState);
  const roomIdRef = useRef(roomId);
  const isCreatorRef = useRef(isCreator);
  const deletedDocIdsRef = useRef(new Set());
  const saveTimerRef = useRef(null);

  const cancelPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, []);

  const replaceDoc = useCallback((nextDoc) => {
    const prevDoc = docRef.current;
    docRef.current = nextDoc;
    setDoc(nextDoc);
    // Chỉ hủy Y.Doc CŨ sau khi đã đổi sang doc mới (không bao giờ hủy doc đang dùng trong StrictMode)
    if (prevDoc && prevDoc !== nextDoc) {
      setTimeout(() => {
        if (docRef.current !== prevDoc && !prevDoc.isDestroyed) {
          try {
            prevDoc.destroy();
          } catch {
            // Bỏ qua nếu doc đã được dọn trước đó
          }
        }
      }, 100);
    }
  }, []);

  useEffect(() => {
    docRef.current = doc;
    hostDocsRef.current = hostDocs;
    activeDocIdRef.current = activeDocId;
    viewStateRef.current = viewState;
    roomIdRef.current = roomId;
    isCreatorRef.current = isCreator;
  }, [doc, hostDocs, activeDocId, viewState, roomId, isCreator]);

  const commitHostDocs = useCallback((nextDocs) => {
    hostDocsRef.current = nextDocs;
    saveHostDocs(nextDocs);
    setHostDocs(nextDocs);
  }, []);

  // Lưu bản nháp mặc định ban đầu (chỉ chạy khi khởi tạo lần đầu chưa có dữ liệu)
  useEffect(() => {
    if (bootState.needsInitialPersist) {
      saveHostDocs(bootState.initialHostDocs);
    }
    if (bootState.initialViewState === 'LOCAL' && bootState.initialActiveDocId) {
      localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, bootState.initialActiveDocId);
    }
  }, [bootState]);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  }, []);

  // Lưu nhanh trạng thái hiện tại của văn bản đang mở vào danh sách của host
  const persistDocSnapshot = useCallback(
    (targetDoc, currentViewState, currentRoomId, currentIsCreator, explicitDocId = undefined) => {
      if (!currentIsCreator || !targetDoc || targetDoc.isDestroyed) return;
      if (currentViewState !== 'LOCAL' && currentViewState !== 'SHARED') return;

      const currentActiveId = explicitDocId !== undefined ? explicitDocId : activeDocIdRef.current;
      if (currentActiveId && deletedDocIdsRef.current.has(currentActiveId)) {
        return;
      }

      const currentTitle = targetDoc.getText('title').toString().trim() || 'Văn bản không tiêu đề';
      const currentPreview = extractDocPreview(targetDoc);
      const hasContent = currentTitle !== 'Văn bản không tiêu đề' || currentPreview.length > 0;

      const prevDocs = hostDocsRef.current;
      let existingIndex = -1;
      if (currentViewState === 'SHARED' && currentRoomId) {
        existingIndex = prevDocs.findIndex((d) => d.roomId === currentRoomId);
      } else if (currentActiveId) {
        existingIndex = prevDocs.findIndex((d) => d.id === currentActiveId);
      }

      const now = Date.now();
      let resolvedId = existingIndex !== -1 ? prevDocs[existingIndex].id : currentActiveId;
      let nextDocs;

      if (existingIndex !== -1) {
        const existing = prevDocs[existingIndex];
        if (currentViewState === 'SHARED' && !hasContent) {
          return;
        }
        const updatedItem = {
          ...existing,
          title: currentTitle,
          preview: currentPreview,
          type: currentViewState === 'SHARED' ? 'SHARED' : 'LOCAL',
          roomId: currentViewState === 'SHARED' ? currentRoomId : null,
          updatedAt: now,
        };
        nextDocs = [
          updatedItem,
          ...prevDocs.slice(0, existingIndex),
          ...prevDocs.slice(existingIndex + 1),
        ];
      } else {
        if (currentViewState === 'LOCAL' && !hasContent) {
          return;
        }
        resolvedId = resolvedId || crypto.randomUUID();
        if (explicitDocId === undefined || explicitDocId === activeDocIdRef.current) {
          activeDocIdRef.current = resolvedId;
          setActiveDocId(resolvedId);
        }
        if (currentViewState === 'LOCAL') {
          localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, resolvedId);
        }
        const newItem = {
          id: resolvedId,
          type: currentViewState === 'SHARED' ? 'SHARED' : 'LOCAL',
          roomId: currentViewState === 'SHARED' ? currentRoomId : null,
          title: currentTitle,
          preview: currentPreview,
          createdAt: now,
          updatedAt: now,
        };
        nextDocs = [newItem, ...prevDocs];
      }

      if (currentViewState === 'LOCAL' && resolvedId) {
        const saved = saveDraftState(resolvedId, targetDoc);
        if (!saved) {
          showToast(
            'Bộ nhớ trình duyệt đã đầy (có thể do nhiều ảnh lớn). Hãy xóa bớt bản nháp cũ để tránh mất dữ liệu.',
            'warning'
          );
        }
      }
      commitHostDocs(nextDocs);
    },
    [commitHostDocs, showToast]
  );

  // Tự động cập nhật tiêu đề, trích đoạn & lưu bản nháp cục bộ khi host chỉnh sửa
  useEffect(() => {
    if (!isCreator) return;
    if (viewState !== 'LOCAL' && viewState !== 'SHARED') return;

    const boundDoc = doc;
    const boundDocId = activeDocId;
    const boundViewState = viewState;
    const boundRoomId = roomId;

    const handleDocUpdate = () => {
      cancelPendingSave();
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        if (docRef.current !== boundDoc) return;
        persistDocSnapshot(boundDoc, boundViewState, boundRoomId, true, boundDocId);
      }, 300);
    };

    const handleBeforeUnload = () => {
      cancelPendingSave();
      if (boundViewState === 'LOCAL' && boundDocId && !deletedDocIdsRef.current.has(boundDocId)) {
        saveDraftState(boundDocId, boundDoc);
      }
    };

    boundDoc.on('update', handleDocUpdate);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      boundDoc.off('update', handleDocUpdate);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      cancelPendingSave();
    };
  }, [doc, activeDocId, isCreator, viewState, roomId, persistDocSnapshot, cancelPendingSave]);

  // Tự động khôi phục phiên E2EE cho chủ phòng khi reload trang mà không cần nhập lại mật khẩu
  useEffect(() => {
    if (viewState !== 'RESTORING' || !roomId) return;

    let isCancelled = false;
    (async () => {
      try {
        const restoredKey = await loadCreatorKeyFromStorage(roomId);
        if (isCancelled) return;
        if (restoredKey) {
          setAesKey(restoredKey);
          setIsCreator(true);
          setViewState('SHARED');
        } else {
          clearCreatorSession(roomId, false);
          setViewState('LOCKED');
        }
      } catch (err) {
        console.error('Lỗi khôi phục phiên chủ phòng:', err);
        if (isCancelled) return;
        clearCreatorSession(roomId, false);
        setViewState('LOCKED');
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [viewState, roomId]);

  const handleCreateNewDoc = useCallback(() => {
    cancelPendingSave();
    const wasShared = viewStateRef.current === 'SHARED' && isCreatorRef.current;

    if (viewStateRef.current === 'LOCAL' && isCreatorRef.current) {
      persistDocSnapshot(docRef.current, 'LOCAL', null, true, activeDocIdRef.current);
    }

    const now = Date.now();
    const newId = crypto.randomUUID();
    const newEntry = {
      id: newId,
      type: 'LOCAL',
      roomId: null,
      title: 'Văn bản không tiêu đề',
      preview: '',
      createdAt: now,
      updatedAt: now,
    };

    commitHostDocs([newEntry, ...hostDocsRef.current]);

    activeDocIdRef.current = newId;
    setActiveDocId(newId);
    localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, newId);

    replaceDoc(new Y.Doc());
    setRoomId(null);
    setAesKey(null);
    setIsCreator(true);
    setViewState('LOCAL');
    setIsDocsDrawerOpen(false);

    window.history.pushState({}, '', window.location.pathname);
    showToast(
      wasShared
        ? 'Đã tạo bản nháp mới! Phòng cũ vẫn được lưu trong Văn bản của tôi.'
        : 'Đã tạo văn bản mới và thêm vào danh sách!',
      'info'
    );
  }, [cancelPendingSave, commitHostDocs, persistDocSnapshot, replaceDoc, showToast]);

  const handleSelectDoc = useCallback(
    async (item) => {
      if (!item) return;

      const isAlreadyOpen =
        (item.type === 'LOCAL' &&
          viewStateRef.current === 'LOCAL' &&
          activeDocIdRef.current === item.id) ||
        (item.type === 'SHARED' &&
          viewStateRef.current === 'SHARED' &&
          roomIdRef.current === item.roomId);

      if (isAlreadyOpen) {
        setIsDocsDrawerOpen(false);
        return;
      }

      cancelPendingSave();

      if (viewStateRef.current === 'LOCAL' && isCreatorRef.current) {
        persistDocSnapshot(docRef.current, 'LOCAL', null, true, activeDocIdRef.current);
      }

      if (item.type === 'LOCAL') {
        const nextDoc = new Y.Doc();
        loadDraftStateIntoDoc(item.id, nextDoc);

        activeDocIdRef.current = item.id;
        setActiveDocId(item.id);
        localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, item.id);

        replaceDoc(nextDoc);
        setRoomId(null);
        setAesKey(null);
        setIsCreator(true);
        setViewState('LOCAL');
        setIsDocsDrawerOpen(false);

        window.history.pushState({}, '', window.location.pathname);
        return;
      }

      if (item.type === 'SHARED' && item.roomId) {
        const targetRoomId = item.roomId;
        setIsDocsDrawerOpen(false);

        try {
          const savedKey = await loadCreatorKeyFromStorage(targetRoomId);
          if (savedKey) {
            cancelPendingSave();
            localStorage.setItem(CREATOR_FLAG_PREFIX + targetRoomId, 'true');
            activeDocIdRef.current = item.id;
            setActiveDocId(item.id);
            replaceDoc(new Y.Doc());
            setRoomId(targetRoomId);
            setAesKey(savedKey);
            setIsCreator(true);
            setViewState('SHARED');
            window.history.pushState({}, '', `?room=${targetRoomId}`);
            return;
          }
        } catch (err) {
          console.error('Lỗi nạp khóa phòng từ bộ nhớ:', err);
          clearCreatorSession(targetRoomId, false);
        }

        cancelPendingSave();
        localStorage.setItem(CREATOR_FLAG_PREFIX + targetRoomId, 'true');
        activeDocIdRef.current = item.id;
        setActiveDocId(item.id);
        replaceDoc(new Y.Doc());
        setRoomId(targetRoomId);
        setAesKey(null);
        setIsCreator(true);
        setViewState('LOCKED');
        window.history.pushState({}, '', `?room=${targetRoomId}`);
      }
    },
    [cancelPendingSave, persistDocSnapshot, replaceDoc]
  );

  const handleDeleteDoc = useCallback(
    (item) => {
      if (!item) return;

      deletedDocIdsRef.current.add(item.id);

      if (item.type === 'LOCAL') {
        deleteDraftState(item.id);
      } else if (item.type === 'SHARED' && item.roomId) {
        clearCreatorSession(item.roomId, true);
      }

      const isDeletingActive =
        activeDocIdRef.current === item.id ||
        (item.type === 'SHARED' &&
          viewStateRef.current === 'SHARED' &&
          roomIdRef.current === item.roomId);

      const nextDocs = hostDocsRef.current.filter((d) => d.id !== item.id);
      commitHostDocs(nextDocs);

      if (isDeletingActive) {
        cancelPendingSave();
        const remainingLocal = nextDocs
          .filter((d) => d.type === 'LOCAL')
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        const fallbackLocalDoc = remainingLocal[0] || null;

        if (fallbackLocalDoc) {
          const nextDoc = new Y.Doc();
          loadDraftStateIntoDoc(fallbackLocalDoc.id, nextDoc);
          activeDocIdRef.current = fallbackLocalDoc.id;
          setActiveDocId(fallbackLocalDoc.id);
          localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, fallbackLocalDoc.id);
          replaceDoc(nextDoc);
        } else {
          activeDocIdRef.current = null;
          setActiveDocId(null);
          localStorage.removeItem(ACTIVE_LOCAL_DOC_KEY);
          replaceDoc(new Y.Doc());
        }
        setRoomId(null);
        setAesKey(null);
        setIsCreator(true);
        setViewState('LOCAL');
        window.history.pushState({}, '', window.location.pathname);
      }

      showToast(
        item.type === 'LOCAL'
          ? `Đã xóa bản nháp "${item.title || 'Văn bản không tiêu đề'}".`
          : `Đã xóa "${item.title || 'Văn bản không tiêu đề'}" khỏi danh sách văn bản.`,
        'info'
      );
    },
    [cancelPendingSave, commitHostDocs, replaceDoc, showToast]
  );

  const handleCreateShare = async (password) => {
    cancelPendingSave();
    const newRoomId = crypto.randomUUID().split('-')[0];
    const key = await deriveAESKey(password, newRoomId, true);

    localStorage.setItem(CREATOR_FLAG_PREFIX + newRoomId, 'true');
    await saveCreatorKeyToStorage(newRoomId, key);

    const currentTitle = doc.getText('title').toString().trim() || 'Văn bản không tiêu đề';
    const currentPreview = extractDocPreview(doc);
    const currentId = activeDocIdRef.current;
    const now = Date.now();
    const targetId = currentId || crypto.randomUUID();

    deleteDraftState(targetId);
    localStorage.removeItem(ACTIVE_LOCAL_DOC_KEY);
    activeDocIdRef.current = targetId;
    setActiveDocId(targetId);

    const prevDocs = hostDocsRef.current;
    const idx = prevDocs.findIndex((d) => d.id === targetId);
    const updatedItem = {
      id: targetId,
      type: 'SHARED',
      roomId: newRoomId,
      title: currentTitle,
      preview: currentPreview,
      createdAt: idx !== -1 ? prevDocs[idx].createdAt : now,
      updatedAt: now,
    };
    const nextDocs =
      idx !== -1
        ? [updatedItem, ...prevDocs.slice(0, idx), ...prevDocs.slice(idx + 1)]
        : [updatedItem, ...prevDocs];
    commitHostDocs(nextDocs);

    setRoomId(newRoomId);
    setAesKey(key);
    setIsCreator(true);
    setViewState('SHARED');
    setIsShareModalOpen(false);

    window.history.pushState({}, '', `?room=${newRoomId}`);
    showToast(`Đã tạo phòng bảo mật "${newRoomId}" thành công!`, 'info');
  };

  const handleJoinByCode = async (targetRoomId, password) => {
    cancelPendingSave();
    const key = await deriveAESKey(password, targetRoomId, false);

    if (viewStateRef.current === 'LOCAL' && isCreatorRef.current) {
      persistDocSnapshot(docRef.current, 'LOCAL', null, true, activeDocIdRef.current);
    }

    activeDocIdRef.current = null;
    setActiveDocId(null);

    replaceDoc(new Y.Doc());
    setRoomId(targetRoomId);
    setAesKey(key);
    setIsCreator(false);
    setViewState('SHARED');
    setIsJoinModalOpen(false);

    window.history.pushState({}, '', `?room=${targetRoomId}&join=1`);
    showToast(`Đã kết nối vào phòng "${targetRoomId}" với vai trò người cộng tác!`, 'info');
  };

  const handleUnlockJoin = async (password) => {
    cancelPendingSave();
    const currentParams = new URLSearchParams(window.location.search);
    const isGuestInvite =
      currentParams.get('join') === '1' || currentParams.get('role') === 'guest';
    const wasCreator =
      !isGuestInvite &&
      (localStorage.getItem(CREATOR_FLAG_PREFIX + roomId) === 'true' ||
        hostDocsRef.current.some((d) => d.roomId === roomId));
    const key = await deriveAESKey(password, roomId, wasCreator);
    if (wasCreator) {
      localStorage.setItem(CREATOR_FLAG_PREFIX + roomId, 'true');
      await saveCreatorKeyToStorage(roomId, key);
    }
    const matchedDoc = wasCreator ? hostDocs.find((d) => d.roomId === roomId) : null;
    activeDocIdRef.current = matchedDoc ? matchedDoc.id : null;
    setActiveDocId(matchedDoc ? matchedDoc.id : null);

    replaceDoc(new Y.Doc());
    setAesKey(key);
    setIsCreator(wasCreator);
    setViewState('SHARED');
  };

  const handleStopShare = useCallback(
    (resetDocument = false, closedRoomId = null) => {
      cancelPendingSave();
      if (resetDocument === true) {
        if (closedRoomId) {
          const nextDocs = hostDocsRef.current.filter((d) => d.roomId !== closedRoomId);
          commitHostDocs(nextDocs);
        }
        activeDocIdRef.current = null;
        setActiveDocId(null);
        localStorage.removeItem(ACTIVE_LOCAL_DOC_KEY);
        replaceDoc(new Y.Doc());
      } else {
        const currentDoc = docRef.current;
        const yChat = currentDoc.getArray('room-chat');
        const yProfiles = currentDoc.getMap('user-profiles');
        if (yChat.length > 0 || yProfiles.size > 0) {
          currentDoc.transact(() => {
            if (yChat.length > 0) yChat.delete(0, yChat.length);
            Array.from(yProfiles.keys()).forEach((k) => yProfiles.delete(k));
          });
        }
        const currentRoom = roomIdRef.current;
        const currentTitle =
          currentDoc.getText('title').toString().trim() || 'Văn bản không tiêu đề';
        const currentPreview = extractDocPreview(currentDoc);
        const now = Date.now();

        const prevDocs = hostDocsRef.current;
        const idx = prevDocs.findIndex(
          (d) => (currentRoom && d.roomId === currentRoom) || d.id === activeDocIdRef.current
        );
        const resolvedId =
          idx !== -1 ? prevDocs[idx].id : activeDocIdRef.current || crypto.randomUUID();
        activeDocIdRef.current = resolvedId;
        setActiveDocId(resolvedId);
        localStorage.setItem(ACTIVE_LOCAL_DOC_KEY, resolvedId);
        saveDraftState(resolvedId, currentDoc);

        const updatedItem = {
          id: resolvedId,
          type: 'LOCAL',
          roomId: null,
          title: currentTitle,
          preview: currentPreview,
          createdAt: idx !== -1 ? prevDocs[idx].createdAt : now,
          updatedAt: now,
        };
        const nextDocs =
          idx !== -1
            ? [updatedItem, ...prevDocs.slice(0, idx), ...prevDocs.slice(idx + 1)]
            : [updatedItem, ...prevDocs];
        commitHostDocs(nextDocs);
      }

      setViewState('LOCAL');
      setRoomId(null);
      setAesKey(null);
      setIsCreator(true);
      window.history.pushState({}, '', window.location.pathname);
    },
    [cancelPendingSave, commitHostDocs, replaceDoc]
  );

  // Xóa văn bản đang mở trực tiếp từ menu dropdown ở logo
  const handleDeleteCurrentDoc = useCallback(() => {
    const currentRoom = roomIdRef.current;
    const currentActiveId = activeDocIdRef.current;
    const found = hostDocsRef.current.find(
      (d) =>
        (viewStateRef.current === 'SHARED' && currentRoom && d.roomId === currentRoom) ||
        (currentActiveId && d.id === currentActiveId)
    );
    if (found) {
      handleDeleteDoc(found);
    } else {
      cancelPendingSave();
      activeDocIdRef.current = null;
      setActiveDocId(null);
      localStorage.removeItem(ACTIVE_LOCAL_DOC_KEY);
      replaceDoc(new Y.Doc());
      setRoomId(null);
      setAesKey(null);
      setIsCreator(true);
      setViewState('LOCAL');
      window.history.pushState({}, '', window.location.pathname);
      showToast('Đã xóa và làm mới trang văn bản trống.', 'info');
    }
  }, [cancelPendingSave, handleDeleteDoc, replaceDoc, showToast]);

  if (viewState === 'RESTORING') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center border border-gray-100">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-blue-600 animate-pulse" />
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">
            Đang khôi phục phiên chủ phòng...
          </h2>
          <p className="text-gray-500 text-sm">
            Đang mở khóa tự động tài liệu{' '}
            <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-700 font-semibold">
              {roomId}
            </span>
            .
          </p>
        </div>
      </div>
    );
  }

  if (viewState === 'LOCKED') {
    return (
      <>
        <Toast
          message={toast?.message}
          type={toast?.type}
          onClose={() => setToast(null)}
        />
        <UnlockScreen
          roomId={roomId}
          onUnlock={handleUnlockJoin}
          onCancel={() => handleStopShare(true)}
        />
      </>
    );
  }

  return (
    <>
      <Toast
        message={toast?.message}
        type={toast?.type}
        onClose={() => setToast(null)}
      />

      <Workspace
        doc={doc}
        viewState={viewState}
        roomId={roomId}
        aesKey={aesKey}
        isCreator={isCreator}
        hostDocsCount={hostDocs.length}
        onOpenDocsDrawer={() => {
          cancelPendingSave();
          if (isCreator && (viewState === 'LOCAL' || viewState === 'SHARED')) {
            persistDocSnapshot(doc, viewState, roomId, isCreator, activeDocId);
          }
          setIsDocsDrawerOpen(true);
        }}
        onCreateNewDoc={handleCreateNewDoc}
        onDeleteCurrentDoc={handleDeleteCurrentDoc}
        initialReadOnly={bootState.initialReadOnly}
        onShareRequest={() => setIsShareModalOpen(true)}
        onJoinRequest={() => setIsJoinModalOpen(true)}
        onStopShare={handleStopShare}
        onShowToast={showToast}
      />

      {isCreator && (
        <HostDocumentsDrawer
          isOpen={isDocsDrawerOpen}
          onClose={() => setIsDocsDrawerOpen(false)}
          docs={hostDocs}
          activeDocId={activeDocId}
          activeRoomId={viewState === 'SHARED' ? roomId : null}
          onSelectDoc={handleSelectDoc}
          onCreateNewDoc={handleCreateNewDoc}
          onDeleteDoc={handleDeleteDoc}
        />
      )}

      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        onConfirm={handleCreateShare}
      />

      <JoinRoomModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        onJoin={handleJoinByCode}
      />
    </>
  );
}
