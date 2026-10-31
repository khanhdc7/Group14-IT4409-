import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import {
  Shield,
  ShieldAlert,
  Share2,
  Copy,
  Check,
  Lock,
  Unlock,
  FileText,
  FileEdit,
  Users,
  Bold,
  Italic,
  Heading1,
  Heading2,
  List,
  Quote,
  LogIn,
  LogOut,
  Info,
  X
} from 'lucide-react';
import './index.css'

// ==========================================
// 1. LÕI MẬT MÃ: E2EE (Zero-Knowledge AES-GCM)
// ==========================================
async function deriveAESKey(password, roomId) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const salt = enc.encode('it4409-room-salt-' + roomId);
  return await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptData(uint8Array, aesKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    uint8Array
  );
  const blob = new Uint8Array(iv.length + ciphertext.byteLength);
  blob.set(iv, 0);
  blob.set(new Uint8Array(ciphertext), iv.length);
  return blob;
}

async function decryptData(blob, aesKey) {
  const data = blob instanceof Uint8Array ? blob : new Uint8Array(blob);
  const iv = data.slice(0, 12);
  const ciphertext = data.slice(12);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext
  );
  return new Uint8Array(decrypted);
}

const COLORS = ['#958DF1', '#F98181', '#FBBC88', '#70CFF8', '#94FADB', '#B9F18D', '#F783AC'];
const getRandomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

// ==========================================
// 2. CÁC MODAL & TOAST NOTIFICATION
// ==========================================
function Toast({ message, type = 'info', onClose }) {
  if (!message) return null;

  return (
    <div className={`toast-container toast-${type}`}>
      <Info size={18} style={{ flexShrink: 0 }} />
      <span>{message}</span>
      <button onClick={onClose} className="toast-close">
        <X size={15} />
      </button>
    </div>
  );
}

