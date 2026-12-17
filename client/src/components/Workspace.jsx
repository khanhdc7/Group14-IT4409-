import { useState, useEffect, useRef, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import { ShieldAlert, MessageSquare } from 'lucide-react';

import {
  Underline,
  TextColor,
  FontSize,
  FontFamily,
  CustomImage,
} from '../extensions/formattingExtensions';
import { SmartBullet } from '../extensions/smartBullet';
import { SearchHighlight } from '../extensions/searchHighlight';
import { clearCreatorSession } from '../utils/crypto';
import { processImageFile, exportDocumentFile } from '../utils/documentExport';
import {
  BROWSER_USER_STORAGE_KEY,
  loadOrCreateBrowserUser,
  saveBrowserUser,
} from '../utils/userProfile';
import { useE2EESync } from '../hooks/useE2EESync';
import { useEditHistory } from '../hooks/useEditHistory';

import WorkspaceHeader from './WorkspaceHeader';
import EditorToolbar from './EditorToolbar';
import SearchReplaceBar from './SearchReplaceBar';
import RoomChatPanel from './RoomChatPanel';
import EditHistoryView from './editHistory/EditHistoryView';

// ==========================================
// KHÔNG GIAN LÀM VIỆC CHÍNH (Workspace)
// ==========================================
export default function Workspace({
  doc,
  viewState,
  roomId,
  aesKey,
  isCreator,
  hostDocsCount = 0,
  onOpenDocsDrawer,
  onCreateNewDoc,
  onDeleteCurrentDoc,
  onShareRequest,
  onJoinRequest,
  onStopShare,
  onShowToast,
  initialReadOnly = false,
}) {
  const [isCopied, setIsCopied] = useState(false);
  const [isRoomIdCopied, setIsRoomIdCopied] = useState(false);
  const [title, setTitle] = useState('Văn bản không tiêu đề');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatUserProfiles, setChatUserProfiles] = useState({});
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const isChatOpenRef = useRef(false);
  isChatOpenRef.current = isChatOpen;

  const [isLocalReadOnly, setIsLocalReadOnly] = useState(() => initialReadOnly);
  const [isLockedForViewers, setIsLockedForViewers] = useState(false);

  const [currentUser, setCurrentUser] = useState(() => loadOrCreateBrowserUser());
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const editorRef = useRef(null);

  // Đồng bộ hồ sơ người dùng nếu người dùng đổi tên ở một tab khác trong cùng trình duyệt
  useEffect(() => {
    const handleStorageSync = (e) => {
      if (e.key !== BROWSER_USER_STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (parsed && parsed.id && parsed.name && parsed.color) {
          setCurrentUser(parsed);
        }
      } catch {
        // Bỏ qua nếu dữ liệu JSON không hợp lệ
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  const isEnforcedByOwner = !isCreator && viewState === 'SHARED' && isLockedForViewers;
  const effectiveReadOnly = isEnforcedByOwner || isLocalReadOnly;

  // Refs dùng chung giữa useE2EESync và useEditHistory
  const hasSyncedHistoryRef = useRef(viewState === 'LOCAL');
  const initialBaselineRef = useRef(null);
  const hasEditedInRoomRef = useRef(false);

  // Luồng đồng bộ mạng E2EE & Awareness
  const {
    provider,
    decryptError,
    decryptErrorRef,
    syncStatus,
    onlineUsers,
    disconnectRoom,
    closeRoomAndDelete,
  } = useE2EESync({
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
  });

  // Cấu hình TipTap Editor
  const activeProvider = viewState === 'SHARED' ? provider : null;
  const extensions = [
    StarterKit.configure({
      history: false,
      bulletList: false,
      orderedList: false,
      listItem: false,
    }),
    Underline,
    TextColor,
    FontSize,
    FontFamily,
    CustomImage,
    SmartBullet,
    SearchHighlight,
    Collaboration.configure({ document: doc }),
    ...(activeProvider
      ? [
          CollaborationCursor.configure({
            provider: activeProvider,
            user: currentUser,
          }),
        ]
      : []),
  ];

  const editor = useEditor(
    {
      editable: !effectiveReadOnly,
      extensions,
      editorProps: {
        attributes: {
          class:
            'prose max-w-none focus:outline-hidden min-h-[480px] p-6 text-gray-800 leading-relaxed tiptap',
        },
        handleDrop: (view, event, _slice, moved) => {
          if (!view.editable) return false;
          if (!moved && event.dataTransfer && event.dataTransfer.files?.length > 0) {
            const imageFiles = Array.from(event.dataTransfer.files).filter((f) =>
              f.type.startsWith('image/')
            );
            if (imageFiles.length > 0) {
              event.preventDefault();
              const coords = view.posAtCoords({
                left: event.clientX,
                top: event.clientY,
              });
              const insertPos = coords ? coords.pos : view.state.selection.from;
              imageFiles.forEach(async (file) => {
                try {
                  const dataUrl = await processImageFile(file);
                  const { schema } = view.state;
                  const node = schema.nodes.image.create({
                    src: dataUrl,
                    alt: file.name,
                    width: '50%',
                    align: 'center',
                  });
                  view.dispatch(view.state.tr.insert(insertPos, node));
                } catch (err) {
                  console.error('Lỗi chèn ảnh kéo thả:', err);
                }
              });
              return true;
            }
          }
          return false;
        },
        handlePaste: (view, event) => {
          if (!view.editable) return false;
          const files = event.clipboardData?.files;
          if (files && files.length > 0) {
            const imageFiles = Array.from(files).filter((f) =>
              f.type.startsWith('image/')
            );
            if (imageFiles.length > 0) {
              event.preventDefault();
              imageFiles.forEach(async (file) => {
                try {
                  const dataUrl = await processImageFile(file);
                  const { schema } = view.state;
                  const node = schema.nodes.image.create({
                    src: dataUrl,
                    alt: file.name || 'Ảnh dán',
                    width: '50%',
                    align: 'center',
                  });
                  view.dispatch(view.state.tr.replaceSelectionWith(node));
                } catch (err) {
                  console.error('Lỗi dán ảnh từ clipboard:', err);
                }
              });
              return true;
            }
          }
          return false;
        },
      },
    },
    [activeProvider, doc]
  );

  editorRef.current = editor;

  // Hook quản lý Lịch sử chỉnh sửa (gom nhóm <= 5 phút)
  const {
    isHistoryOpen,
    setIsHistoryOpen,
    isHistoryOpenRef,
    historyRecords,
    flushPendingHistoryRecord,
    restoreHistoryRecord,
  } = useEditHistory({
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
  });

  // Cập nhật editor user & editable state
  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      editor.setEditable(!effectiveReadOnly);
    }
  }, [editor, effectiveReadOnly]);

  useEffect(() => {
    if (editor && !editor.isDestroyed && editor.commands?.updateUser) {
      editor.commands.updateUser(currentUser);
    }
  }, [editor, currentUser]);

  // Phím tắt Ctrl+F / Cmd+F mở thanh Tìm kiếm & Thay thế
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        if (isHistoryOpenRef.current) return;
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isHistoryOpenRef]);

  // Đồng bộ cấu hình khóa người xem qua doc.getMap('docConfig')
  useEffect(() => {
    const docConfig = doc.getMap('docConfig');
    const syncLockState = () => {
      const val = docConfig.get('lockedForViewers');
      setIsLockedForViewers(typeof val === 'boolean' ? val : false);
    };
    syncLockState();
    docConfig.observe(syncLockState);
    return () => docConfig.unobserve(syncLockState);
  }, [doc]);

  // Đồng bộ tin nhắn Chat phòng mã hóa E2EE qua doc.getArray('room-chat')
  // Luôn sắp xếp theo thời gian (timestamp) để không bao giờ bị đảo thứ tự CRDT
  useEffect(() => {
    const sortChatMessages = (rawList) => {
      const seen = new Set();
      const unique = [];
      for (const item of rawList) {
        if (!item || !item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        unique.push(item);
      }
      return unique.sort(
        (a, b) => (a.timestamp || 0) - (b.timestamp || 0) || String(a.id).localeCompare(String(b.id))
      );
    };

    const yChat = doc.getArray('room-chat');
    const yProfiles = doc.getMap('user-profiles');
    setChatMessages(sortChatMessages(yChat.toArray()));
    setChatUserProfiles(yProfiles.toJSON());
    setUnreadChatCount(0);

    const handleProfilesObserve = () => {
      setChatUserProfiles(yProfiles.toJSON());
    };

    const handleChatObserve = (event) => {
      setChatMessages(sortChatMessages(yChat.toArray()));
      // Chỉ đếm tin chưa đọc cho tin nhắn mới từ người khác sau khi đồng bộ phòng xong
      if (event.transaction.origin === 'remote' && !isChatOpenRef.current) {
        let added = 0;
        const myUserId = currentUserRef.current?.id;
        for (const op of event.changes.delta) {
          if (op.insert) {
            for (const item of op.insert) {
              const fromMe =
                (item?.senderUserId && myUserId && item.senderUserId === myUserId) ||
                item?.senderId === doc.clientID;
              if (!fromMe) added += 1;
            }
          }
        }
        if (added > 0) setUnreadChatCount((prev) => prev + added);
      }
    };

    yChat.observe(handleChatObserve);
    yProfiles.observe(handleProfilesObserve);
    return () => {
      yChat.unobserve(handleChatObserve);
      yProfiles.unobserve(handleProfilesObserve);
    };
  }, [doc]);

  // Đồng bộ tiêu đề tài liệu qua doc.getText('title')
  useEffect(() => {
    const yTitle = doc.getText('title');
    setTitle(yTitle.toString() || 'Văn bản không tiêu đề');

    const handleTitleObserve = (event) => {
      if (event.transaction.local) return;
      setTitle(yTitle.toString() || 'Văn bản không tiêu đề');
    };
    yTitle.observe(handleTitleObserve);
    return () => yTitle.unobserve(handleTitleObserve);
  }, [doc]);

  useEffect(() => {
    document.title = title.trim() || 'Văn bản không tiêu đề';
  }, [title]);

  useEffect(() => {
    if (viewState === 'LOCAL') {
      setIsLocalReadOnly(false);
      setIsLockedForViewers(false);
      setIsChatOpen(false);
      setUnreadChatCount(0);
    }
  }, [viewState]);

  const handleSendChatMessage = useCallback(
    (text) => {
      const trimmed = text.trim();
      if (!trimmed || viewState !== 'SHARED' || decryptErrorRef.current) return;
      const yChat = doc.getArray('room-chat');
      const yProfiles = doc.getMap('user-profiles');
      doc.transact(() => {
        yProfiles.set(currentUser.id, {
          name: currentUser.name,
          color: currentUser.color,
        });
        yChat.push([
          {
            id: crypto.randomUUID(),
            senderId: doc.clientID,
            senderUserId: currentUser.id,
            senderName: currentUser.name,
            senderColor: currentUser.color,
            text: trimmed,
            timestamp: Date.now(),
          },
        ]);
      }, 'chat-message');
    },
    [doc, viewState, currentUser, decryptErrorRef]
  );

  const handleToggleLockForViewers = () => {
    if (!isCreator) return;
    const docConfig = doc.getMap('docConfig');
    doc.transact(() => {
      docConfig.set('lockedForViewers', !isLockedForViewers);
    }, 'doc-config');
  };

  const toggleLocalReadOnly = () => {
    if (isEnforcedByOwner) return;
    setIsLocalReadOnly((prev) => {
      const next = !prev;
      const url = new URL(window.location);
      if (next) url.searchParams.set('mode', 'readonly');
      else url.searchParams.delete('mode');
      window.history.replaceState({}, '', url);
      return next;
    });
  };

  const handleTitleChange = (e) => {
    const newTitle = e.target.value;
    setTitle(newTitle);
    const yTitle = doc.getText('title');
    doc.transact(() => {
      yTitle.delete(0, yTitle.length);
      yTitle.insert(0, newTitle);
    });
  };

  const handleDisconnectRoom = () => {
    disconnectRoom(flushPendingHistoryRecord);
  };

  const handleExport = (format) => {
    setIsExportOpen(false);
    exportDocumentFile(editor, title, format);
  };

  const handleCopyLink = () => {
    const inviteUrl = new URL(window.location.origin + window.location.pathname);
    inviteUrl.searchParams.set('room', roomId);
    inviteUrl.searchParams.set('join', '1');
    if (isLocalReadOnly) inviteUrl.searchParams.set('mode', 'readonly');
    navigator.clipboard.writeText(inviteUrl.toString());
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleCopyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setIsRoomIdCopied(true);
    setTimeout(() => setIsRoomIdCopied(false), 2000);
  };

  const handleRenameUser = () => {
    const newName = prompt('Nhập tên hiển thị của bạn:', currentUser.name);
    if (newName && newName.trim()) {
      const updated = { ...currentUser, name: newName.trim() };
      saveBrowserUser(updated);
      setCurrentUser(updated);
      if (viewState === 'SHARED' && !decryptErrorRef.current) {
        const yProfiles = doc.getMap('user-profiles');
        doc.transact(() => {
          yProfiles.set(updated.id, {
            name: updated.name,
            color: updated.color,
          });
        }, 'chat-message');
      }
      if (provider) provider.awareness.setLocalStateField('user', updated);
      if (editor?.commands?.updateUser) editor.commands.updateUser(updated);
    }
  };

  const editorText = editor ? editor.getText() : '';
  const charCount = editorText.length;
  const wordCount = editorText.trim() ? editorText.trim().split(/\s+/).length : 0;

  return (
    <div className="h-screen overflow-hidden w-full bg-gray-50 flex flex-col font-sans">
      <WorkspaceHeader
        viewState={viewState}
        roomId={roomId}
        isCreator={isCreator}
        hostDocsCount={hostDocsCount}
        title={title}
        effectiveReadOnly={effectiveReadOnly}
        isEnforcedByOwner={isEnforcedByOwner}
        isLockedForViewers={isLockedForViewers}
        decryptError={decryptError}
        syncStatus={syncStatus}
        onlineUsers={onlineUsers}
        currentUser={currentUser}
        isHistoryOpen={isHistoryOpen}
        historyRecordsCount={historyRecords.length}
        isExportOpen={isExportOpen}
        isCopied={isCopied}
        isRoomIdCopied={isRoomIdCopied}
        onOpenDocsDrawer={() => {
          flushPendingHistoryRecord();
          onOpenDocsDrawer?.();
        }}
        onTitleChange={handleTitleChange}
        onCreateNewDoc={() => {
          flushPendingHistoryRecord();
          if (viewState === 'SHARED' && !isCreator) {
            if (
              window.confirm('Tạo văn bản mới sẽ rời khỏi phòng hiện tại. Bạn có muốn tiếp tục?')
            ) {
              onCreateNewDoc?.();
            }
          } else {
            onCreateNewDoc?.();
          }
        }}
        onDeleteCurrentDoc={() => {
          flushPendingHistoryRecord();
          closeRoomAndDelete(() => onDeleteCurrentDoc?.());
        }}
        onRenameUser={handleRenameUser}
        onToggleHistory={() => {
          flushPendingHistoryRecord();
          setIsHistoryOpen((prev) => {
            const next = !prev;
            if (next) setIsChatOpen(false);
            return next;
          });
        }}
        onToggleExport={() => setIsExportOpen((prev) => !prev)}
        onExport={handleExport}
        onJoinRequest={() => {
          flushPendingHistoryRecord();
          onJoinRequest();
        }}
        onShareRequest={() => {
          flushPendingHistoryRecord();
          onShareRequest();
        }}
        onCopyRoomId={handleCopyRoomId}
        onCopyLink={handleCopyLink}
        onDisconnectRoom={handleDisconnectRoom}
      />

      <div className="flex-1 min-h-0 w-full flex overflow-hidden">
        {isHistoryOpen && !decryptError && (
          <EditHistoryView
            records={historyRecords}
            assetsMap={doc.getMap('edit-history-assets')}
            currentUser={currentUser}
            isReadOnly={effectiveReadOnly}
            onClose={() => setIsHistoryOpen(false)}
            onRestoreRecord={restoreHistoryRecord}
          />
        )}

        <div
          className={
            isHistoryOpen && !decryptError
              ? 'hidden'
              : 'flex-1 min-w-0 overflow-y-auto flex flex-col'
          }
        >
          <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 flex flex-col relative">
            {decryptError ? (
              <div className="absolute inset-0 bg-white/90 backdrop-blur-xs z-20 flex flex-col items-center justify-center rounded-2xl border border-red-100 p-6 text-center">
                <ShieldAlert className="w-16 h-16 text-red-500 mb-4" />
                <h3 className="text-xl font-bold text-gray-900 mb-2">Giải mã thất bại</h3>
                <p className="text-gray-500 mb-6 max-w-md text-sm">
                  Mật khẩu bạn nhập không khớp với thẻ xác thực GCM của văn bản phòng{' '}
                  <strong>{roomId}</strong>.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={handleDisconnectRoom}
                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors text-sm"
                  >
                    Về lại bản nháp
                  </button>
                  <button
                    onClick={() => {
                      clearCreatorSession(roomId, false);
                      window.location.reload();
                    }}
                    className="px-5 py-2.5 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 transition-colors text-sm"
                  >
                    Tải lại & Nhập lại mật khẩu
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-2xl shadow-xs flex-1 flex flex-col">
                <EditorToolbar
                  editor={editor}
                  onShowToast={onShowToast}
                  isReadOnly={effectiveReadOnly}
                  isEnforcedByOwner={isEnforcedByOwner}
                  onToggleReadOnly={toggleLocalReadOnly}
                  isCreator={isCreator}
                  isShared={viewState === 'SHARED'}
                  isLockedForViewers={isLockedForViewers}
                  onToggleLockForViewers={handleToggleLockForViewers}
                  isSearchOpen={isSearchOpen}
                  onToggleSearch={() => setIsSearchOpen((prev) => !prev)}
                />

                <SearchReplaceBar
                  editor={editor}
                  isOpen={isSearchOpen}
                  onClose={() => setIsSearchOpen(false)}
                  isReadOnly={effectiveReadOnly}
                  onShowToast={onShowToast}
                />

                <div className="flex-1 overflow-y-auto">
                  <EditorContent editor={editor} />
                </div>

                <div className="px-5 py-2 bg-gray-50/80 border-t border-gray-200 flex items-center justify-end text-xs text-gray-500 rounded-b-2xl">
                  <span className="font-medium text-gray-600">{wordCount} từ</span>
                  <span className="mx-1.5 text-gray-300">·</span>
                  <span className="font-medium text-gray-600">{charCount} ký tự</span>
                </div>
              </div>
            )}
          </main>
        </div>

        {viewState === 'SHARED' && !decryptError && !isHistoryOpen && (
          <RoomChatPanel
            isOpen={isChatOpen}
            onClose={() => setIsChatOpen(false)}
            messages={chatMessages}
            userProfiles={chatUserProfiles}
            currentClientId={doc.clientID}
            currentUserId={currentUser.id}
            onSendMessage={handleSendChatMessage}
          />
        )}
      </div>

      {/* Bong bóng Chat hình tròn góc dưới bên phải */}
      {viewState === 'SHARED' && !decryptError && !isChatOpen && (
        <button
          type="button"
          onClick={() => {
            setIsChatOpen(true);
            setUnreadChatCount(0);
            setIsHistoryOpen(false);
          }}
          className="fixed bottom-5 right-5 z-30 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-lg hover:shadow-xl transition-all flex items-center justify-center cursor-pointer"
          title="Mở khung chat phòng mã hóa E2EE"
          aria-label="Mở khung chat phòng"
        >
          <MessageSquare className="w-6 h-6" />
          {unreadChatCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1.5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center ring-2 ring-white shadow-xs">
              {unreadChatCount > 9 ? '9+' : unreadChatCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
