import { useState, useEffect, useRef } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import {
  clearCreatorSession,
  encryptData,
  decryptData,
} from '../utils/crypto';
import { saveBrowserUser, pickDistinctColor } from '../utils/userProfile';

// ==========================================
// HOOK ĐỒNG BỘ MẠNG E2EE + AWARENESS + COMPACTION
// ==========================================
export function useE2EESync({
  doc,
  viewState,
  roomId,
  aesKey,
  isCreator,
  currentUser,
  setCurrentUser,
  currentUserRef,
  editorRef,
  hasEditedInRoomRef,
  hasSyncedHistoryRef,
  initialBaselineRef,
  onStopShare,
  onShowToast,
}) {
  const [provider, setProvider] = useState(null);
  const [decryptError, setDecryptError] = useState(false);
  const decryptErrorRef = useRef(decryptError);
  decryptErrorRef.current = decryptError;

  const [syncStatus, setSyncStatus] = useState(
    viewState === 'LOCAL' ? 'Lưu cục bộ (Ngoại tuyến)' : 'Đang thiết lập mạng...'
  );
  const [onlineUsers, setOnlineUsers] = useState([]);

  const hasPushedInitialRef = useRef(false);
  const sharedArrayRef = useRef(null);
  const roomMetaRef = useRef(null);
  const networkDocRef = useRef(null);
  const isClosingRoomRef = useRef(false);

  useEffect(() => {
    hasPushedInitialRef.current = false;
  }, [roomId, doc]);

  useEffect(() => {
    if (viewState === 'LOCAL') {
      setProvider(null);
      setOnlineUsers([]);
      setDecryptError(false);
      setSyncStatus('Lưu cục bộ (Ngoại tuyến)');
      hasPushedInitialRef.current = false;
    }
  }, [viewState]);

  // Đồng bộ tên & màu người dùng tới Awareness khi thay đổi mà không ngắt WebSocket
  useEffect(() => {
    if (provider?.awareness) {
      provider.awareness.setLocalStateField('user', currentUser);
    }
  }, [provider, currentUser]);

  useEffect(() => {
    if (viewState !== 'SHARED' || !roomId || !aesKey) return;

    setDecryptError(false);
    const sharedDoc = new Y.Doc();
    sharedDoc.clientID = doc.clientID;
    const sharedArray = sharedDoc.getArray('e2ee-updates');
    const roomMeta = sharedDoc.getMap('room-meta');
    let isApplyingRemote = false;
    let isCleanedUp = false;
    let hasCompletedInitialSync = false;

    const wsServerUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:1234';
    const p = new WebsocketProvider(wsServerUrl, roomId, sharedDoc);
    networkDocRef.current = sharedDoc;
    sharedArrayRef.current = sharedArray;
    roomMetaRef.current = roomMeta;
    setProvider(p);

    p.on('status', (event) => {
      if (event.status === 'connected') setSyncStatus('Đã kết nối E2EE');
      else setSyncStatus('Đang kết nối lại...');
    });

    const awareness = p.awareness;
    awareness.setLocalStateField('user', currentUserRef.current);

    const handleAwarenessChange = () => {
      const states = awareness.getStates();
      const users = [];
      states.forEach((state, clientId) => {
        if (state.user) {
          users.push({ clientId, ...state.user });
        }
      });
      setOnlineUsers(users);

      if (!hasEditedInRoomRef.current) {
        const myColor = (currentUserRef.current.color || '').toLowerCase();
        const others = users.filter(
          (u) => u.clientId !== doc.clientID && u.id !== currentUserRef.current.id
        );
        const collidingOther = others.find(
          (u) => (u.color || '').toLowerCase() === myColor
        );
        if (collidingOther && (!isCreator || collidingOther.clientId < doc.clientID)) {
          const historyColors = doc
            .getArray('edit-history')
            .toArray()
            .map((e) => e?.authorColor);
          const usedColors = [...others.map((u) => u.color), ...historyColors, myColor];
          const distinctColor = pickDistinctColor(usedColors);
          if (distinctColor.toLowerCase() !== myColor) {
            const nextUser = { ...currentUserRef.current, color: distinctColor };
            currentUserRef.current = nextUser;
            saveBrowserUser(nextUser);
            setCurrentUser(nextUser);
            awareness.setLocalStateField('user', nextUser);
          }
        }
      }
    };
    awareness.on('change', handleAwarenessChange);
    handleAwarenessChange();

    const handleMetaChange = (event) => {
      if (event.transaction.local || isCleanedUp) return;
      if (roomMeta.get('closed') === true) {
        if (isCreator) {
          clearCreatorSession(roomId, true);
        }
        onShowToast(
          `Chủ phòng đã huỷ chia sẻ phòng "${roomId}". Bạn đã được chuyển về phòng trống.`,
          'warning'
        );
        onStopShare(true, isCreator ? roomId : null);
      }
    };
    roomMeta.observe(handleMetaChange);

    let isCompacting = false;
    const compactHistory = async () => {
      if (isCompacting || sharedArray.length < 50) return;
      isCompacting = true;
      try {
        const countBeforeCompact = sharedArray.length;
        const fullSnapshot = Y.encodeStateAsUpdate(doc);
        const encryptedSnapshot = await encryptData(fullSnapshot, aesKey);
        if (isCleanedUp) return;

        sharedDoc.transact(() => {
          const deleteCount = Math.min(countBeforeCompact, sharedArray.length);
          if (deleteCount > 0) {
            sharedArray.delete(0, deleteCount);
          }
          sharedArray.insert(0, [encryptedSnapshot]);
        });
      } catch (err) {
        console.error('Lỗi nén lịch sử tài liệu:', err);
      } finally {
        isCompacting = false;
      }
    };

    // 1. TẢI VỀ & GIẢI MÃ KHI ĐỒNG BỘ LẦN ĐẦU
    p.on('sync', async (isSynced) => {
      if (!isSynced || isCleanedUp) return;

      if (roomMeta.get('closed') === true) {
        if (isCreator) {
          clearCreatorSession(roomId, true);
        }
        onShowToast(`Phòng "${roomId}" đã kết thúc phiên chia sẻ.`, 'warning');
        onStopShare(true, isCreator ? roomId : null);
        return;
      }

      const allEncrypted = sharedArray.toArray();
      if (allEncrypted.length > 0) {
        try {
          const decryptedUpdates = await Promise.all(
            allEncrypted.map((blob) => decryptData(blob, aesKey))
          );
          if (isCleanedUp) return;
          const merged = Y.mergeUpdates(decryptedUpdates);
          isApplyingRemote = true;
          try {
            Y.applyUpdate(doc, merged, 'remote-sync');
          } finally {
            isApplyingRemote = false;
          }
          hasCompletedInitialSync = true;
          if (isCreator) {
            hasPushedInitialRef.current = true;
          }
          hasSyncedHistoryRef.current = true;
          setTimeout(() => {
            if (!isCleanedUp && editorRef.current && !editorRef.current.isDestroyed) {
              initialBaselineRef.current = {
                title: doc.getText('title').toString(),
                snapshot: editorRef.current.getJSON(),
              };
            }
          }, 0);
        } catch (e) {
          if (isCleanedUp) return;
          console.error('Lỗi giải mã lịch sử ban đầu:', e);
          if (isCreator) {
            clearCreatorSession(roomId, false);
          }
          setDecryptError(true);
          setSyncStatus('Lỗi mật khẩu giải mã!');
        }
      } else if (isCreator && !hasPushedInitialRef.current) {
        roomMeta.set('closed', false);
        const fullState = Y.encodeStateAsUpdate(doc);
        const encrypted = await encryptData(fullState, aesKey);
        if (isCleanedUp) return;
        sharedArray.push([encrypted]);
        hasPushedInitialRef.current = true;
        hasCompletedInitialSync = true;
        hasSyncedHistoryRef.current = true;
        if (editorRef.current && !editorRef.current.isDestroyed) {
          initialBaselineRef.current = {
            title: doc.getText('title').toString(),
            snapshot: editorRef.current.getJSON(),
          };
        }
      } else {
        hasCompletedInitialSync = true;
        hasSyncedHistoryRef.current = true;
      }
    });

    // 2. LẮNG NGHE CẬP NHẬT TỪ MẠNG
    const handleRemoteArrayEvent = async (event) => {
      if (event.transaction.local || isCleanedUp) return;

      for (const op of event.changes.delta) {
        if (op.insert) {
          for (const blob of op.insert) {
            try {
              const decrypted = await decryptData(blob, aesKey);
              if (isCleanedUp) return;
              isApplyingRemote = true;
              Y.applyUpdate(doc, decrypted, hasCompletedInitialSync ? 'remote' : 'remote-sync');
            } catch (e) {
              if (isCleanedUp) return;
              console.error('Lỗi giải mã cập nhật từ mạng:', e);
              if (isCreator) {
                clearCreatorSession(roomId, false);
              }
              setDecryptError(true);
            } finally {
              isApplyingRemote = false;
            }
          }
        }
      }
    };
    sharedArray.observe(handleRemoteArrayEvent);

    // 3. LẮNG NGHE THAO TÁC CỤC BỘ & ĐẨY LÊN MẠNG
    const handleLocalUpdate = async (update, origin) => {
      if (
        origin === 'remote' ||
        origin === 'remote-sync' ||
        isApplyingRemote ||
        decryptErrorRef.current ||
        isCleanedUp
      ) {
        return;
      }

      const docConfig = doc.getMap('docConfig');
      if (origin !== 'chat-message' && !isCreator && docConfig.get('lockedForViewers')) {
        console.warn('[E2EE Security] Bị chặn: Bạn không có quyền chỉnh sửa khi chủ phòng đã khóa.');
        return;
      }

      try {
        const encrypted = await encryptData(update, aesKey);
        if (isCleanedUp) return;
        sharedArray.push([encrypted]);

        if (sharedArray.length >= 50) {
          compactHistory();
        }
      } catch (e) {
        console.error('Lỗi mã hóa dữ liệu cục bộ:', e);
      }
    };
    doc.on('update', handleLocalUpdate);

    return () => {
      isCleanedUp = true;
      awareness.off('change', handleAwarenessChange);
      roomMeta.unobserve(handleMetaChange);
      sharedArray.unobserve(handleRemoteArrayEvent);
      doc.off('update', handleLocalUpdate);
      p.destroy();
      sharedDoc.destroy();
      setProvider(null);
    };
  }, [
    viewState,
    roomId,
    aesKey,
    isCreator,
    doc,
    onStopShare,
    onShowToast,
    currentUserRef,
    editorRef,
    hasEditedInRoomRef,
    hasSyncedHistoryRef,
    initialBaselineRef,
    setCurrentUser,
  ]);

  const disconnectRoom = (beforeDisconnect) => {
    if (isClosingRoomRef.current) return;
    beforeDisconnect?.();

    if (
      isCreator &&
      !decryptError &&
      networkDocRef.current &&
      sharedArrayRef.current &&
      roomMetaRef.current
    ) {
      if (
        !window.confirm(
          'Huỷ chia sẻ sẽ ngắt kết nối tất cả mọi người khác khỏi phòng này (bạn vẫn giữ lại bản nháp). Tiếp tục?'
        )
      ) {
        return;
      }
      isClosingRoomRef.current = true;
      networkDocRef.current.transact(() => {
        roomMetaRef.current.set('closed', true);
        sharedArrayRef.current.delete(0, sharedArrayRef.current.length);
      });
      clearCreatorSession(roomId, true);

      setTimeout(() => {
        isClosingRoomRef.current = false;
        onShowToast('Đã huỷ chia sẻ phòng và xóa dữ liệu trên máy chủ.', 'info');
        onStopShare(false);
      }, 350);
    } else {
      if (isCreator) {
        clearCreatorSession(roomId, false);
      }
      onShowToast(`Đã rời khỏi phòng "${roomId}".`, 'info');
      onStopShare(true);
    }
  };

  // Đóng phòng chia sẻ và xóa luôn văn bản khỏi Văn bản của tôi (từ menu logo)
  const closeRoomAndDelete = (onAfterClose) => {
    if (isClosingRoomRef.current) return;
    if (
      isCreator &&
      !decryptError &&
      networkDocRef.current &&
      sharedArrayRef.current &&
      roomMetaRef.current
    ) {
      if (
        !window.confirm(
          'Xóa văn bản đang chia sẻ sẽ huỷ phòng đối với tất cả thành viên và xóa khỏi Văn bản của tôi. Tiếp tục?'
        )
      ) {
        return;
      }
      isClosingRoomRef.current = true;
      networkDocRef.current.transact(() => {
        roomMetaRef.current.set('closed', true);
        sharedArrayRef.current.delete(0, sharedArrayRef.current.length);
      });
      clearCreatorSession(roomId, true);

      setTimeout(() => {
        isClosingRoomRef.current = false;
        onAfterClose?.();
      }, 300);
      return;
    }

    if (!window.confirm('Bạn có chắc muốn xóa văn bản hiện tại khỏi Văn bản của tôi?')) {
      return;
    }
    onAfterClose?.();
  };

  return {
    provider,
    decryptError,
    decryptErrorRef,
    syncStatus,
    onlineUsers,
    disconnectRoom,
    closeRoomAndDelete,
  };
}