function ShareModal({ isOpen, onClose, onConfirm }) {
  const [password, setPassword] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!password.trim()) return;
    onConfirm(password);
    setPassword('');
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <div className="modal-banner">
          <Shield size={42} style={{ margin: '0 auto 8px' }} />
          <h2>Khóa & Chia sẻ Tài liệu</h2>
          <p>Dữ liệu được mã hóa đầu cuối (AES-GCM 256-bit) trước khi rời thiết bị này.</p>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          <label className="input-label">Tạo mật khẩu bảo vệ phòng</label>
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu mã hóa..."
            className="text-input"
          />
          <div className="warning-box">
            <ShieldAlert size={18} style={{ flexShrink: 0, color: '#d97706' }} />
            <span>
              Hãy gửi Mã phòng và Mật khẩu này cho người nhận. Máy chủ không lưu mật khẩu và không thể khôi phục nếu quên.
            </span>
          </div>
          <div className="modal-actions">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Hủy
            </button>
            <button type="submit" disabled={!password.trim()} className="btn btn-primary">
              Mã hóa & Tạo Phòng
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function JoinRoomModal({ isOpen, onClose, onJoin }) {
  const [targetRoomId, setTargetRoomId] = useState('');
  const [password, setPassword] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanRoomId = targetRoomId.trim();
    if (!cleanRoomId || !password.trim()) return;
    onJoin(cleanRoomId, password);
    setTargetRoomId('');
    setPassword('');
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <div className="modal-banner" style={{ background: '#0f172a' }}>
          <LogIn size={42} style={{ margin: '0 auto 8px' }} />
          <h2>Vào Phòng Cộng Tác</h2>
          <p>Nhập mã phòng và mật khẩu giải mã để kết nối trực tiếp.</p>
        </div>
        <form onSubmit={handleSubmit} className="modal-body">
          <label className="input-label">Mã phòng (Room ID)</label>
          <input
            type="text"
            autoFocus
            value={targetRoomId}
            onChange={(e) => setTargetRoomId(e.target.value)}
            placeholder="Ví dụ: a1b2c3d4"
            className="text-input"
          />

          <label className="input-label">Mật khẩu giải mã E2EE</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu phòng..."
            className="text-input"
          />

          <div className="modal-actions" style={{ marginTop: '8px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Hủy
            </button>
            <button
              type="submit"
              disabled={!targetRoomId.trim() || !password.trim()}
              className="btn btn-dark"
            >
              Kết nối ngay
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function UnlockScreen({ roomId, onUnlock, onCancel }) {
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (password.trim()) onUnlock(password);
  };

  return (
    <div className="unlock-wrapper">
      <div className="unlock-card">
        <div className="unlock-icon">
          <Lock size={30} color="#2563eb" />
        </div>
        <h2>Tài liệu được bảo vệ E2EE</h2>
        <p className="unlock-desc">
          Bạn đang truy cập phòng <code className="room-badge">{roomId}</code>. Vui lòng nhập mật khẩu để giải mã nội dung.
        </p>
        <form onSubmit={handleSubmit}>
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu giải mã..."
            className="text-input text-center"
          />
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={onCancel}
              className="btn btn-secondary full-width"
            >
              Về trang nháp
            </button>
            <button
              type="submit"
              disabled={!password.trim()}
              className="btn btn-dark full-width"
            >
              <Unlock size={18} /> Mở khóa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 3. KHÔNG GIAN SOẠN THẢO CHÍNH (Workspace)
// ==========================================
function Workspace({
  viewState,
  roomId,
  aesKey,
  isCreator,
  onShareRequest,
  onJoinRequest,
  onStopShare,
  onShowToast
}) {
  const [doc] = useState(() => new Y.Doc());
  const [provider, setProvider] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isCopied, setIsCopied] = useState(false);
  const [isRoomIdCopied, setIsRoomIdCopied] = useState(false);
  const [decryptError, setDecryptError] = useState(false);
  const decryptErrorRef = useRef(decryptError);
  decryptErrorRef.current = decryptError;
  const [syncStatus, setSyncStatus] = useState(
    viewState === 'LOCAL' ? 'Bản nháp cục bộ' : 'Đang kết nối...'
  );

  const [currentUser] = useState(() => ({
    name: `Thành viên ${Math.floor(Math.random() * 900 + 100)}`,
    color: getRandomColor(),
  }));

  const hasPushedInitial = useRef(false);
  const sharedArrayRef = useRef(null);
  const roomMetaRef = useRef(null);
  const networkDocRef = useRef(null);

  useEffect(() => {
    if (viewState === 'LOCAL') {
      setProvider(null);
      setOnlineUsers([]);
      setDecryptError(false);
      setSyncStatus('Bản nháp cục bộ');
      hasPushedInitial.current = false;
    }
  }, [viewState]);

  useEffect(() => {
    if (viewState !== 'SHARED' || !roomId || !aesKey) return;

    const networkDoc = new Y.Doc();
    const sharedArray = networkDoc.getArray('e2ee-updates');
    const roomMeta = networkDoc.getMap('room-meta');
    const wsProvider = new WebsocketProvider('ws://localhost:1234', roomId, networkDoc);

    networkDocRef.current = networkDoc;
    sharedArrayRef.current = sharedArray;
    roomMetaRef.current = roomMeta;
    setProvider(wsProvider);

    wsProvider.on('status', (event) => {
      setSyncStatus(event.status === 'connected' ? 'Đã đồng bộ E2EE' : 'Mất kết nối...');
    });

    const awareness = wsProvider.awareness;
    awareness.setLocalStateField('user', currentUser);

    const handleAwarenessChange = () => {
      const states = Array.from(awareness.getStates().values());
      const users = states.map((s) => s.user).filter(Boolean);
      setOnlineUsers(users);
    };
    awareness.on('change', handleAwarenessChange);
    handleAwarenessChange();

    // Lắng nghe sự kiện chủ phòng đóng phòng qua roomMeta
    const handleMetaChange = () => {
      if (roomMeta.get('closed') === true && !isCreator) {
        onShowToast(
          `Chủ phòng đã huỷ chia sẻ phòng "${roomId}". Bạn đã được chuyển về chế độ Bản nháp cục bộ.`,
          'warning'
        );
        onStopShare();
      }
    };
    roomMeta.observe(handleMetaChange);

    // 1. Khi đồng bộ lần đầu
    wsProvider.on('sync', async (isSynced) => {
      if (!isSynced) return;

      // Nếu người tham gia vào một phòng đã bị đóng trước đó
      if (!isCreator && roomMeta.get('closed') === true) {
        onShowToast(`Phòng "${roomId}" đã kết thúc phiên chia sẻ.`, 'warning');
        onStopShare();
        return;
      }

      if (isCreator && !hasPushedInitial.current) {
        // Đảm bảo mở lại trạng thái phòng nếu tạo mới
        roomMeta.set('closed', false);
        const fullState = Y.encodeStateAsUpdate(doc);
        const encrypted = await encryptData(fullState, aesKey);
        sharedArray.push([encrypted]);
        hasPushedInitial.current = true;
      } else if (!isCreator) {
        const allEncrypted = sharedArray.toArray();
        let errorOccurred = false;

        for (const blob of allEncrypted) {
          try {
            const decrypted = await decryptData(blob, aesKey);
            Y.applyUpdate(doc, decrypted, 'remote');
          } catch (err) {
            errorOccurred = true;
          }
        }

        if (errorOccurred) {
          setDecryptError(true);
          setSyncStatus('Sai mật khẩu giải mã');
        }
      }
    });

    // 2. Lắng nghe thay đổi văn bản từ mạng
    const handleRemoteArrayEvent = async (event) => {
      if (event.transaction.local) return;

      for (const op of event.changes.delta) {
        if (op.insert) {
          for (const blob of op.insert) {
            try {
              const decrypted = await decryptData(blob, aesKey);
              Y.applyUpdate(doc, decrypted, 'remote');
            } catch (err) {
              setDecryptError(true);
            }
          }
        }
      }
    };
    sharedArray.observe(handleRemoteArrayEvent);

    // 3. Lắng nghe thao tác gõ phím tại máy cục bộ
    const handleLocalDocUpdate = async (update, origin) => {
      if (origin === 'remote' || decryptErrorRef.current) return;
      try {
        const encrypted = await encryptData(update, aesKey);
        networkDoc.transact(() => {
          if (sharedArray.length > 60) {
            const fullSnapshot = Y.encodeStateAsUpdate(doc);
            encryptData(fullSnapshot, aesKey).then((snapshotBlob) => {
              networkDoc.transact(() => {
                sharedArray.delete(0, sharedArray.length);
                sharedArray.push([snapshotBlob]);
              });
            });
          } else {
            sharedArray.push([encrypted]);
          }
        });
      } catch (err) {
        console.error('Lỗi mã hóa dữ liệu:', err);
      }
    };
    doc.on('update', handleLocalDocUpdate);

    return () => {
      awareness.off('change', handleAwarenessChange);
      roomMeta.unobserve(handleMetaChange);
      sharedArray.unobserve(handleRemoteArrayEvent);
      doc.off('update', handleLocalDocUpdate);
      wsProvider.destroy();
      networkDoc.destroy();
    };
  }, [viewState, roomId, aesKey, isCreator, doc, currentUser, onStopShare, onShowToast]);

  // Xử lý khi bấm nút Huỷ chia sẻ (Chủ phòng) hoặc Rời phòng (Thành viên)
  const handleDisconnectRoom = () => {
    if (isCreator && networkDocRef.current && sharedArrayRef.current && roomMetaRef.current) {
      // Phát tín hiệu đóng phòng và xóa dữ liệu mã hóa trên server
      networkDocRef.current.transact(() => {
        roomMetaRef.current.set('closed', true);
        sharedArrayRef.current.delete(0, sharedArrayRef.current.length);
      });

      // Chờ 150ms để gói tin WebSocket kịp truyền tới tất cả thành viên trước khi ngắt kết nối
      setTimeout(() => {
        onShowToast('Đã huỷ chia sẻ phòng và xóa dữ liệu trên máy chủ.', 'info');
        onStopShare();
      }, 150);
    } else {
      onShowToast(`Đã rời khỏi phòng "${roomId}".`, 'info');
      onStopShare();
    }
  };

  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({ history: false }),
        Collaboration.configure({ document: doc }),
        provider &&
          CollaborationCursor.configure({
            provider: provider,
            user: currentUser,
          }),
      ].filter(Boolean),
    },
    [provider]
  );

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleCopyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setIsRoomIdCopied(true);
    setTimeout(() => setIsRoomIdCopied(false), 2000);
  };

  return (
    <div className="workspace-wrapper">
      <header className="workspace-header">
        <div className="brand-group">
          <div className="brand-logo">
            <FileEdit size={20} color="#fff" />
          </div>
          <div>
            <h1 className="doc-title">Tài liệu cộng tác bảo mật</h1>
            <div className="status-row">
              {viewState === 'LOCAL' ? (
                <span className="badge badge-warning">
                  <FileText size={13} /> {syncStatus}
                </span>
              ) : (
                <span className={`badge ${decryptError ? 'badge-danger' : 'badge-info'}`}>
                  <Shield size={13} /> {syncStatus}
                </span>
              )}
              <span className="user-pill" style={{ borderColor: currentUser.color }}>
                <span className="dot" style={{ backgroundColor: currentUser.color }} />
                {currentUser.name} (Bạn)
              </span>
            </div>
          </div>
        </div>

        <div className="header-Controls">
          {viewState === 'SHARED' && onlineUsers.length > 0 && (
            <div className="online-avatars" title="Người đang cùng chỉnh sửa">
              <Users size={16} color="#64748b" />
              <span>{onlineUsers.length} online</span>
            </div>
          )}

          {viewState === 'LOCAL' ? (
            <div className="action-group">
              <button onClick={onJoinRequest} className="btn btn-outline">
                <LogIn size={16} /> Vào phòng bằng mã
              </button>
              <button onClick={onShareRequest} className="btn btn-primary">
                <Share2 size={16} /> Bật chia sẻ E2EE
              </button>
            </div>
          ) : (
            <div className="share-box">
              <button
                onClick={handleCopyRoomId}
                className="room-code-btn"
                title="Bấm để chép Mã phòng"
              >
                Mã: <strong>{roomId}</strong>
                {isRoomIdCopied && <span className="copied-tag">Đã chép!</span>}
              </button>
              <button onClick={handleCopyLink} className="btn btn-outline">
                {isCopied ? <Check size={16} color="#16a34a" /> : <Copy size={16} />}
                {isCopied ? 'Đã chép link' : 'Copy Link'}
              </button>
              <button
                onClick={handleDisconnectRoom}
                className="btn btn-danger"
                title={isCreator ? 'Dừng chia sẻ và đóng phòng đối với mọi người' : 'Ngắt kết nối khỏi phòng'}
              >
                <LogOut size={16} />
                {isCreator ? 'Huỷ chia sẻ' : 'Rời phòng'}
              </button>
            </div>
          )}
        </div>
      </header>

      {editor && !decryptError && (
        <div className="editor-toolbar">
          <button
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={editor.isActive('bold') ? 'is-active' : ''}
            title="In đậm"
          >
            <Bold size={16} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={editor.isActive('italic') ? 'is-active' : ''}
            title="In nghiêng"
          >
            <Italic size={16} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={editor.isActive('heading', { level: 1 }) ? 'is-active' : ''}
            title="Tiêu đề H1"
          >
            <Heading1 size={16} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={editor.isActive('heading', { level: 2 }) ? 'is-active' : ''}
            title="Tiêu đề H2"
          >
            <Heading2 size={16} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={editor.isActive('bulletList') ? 'is-active' : ''}
            title="Danh sách"
          >
            <List size={16} />
          </button>
          <button
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={editor.isActive('blockquote') ? 'is-active' : ''}
            title="Trích dẫn"
          >
            <Quote size={16} />
          </button>
        </div>
      )}

      <main className="editor-main">
        {decryptError ? (
          <div className="error-panel">
            <ShieldAlert size={52} color="#ef4444" />
            <h3>Giải mã thất bại!</h3>
            <p>Mật khẩu bạn nhập không khớp với khóa AES-GCM của phòng <strong>{roomId}</strong>.</p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '16px' }}>
              <button onClick={handleDisconnectRoom} className="btn btn-secondary">
                Quay lại bản nháp
              </button>
              <button onClick={() => window.location.reload()} className="btn btn-dark">
                Thử nhập lại mật khẩu
              </button>
            </div>
          </div>
        ) : (
          <div className="editor-paper">
            <EditorContent editor={editor} />
          </div>
        )}
      </main>
    </div>
  );
}

