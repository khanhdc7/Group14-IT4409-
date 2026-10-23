import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import { Shield, ShieldAlert, Share2, Copy, Check, Lock, Unlock, FileText, FileEdit } from 'lucide-react';

// ==========================================
// 1. LÕI MẬT MÃ: E2EE (Zero-Knowledge)
// ==========================================
async function deriveAESKey(password, roomId) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw", enc.encode(password), { name: "PBKDF2" }, false, ["deriveKey"]
  );
  // Dùng roomId làm Salt để đảm bảo mỗi phòng có hàm băm riêng biệt
  const salt = enc.encode("it4409-room-salt-" + roomId);
  return await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    keyMaterial, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}

async function encryptData(uint8Array, aesKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aesKey, uint8Array);
  const blob = new Uint8Array(iv.length + ciphertext.byteLength);
  blob.set(iv, 0);
  blob.set(new Uint8Array(ciphertext), iv.length);
  return blob;
}

async function decryptData(blob, aesKey) {
  const iv = blob.slice(0, 12);
  const ciphertext = blob.slice(12);
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aesKey, ciphertext);
  return new Uint8Array(decrypted);
}

// ==========================================
// 2. CÁC THÀNH PHẦN GIAO DIỆN PHỤ (Modals & Screens)
// ==========================================
function ShareModal({ isOpen, onClose, onConfirm }) {
  const [password, setPassword] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!password) return;
    onConfirm(password);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="bg-blue-600 p-6 text-white text-center">
          <Shield className="w-12 h-12 mx-auto mb-2 opacity-90" />
          <h2 className="text-xl font-bold">Khóa & Chia sẻ Tài liệu</h2>
          <p className="text-blue-100 text-sm mt-1">Dữ liệu sẽ được mã hóa đầu cuối (E2EE) trước khi rời khỏi thiết bị này.</p>
        </div>
        <form onSubmit={handleSubmit} className="p-6">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tạo mật khẩu mã hóa
            </label>
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
            />
            <p className="text-xs text-gray-500 mt-2 flex items-start gap-1">
              <ShieldAlert className="w-4 h-4 text-amber-500 flex-shrink-0" />
              Hãy nhớ kỹ mật khẩu này để gửi cho người được chia sẻ. Hệ thống KHÔNG THỂ khôi phục nếu bạn quên.
            </p>
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" onClick={onClose} className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors">
              Hủy
            </button>
            <button type="submit" disabled={!password} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50">
              Mã hóa & Tạo Link
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function UnlockScreen({ roomId, onUnlock }) {
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (password) onUnlock(password);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center border border-gray-100">
        <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock className="w-8 h-8 text-blue-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Tài liệu đã bị khóa</h2>
        <p className="text-gray-500 mb-6 text-sm">
          Bạn đang truy cập tài liệu <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-700">{roomId}</span>. Vui lòng nhập mật khẩu từ người tạo để giải mã E2EE.
        </p>
        
        <form onSubmit={handleSubmit}>
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu giải mã..."
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-center mb-4"
          />
          <button type="submit" disabled={!password} className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-2">
            <Unlock className="w-5 h-5" /> Mở khóa ngay
          </button>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 3. KHÔNG GIAN LÀM VIỆC CHÍNH (Workspace)
// ==========================================
// Xử lý cả 2 chế độ: Local (Chưa chia sẻ) và Shared (Đã mã hóa mạng)
function Workspace({ viewState, roomId, aesKey, isCreator, onShareRequest }) {
  const [doc] = useState(() => new Y.Doc());
  const [isCopied, setIsCopied] = useState(false);
  const [decryptError, setDecryptError] = useState(false);
  const [syncStatus, setSyncStatus] = useState(viewState === 'LOCAL' ? 'Lưu cục bộ (Ngoại tuyến)' : 'Đang thiết lập mạng...');
  
  const hasPushedInitial = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ history: false }),
      Collaboration.configure({ document: doc }),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[500px] p-4',
      },
    },
  });

  // Luồng mạng E2EE
  useEffect(() => {
    if (viewState !== 'SHARED' || !roomId || !aesKey) return;

    const sharedDoc = new Y.Doc();
    const sharedArray = sharedDoc.getArray('e2ee-updates');
    let isApplyingRemote = false;

    const provider = new WebsocketProvider('ws://localhost:1234', roomId, sharedDoc);

    provider.on('status', event => {
      if (event.status === 'connected') setSyncStatus('Đã kết nối E2EE');
      else setSyncStatus('Đang kết nối lại...');
    });

    // TẢI VỀ & GIẢI MÃ
    provider.on('sync', async (isSynced) => {
      if (!isSynced) return;

      // Nếu là người tạo phòng, đẩy ngay nội dung hiện tại lên mạng
      if (isCreator && !hasPushedInitial.current) {
        const currentState = Y.encodeStateAsUpdate(doc);
        const encrypted = await encryptData(currentState, aesKey);
        sharedArray.push([encrypted]);
        hasPushedInitial.current = true;
      } 
      // Nếu là người tham gia, tải lịch sử về và giải mã
      else if (!isCreator) {
        const allEncrypted = sharedArray.toArray();
        isApplyingRemote = true;
        let errorOccurred = false;

        for (const blob of allEncrypted) {
          try {
            const decrypted = await decryptData(blob, aesKey);
            Y.applyUpdate(doc, decrypted);
          } catch (e) {
            errorOccurred = true;
          }
        }
        isApplyingRemote = false;
        
        if (errorOccurred) {
          setDecryptError(true);
          setSyncStatus('Lỗi mật khẩu!');
        }
      }
    });

    // LẮNG NGHE THAY ĐỔI TỪ MẠNG THEO THỜI GIAN THỰC
    sharedArray.observe(async (event) => {
      for (const op of event.changes.delta) {
        if (op.insert) {
          for (const blob of op.insert) {
            try {
              const decrypted = await decryptData(blob, aesKey);
              isApplyingRemote = true;
              Y.applyUpdate(doc, decrypted);
              isApplyingRemote = false;
            } catch(e) {}
          }
        }
      }
    });

    // BẮT THAO TÁC GÕ TẠI LOCAL & ĐẨY LÊN MẠNG
    const handleLocalUpdate = async (update) => {
      if (isApplyingRemote || decryptError) return;
      try {
        const encrypted = await encryptData(update, aesKey);
        sharedArray.push([encrypted]);
      } catch (e) {
        console.error("Lỗi mã hóa dữ liệu cục bộ");
      }
    };
    doc.on('update', handleLocalUpdate);

    return () => {
      doc.off('update', handleLocalUpdate);
      provider.destroy();
      sharedDoc.destroy();
    };
  }, [viewState, roomId, aesKey, isCreator, doc, decryptError]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-gray-900 rounded-lg flex items-center justify-center text-white">
            <FileEdit className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-tight">Văn bản không tiêu đề</h1>
            <div className="flex items-center gap-2 text-xs font-medium mt-0.5">
              {viewState === 'LOCAL' ? (
                <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <FileText className="w-3 h-3" /> Bản nháp cục bộ
                </span>
              ) : (
                <span className={`px-2 py-0.5 rounded-full flex items-center gap-1 ${decryptError ? 'text-red-600 bg-red-50' : 'text-blue-600 bg-blue-50'}`}>
                  <Shield className="w-3 h-3" /> {syncStatus}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {viewState === 'LOCAL' ? (
            <button 
              onClick={onShareRequest}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-sm transition-colors flex items-center gap-2 shadow-sm"
            >
              <Share2 className="w-4 h-4" /> Bật chia sẻ an toàn
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1 border border-gray-200">
              <span className="text-xs text-gray-500 font-mono px-3">ID: {roomId}</span>
              <button 
                onClick={handleCopyLink}
                className="px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 rounded-md font-medium text-sm shadow-sm transition-all border border-gray-200 flex items-center gap-2"
              >
                {isCopied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                {isCopied ? 'Đã chép link' : 'Copy link'}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Editor Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 flex flex-col relative">
        {decryptError ? (
          <div className="absolute inset-0 bg-white/90 backdrop-blur-sm z-20 flex flex-col items-center justify-center rounded-2xl border border-red-100">
            <ShieldAlert className="w-16 h-16 text-red-500 mb-4" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Giải mã thất bại</h3>
            <p className="text-gray-500 mb-6">Mật khẩu bạn nhập không khớp với thẻ xác thực GCM của văn bản này.</p>
            <button onClick={() => window.location.reload()} className="px-6 py-2.5 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 transition-colors">
              Tải lại & Nhập lại mật khẩu
            </button>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm flex-1 overflow-hidden">
            <EditorContent editor={editor} />
          </div>
        )}
      </main>
    </div>
  );
}

// ==========================================
// 4. BỘ ĐIỀU HƯỚNG TRẠNG THÁI (State Machine Root)
// ==========================================
export default function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialRoomId = urlParams.get('room');

  // Trạng thái: 'LOCAL' (Mặc định) | 'LOCKED' (Có URL ID nhưng chưa có khóa) | 'SHARED' (Đã mở khóa / Đã tạo mạng)
  const [viewState, setViewState] = useState(initialRoomId ? 'LOCKED' : 'LOCAL');
  
  const [roomId, setRoomId] = useState(initialRoomId);
  const [aesKey, setAesKey] = useState(null);
  const [isCreator, setIsCreator] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Kịch bản A: Người dùng tạo văn bản mới và bật chia sẻ
  const handleCreateShare = async (password) => {
    const newRoomId = crypto.randomUUID().split('-')[0]; // Dùng 8 ký tự đầu của UUID cho gọn
    const key = await deriveAESKey(password, newRoomId);
    
    // Cập nhật State Machine
    setRoomId(newRoomId);
    setAesKey(key);
    setIsCreator(true);
    setViewState('SHARED');
    setIsShareModalOpen(false);

    // Cập nhật thanh địa chỉ âm thầm
    window.history.pushState({}, '', `?room=${newRoomId}`);
  };

  // Kịch bản B: Người dùng nhận được link và nhập mật khẩu
  const handleUnlockJoin = async (password) => {
    const key = await deriveAESKey(password, roomId);
    setAesKey(key);
    setIsCreator(false);
    setViewState('SHARED');
  };

  // Render Component dựa trên trạng thái
  if (viewState === 'LOCKED') {
    return <UnlockScreen roomId={roomId} onUnlock={handleUnlockJoin} />;
  }

  // viewState lúc này là 'LOCAL' hoặc 'SHARED'
  return (
    <>
      <Workspace 
        viewState={viewState} 
        roomId={roomId} 
        aesKey={aesKey} 
        isCreator={isCreator}
        onShareRequest={() => setIsShareModalOpen(true)}
      />
      
      <ShareModal 
        isOpen={isShareModalOpen} 
        onClose={() => setIsShareModalOpen(false)}
        onConfirm={handleCreateShare}
      />
    </>
  );
}