// ==========================================
// 4. BỘ ĐIỀU HƯỚNG TRẠNG THÁI (App Root)
// ==========================================
export default function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialRoomId = urlParams.get('room');

  const [viewState, setViewState] = useState(initialRoomId ? 'LOCKED' : 'LOCAL');
  const [roomId, setRoomId] = useState(initialRoomId);
  const [aesKey, setAesKey] = useState(null);
  const [isCreator, setIsCreator] = useState(false);

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  }, []);

  const handleCreateShare = async (password) => {
    const newRoomId = crypto.randomUUID().split('-')[0];
    const key = await deriveAESKey(password, newRoomId);

    setRoomId(newRoomId);
    setAesKey(key);
    setIsCreator(true);
    setViewState('SHARED');
    setIsShareModalOpen(false);

    window.history.pushState({}, '', `?room=${newRoomId}`);
    showToast(`Đã tạo phòng bảo mật "${newRoomId}" thành công!`, 'info');
  };

  const handleJoinByCode = async (targetRoomId, password) => {
    const key = await deriveAESKey(password, targetRoomId);

    setRoomId(targetRoomId);
    setAesKey(key);
    setIsCreator(false);
    setViewState('SHARED');
    setIsJoinModalOpen(false);

    window.history.pushState({}, '', `?room=${targetRoomId}`);
  };

  const handleUnlockJoin = async (password) => {
    const key = await deriveAESKey(password, roomId);
    setAesKey(key);
    setIsCreator(false);
    setViewState('SHARED');
  };

  const handleStopShare = useCallback(() => {
    setViewState('LOCAL');
    setRoomId(null);
    setAesKey(null);
    setIsCreator(false);
    window.history.pushState({}, '', window.location.pathname);
  }, []);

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
          onCancel={handleStopShare}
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
        viewState={viewState}
        roomId={roomId}
        aesKey={aesKey}
        isCreator={isCreator}
        onShareRequest={() => setIsShareModalOpen(true)}
        onJoinRequest={() => setIsJoinModalOpen(true)}
        onStopShare={handleStopShare}
        onShowToast={showToast}
      />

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