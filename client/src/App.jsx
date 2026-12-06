import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEditor, EditorContent } from '@tiptap/react';
import { Mark, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import { 
  Shield, ShieldAlert, Share2, Copy, Check, Lock, Unlock, 
  FileText, FileEdit, Users, Download, ChevronDown,
  Bold, Italic, Underline as UnderlineIcon, Strikethrough, Heading1, Heading2, Code, Quote, Undo, Redo,
  Eye, EyeOff, Plus, Edit3
} from 'lucide-react';
import './App.css';

// Extension gạch chân (Underline) cho TipTap
const Underline = Mark.create({
  name: 'underline',
  parseHTML() {
    return [{ tag: 'u' }, { style: 'text-decoration=underline' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['u', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      toggleUnderline: () => ({ commands }) => commands.toggleMark(this.name),
    };
  },
  addKeyboardShortcuts() {
    return {
      'Mod-u': () => this.editor.commands.toggleUnderline(),
      'Mod-U': () => this.editor.commands.toggleUnderline(),
    };
  },
});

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

// Chuyển đổi cấu trúc JSON của TipTap sang Markdown giữ nguyên định dạng
function serializeToMarkdown(node) {
  if (!node) return '';

  if (node.type === 'text') {
    let text = node.text || '';
    if (node.marks && node.marks.length > 0) {
      const hasCode = node.marks.some(m => m.type === 'code');
      if (hasCode) text = `\`${text}\``;
      for (const mark of node.marks) {
        if (mark.type === 'bold') text = `**${text}**`;
        else if (mark.type === 'italic') text = `*${text}*`;
        else if (mark.type === 'strike') text = `~~${text}~~`;
        else if (mark.type === 'underline') text = `<u>${text}</u>`;
      }
    }
    return text;
  }

  if (node.type === 'hardBreak') return '  \n';

  const children = node.content || [];

  switch (node.type) {
    case 'doc':
      return children.map(serializeToMarkdown).join('\n\n').trim();
    case 'paragraph':
      return children.map(serializeToMarkdown).join('');
    case 'heading': {
      const level = node.attrs?.level || 1;
      return `${'#'.repeat(level)} ${children.map(serializeToMarkdown).join('')}`;
    }
    case 'blockquote': {
      const inner = children.map(serializeToMarkdown).join('\n\n');
      return inner
        .split('\n')
        .map(line => `> ${line}`)
        .join('\n');
    }
    case 'codeBlock': {
      const lang = node.attrs?.language || '';
      const rawCode = children.map(c => c.text || '').join('');
      return `\`\`\`${lang}\n${rawCode}\n\`\`\``;
    }
    case 'bulletList':
      return children.map(item => `- ${serializeToMarkdown(item)}`).join('\n');
    case 'orderedList':
      return children
        .map((item, idx) => `${(node.attrs?.start || 1) + idx}. ${serializeToMarkdown(item)}`)
        .join('\n');
    case 'listItem':
      return children.map(serializeToMarkdown).join('\n  ');
    case 'horizontalRule':
      return '---';
    default:
      return children.map(serializeToMarkdown).join('');
  }
}

// ==========================================
// 2. THANH CÔNG CỤ SOẠN THẢO (Rich Text Toolbar)
// ==========================================
function EditorToolbar({
  editor,
  isReadOnly,
  isEnforcedByOwner,
  onToggleReadOnly,
  isCreator,
  isShared,
  isLockedForViewers,
  onToggleLockForViewers,
}) {
  if (!editor) return null;

  // Trường hợp 1: Người xem bị Chủ phòng khóa cứng quyền sửa
  if (isEnforcedByOwner) {
    return (
      <div className="flex items-center justify-between p-2.5 px-4 border-b border-amber-200/80 bg-amber-50/80 text-amber-900 rounded-t-2xl text-xs transition-all">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span className="font-semibold text-amber-900">Chế độ chỉ đọc</span>
          <span className="text-amber-700 hidden sm:inline">— Chủ sở hữu đã khóa chỉnh sửa đối với người xem.</span>
        </div>
        <span className="text-[11px] font-semibold bg-amber-200/80 text-amber-800 px-2.5 py-1 rounded-md flex items-center gap-1 shadow-xs">
          <Lock className="w-3 h-3 text-amber-700" /> Chỉ xem (View-only)
        </span>
      </div>
    );
  }

  // Trường hợp 2: Chế độ tự khóa bàn phím cá nhân
  if (isReadOnly) {
    return (
      <div className="flex items-center justify-between p-2.5 px-4 border-b border-amber-200/80 bg-amber-50/80 text-amber-900 rounded-t-2xl text-xs transition-all">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span className="font-semibold text-amber-900">Chế độ chỉ đọc</span>
          <span className="text-amber-700 hidden sm:inline">— Bàn phím đã khóa để tránh vô tình chỉnh sửa.</span>
        </div>
        <button
          type="button"
          onClick={onToggleReadOnly}
          className="px-3 py-1.5 bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-300 rounded-lg font-medium shadow-xs transition-all flex items-center gap-1.5"
          title="Bật lại chế độ chỉnh sửa"
        >
          <Edit3 className="w-3.5 h-3.5 text-amber-700" />
          <span>Bật chỉnh sửa</span>
        </button>
      </div>
    );
  }

  // Trường hợp 3: Thanh công cụ soạn thảo bình thường
  return (
    <div className="flex flex-wrap items-center gap-1 p-2 border-b border-gray-200 bg-gray-50/80 text-gray-700 rounded-t-2xl">
      {/* Hoàn tác / Làm lại */}
      <button
        type="button"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
        className="p-1.5 rounded-lg hover:bg-white hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
        title="Hoàn tác (Ctrl+Z)"
      >
        <Undo className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
        className="p-1.5 rounded-lg hover:bg-white hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
        title="Làm lại (Ctrl+Y)"
      >
        <Redo className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      {/* Định dạng chữ: In đậm, In nghiêng, Gạch chân, Gạch ngang */}
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('bold') ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
        title="In đậm (Ctrl+B)"
      >
        <Bold className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('italic') ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
        title="In nghiêng (Ctrl+I)"
      >
        <Italic className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('underline') ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
        title="Gạch chân (Ctrl+U)"
      >
        <UnderlineIcon className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('strike') ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
        title="Gạch ngang"
      >
        <Strikethrough className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      {/* Tiêu đề: H1, H2 */}
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('heading', { level: 1 }) ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
        title="Tiêu đề lớn (H1)"
      >
        <Heading1 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('heading', { level: 2 }) ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
        title="Tiêu đề vừa (H2)"
      >
        <Heading2 className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      {/* Trích dẫn & Khối mã */}
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('blockquote') ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
        title="Trích dẫn"
      >
        <Quote className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('codeBlock') ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-white hover:shadow-sm'}`}
        title="Khối mã (Code block)"
      >
        <Code className="w-4 h-4" />
      </button>

      {/* Các nút điều khiển quyền & Chỉ đọc ở góc phải */}
      <div className="ml-auto flex items-center gap-1.5">
        {/* Nút phân quyền dành riêng cho Chủ phòng khi ở chế độ SHARED */}
        {isShared && isCreator && (
          <button
            type="button"
            onClick={onToggleLockForViewers}
            className={`px-2.5 py-1 text-xs rounded-lg border shadow-xs transition-all flex items-center gap-1.5 ${
              isLockedForViewers
                ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300 font-semibold'
                : 'bg-white hover:bg-gray-100 text-gray-700 border-gray-200 font-medium'
            }`}
            title={
              isLockedForViewers
                ? 'Đang khóa: Người truy cập qua link chỉ có quyền đọc. Bấm để mở quyền sửa.'
                : 'Mọi người đều có thể cùng sửa. Bấm để khóa quyền sửa của người xem (chuyển sang chỉ đọc).'
            }
          >
            {isLockedForViewers ? (
              <>
                <Lock className="w-3.5 h-3.5 text-amber-700" />
                <span>Đang khóa người xem</span>
              </>
            ) : (
              <>
                <Unlock className="w-3.5 h-3.5 text-green-600" />
                <span className="hidden sm:inline">Khóa người xem</span>
                <span className="sm:hidden">Khóa</span>
              </>
            )}
          </button>
        )}

        {/* Nút tự khóa bàn phím cá nhân */}
        <button
          type="button"
          onClick={onToggleReadOnly}
          className="px-2.5 py-1 text-xs font-medium text-gray-600 bg-white hover:bg-gray-100 hover:text-gray-900 border border-gray-200 rounded-lg shadow-xs transition-all flex items-center gap-1.5"
          title="Khóa bàn phím cá nhân, chuyển sang chế độ chỉ đọc"
        >
          <Eye className="w-3.5 h-3.5 text-gray-500" />
          <span className="hidden sm:inline">Chỉ đọc</span>
        </button>
      </div>
    </div>
  );
}

// ==========================================
// 3. CÁC THÀNH PHẦN MODAL & SCREEN
// ==========================================
function ShareModal({ isOpen, onClose, onConfirm }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleClose = () => {
    setError('');
    setPassword('');
    setShowPassword(false);
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!password) return;
    if (password.length < 6) {
      setError('Mật khẩu phải có tối thiểu 6 ký tự để bảo vệ chống dò mã (Brute-force).');
      return;
    }
    setError('');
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
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error && e.target.value.length >= 6) {
                    setError('');
                  }
                }}
                placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)..."
                className={`w-full px-4 py-3 pr-11 border rounded-lg focus:ring-2 outline-none transition-all ${
                  error 
                    ? 'border-red-400 focus:ring-red-300' 
                    : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1"
                title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {error ? (
              <p className="text-xs text-red-600 mt-2 font-medium flex items-center gap-1">
                <ShieldAlert className="w-4 h-4 flex-shrink-0 text-red-500" />
                {error}
              </p>
            ) : (
              <p className="text-xs text-gray-500 mt-2 flex items-start gap-1">
                <ShieldAlert className="w-4 h-4 text-amber-500 flex-shrink-0" />
                Mật khẩu tối thiểu 6 ký tự để chống tấn công brute-force.
              </p>
            )}
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" onClick={handleClose} className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors">
              Hủy
            </button>
            <button 
              type="submit" 
              disabled={password.length < 6} 
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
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
  const [showPassword, setShowPassword] = useState(false);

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
          <div className="relative mb-4">
            <input
              type={showPassword ? 'text' : 'password'}
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mật khẩu giải mã..."
              className="w-full px-4 py-3 pr-11 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-center transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1"
              title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          <button type="submit" disabled={!password} className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
            <Unlock className="w-5 h-5" /> Mở khóa ngay
          </button>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 4. KHÔNG GIAN LÀM VIỆC CHÍNH (Workspace)
// ==========================================
function Workspace({ doc, viewState, roomId, aesKey, isCreator, onShareRequest, initialReadOnly = false }) {
  const [provider, setProvider] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [decryptError, setDecryptError] = useState(false);
  const [syncStatus, setSyncStatus] = useState(viewState === 'LOCAL' ? 'Lưu cục bộ (Ngoại tuyến)' : 'Đang thiết lập mạng...');
  const [title, setTitle] = useState('Văn bản không tiêu đề');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isLocalReadOnly, setIsLocalReadOnly] = useState(() => initialReadOnly);
  const [isLockedForViewers, setIsLockedForViewers] = useState(false);

  // Sinh ngẫu nhiên tên và màu hiển thị cho con trỏ cộng tác
  const [currentUser, setCurrentUser] = useState(() => {
    const colors = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#d97706'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const randomNum = Math.floor(100 + Math.random() * 900);
    return {
      name: `Thành viên #${randomNum}`,
      color: randomColor,
    };
  });

  const hasPushedInitial = useRef(false);

  // Đồng bộ cấu hình quyền (chủ phòng khóa người xem) qua doc.getMap('docConfig')
  useEffect(() => {
    const docConfig = doc.getMap('docConfig');
    const syncLockState = () => {
      const val = docConfig.get('lockedForViewers');
      if (typeof val === 'boolean') {
        setIsLockedForViewers(val);
      }
    };

    syncLockState();
    docConfig.observe(syncLockState);

    return () => {
      docConfig.unobserve(syncLockState);
    };
  }, [doc]);

  // Người xem bị ép chỉ đọc nếu chủ phòng bật khóa
  const isEnforcedByOwner = !isCreator && viewState === 'SHARED' && isLockedForViewers;
  const effectiveReadOnly = isEnforcedByOwner || isLocalReadOnly;

  // Cấu hình extensions cho TipTap (Gắn Collaboration Cursor khi có provider)
  const extensions = [
    StarterKit.configure({ history: false }),
    Underline,
    Collaboration.configure({ document: doc }),
    ...(provider
      ? [
          CollaborationCursor.configure({
            provider,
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
          class: 'prose max-w-none focus:outline-none min-h-[480px] p-6 text-gray-800 leading-relaxed tiptap',
        },
      },
    },
    [provider]
  );

  // Cập nhật trạng thái editable khi effectiveReadOnly thay đổi
  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      editor.setEditable(!effectiveReadOnly);
    }
  }, [editor, effectiveReadOnly]);

  // Chủ phòng bật / tắt khóa quyền sửa của người xem
  const handleToggleLockForViewers = () => {
    if (!isCreator) return;
    const docConfig = doc.getMap('docConfig');
    const nextVal = !isLockedForViewers;
    doc.transact(() => {
      docConfig.set('lockedForViewers', nextVal);
    });
  };

  // Tự khóa / mở bàn phím cá nhân
  const toggleLocalReadOnly = () => {
    if (isEnforcedByOwner) return; // Nếu bị chủ phòng khóa thì người xem không thể tự mở
    setIsLocalReadOnly(prev => {
      const next = !prev;
      const url = new URL(window.location);
      if (next) {
        url.searchParams.set('mode', 'readonly');
      } else {
        url.searchParams.delete('mode');
      }
      window.history.replaceState({}, '', url);
      return next;
    });
  };

  // Tính toán số từ và ký tự theo thời gian thực
  const editorText = editor ? editor.getText() : '';
  const charCount = editorText.length;
  const wordCount = editorText.trim() ? editorText.trim().split(/\s+/).length : 0;

  // Đồng bộ tiêu đề văn bản qua doc.getText('title')
  useEffect(() => {
    const yTitle = doc.getText('title');
    const initialTitle = yTitle.toString();
    if (initialTitle) {
      setTitle(initialTitle);
    }

    const handleTitleObserve = () => {
      setTitle(yTitle.toString());
    };
    yTitle.observe(handleTitleObserve);

    return () => {
      yTitle.unobserve(handleTitleObserve);
    };
  }, [doc]);

  // Cập nhật tiêu đề tab trình duyệt theo thời gian thực
  useEffect(() => {
    document.title = title.trim() || 'Văn bản không tiêu đề';
  }, [title]);

  const handleTitleChange = (e) => {
    const newTitle = e.target.value;
    setTitle(newTitle);
    const yTitle = doc.getText('title');
    doc.transact(() => {
      yTitle.delete(0, yTitle.length);
      yTitle.insert(0, newTitle);
    });
  };

  // Luồng mạng E2EE
  useEffect(() => {
    if (viewState !== 'SHARED' || !roomId || !aesKey) return;

    const sharedDoc = new Y.Doc();
    sharedDoc.clientID = doc.clientID; // Đồng bộ clientID để CollaborationCursor nhận diện chính xác
    const sharedArray = sharedDoc.getArray('e2ee-updates');
    let isApplyingRemote = false;

    const p = new WebsocketProvider('ws://localhost:1234', roomId, sharedDoc);
    setProvider(p);

    p.on('status', event => {
      if (event.status === 'connected') setSyncStatus('Đã kết nối E2EE');
      else setSyncStatus('Đang kết nối lại...');
    });

    // TẢI VỀ & GIẢI MÃ KHI ĐỒNG BỘ MẠNG
    p.on('sync', async (isSynced) => {
      if (!isSynced) return;

      const allEncrypted = sharedArray.toArray();

      // Nếu trên server đã có dữ liệu (cả người xem mới vào lẫn Chủ phòng bấm F5 tải lại trang)
      if (allEncrypted.length > 0) {
        isApplyingRemote = true;
        try {
          const decryptedUpdates = await Promise.all(
            allEncrypted.map(blob => decryptData(blob, aesKey))
          );
          const merged = Y.mergeUpdates(decryptedUpdates);
          Y.applyUpdate(doc, merged, 'remote');
          hasPushedInitial.current = true;
        } catch (e) {
          console.error("Lỗi giải mã lịch sử:", e);
          setDecryptError(true);
          setSyncStatus('Lỗi mật khẩu!');
        } finally {
          isApplyingRemote = false;
        }
      } 
      // Nếu phòng mới tinh chưa có dữ liệu trên server -> Chủ phòng đẩy bản nháp khởi tạo lên
      else if (isCreator && !hasPushedInitial.current) {
        try {
          const currentState = Y.encodeStateAsUpdate(doc);
          const encrypted = await encryptData(currentState, aesKey);
          sharedArray.push([encrypted]);
          hasPushedInitial.current = true;
        } catch (e) {
          console.error("Lỗi mã hóa trạng thái khởi tạo:", e);
        }
      }
    });

    // LẮNG NGHE THAY ĐỔI TỪ MẠNG
    sharedArray.observe(async (event) => {
      if (event.transaction.local) return;

      for (const op of event.changes.delta) {
        if (op.insert) {
          for (const blob of op.insert) {
            try {
              const decrypted = await decryptData(blob, aesKey);
              isApplyingRemote = true;
              Y.applyUpdate(doc, decrypted, 'remote');
            } catch(e) {
              console.error("Lỗi giải mã cập nhật từ mạng:", e);
            } finally {
              isApplyingRemote = false;
            }
          }
        }
      }
    });

    // Cơ chế nén lịch sử (Compaction)
    let isCompacting = false;
    const compactHistory = async () => {
      if (isCompacting || sharedArray.length < 50) return;
      isCompacting = true;
      try {
        const fullSnapshot = Y.encodeStateAsUpdate(doc);
        const encryptedSnapshot = await encryptData(fullSnapshot, aesKey);

        sharedDoc.transact(() => {
          sharedArray.delete(0, sharedArray.length);
          sharedArray.push([encryptedSnapshot]);
        });
        console.log(`[E2EE] Đã nén lịch sử tài liệu thành 1 snapshot.`);
      } catch (err) {
        console.error("Lỗi nén lịch sử tài liệu:", err);
      } finally {
        isCompacting = false;
      }
    };

    // BẮT THAO TÁC GÕ TẠI LOCAL & ĐẨY LÊN MẠNG
    const handleLocalUpdate = async (update, origin) => {
      if (origin === 'remote' || isApplyingRemote || decryptError) return;

      // Bảo vệ: Nếu là người xem và chủ phòng đang khóa quyền sửa, chặn không gửi update lên mạng
      const docConfig = doc.getMap('docConfig');
      if (!isCreator && docConfig.get('lockedForViewers')) {
        console.warn('[E2EE Security] Bị chặn: Bạn không có quyền chỉnh sửa khi chủ phòng đã khóa.');
        return;
      }

      try {
        const encrypted = await encryptData(update, aesKey);
        sharedArray.push([encrypted]);

        if (sharedArray.length >= 50) {
          compactHistory();
        }
      } catch (e) {
        console.error("Lỗi mã hóa dữ liệu cục bộ:", e);
      }
    };
    doc.on('update', handleLocalUpdate);

    return () => {
      doc.off('update', handleLocalUpdate);
      p.destroy();
      sharedDoc.destroy();
      setProvider(null);
    };
  }, [viewState, roomId, aesKey, isCreator, doc, decryptError]);

  // Theo dõi danh sách người dùng online qua Awareness
  useEffect(() => {
    if (!provider) {
      setOnlineUsers([]);
      return;
    }

    const updateUsers = () => {
      const states = provider.awareness.getStates();
      const users = [];
      states.forEach((state, clientId) => {
        if (state.user) {
          users.push({ clientId, ...state.user });
        }
      });
      setOnlineUsers(users);
    };

    provider.awareness.on('change', updateUsers);
    updateUsers();

    return () => {
      provider.awareness.off('change', updateUsers);
    };
  }, [provider]);

  // Hàm xuất tài liệu
  const handleExport = (format) => {
    setIsExportOpen(false);
    if (!editor) return;

    const currentTitle = title.trim() || 'tai-lieu';
    let content = '';
    let filename = `${currentTitle}.${format}`;
    let mimeType = 'text/plain';

    if (format === 'html') {
      content = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <title>${currentTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #1f2937; }
    h1 { border-bottom: 2px solid #e5e7eb; padding-bottom: 8px; }
    blockquote { border-left: 4px solid #3b82f6; padding-left: 12px; color: #4b5563; font-style: italic; }
    code { background: #f1f5f9; color: #0f172a; padding: 2px 5px; border-radius: 4px; font-family: monospace; }
    pre { background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 6px; overflow-x: auto; }
    pre code { background: transparent; color: inherit; padding: 0; }
  </style>
</head>
<body>
  <h1>${currentTitle}</h1>
  ${editor.getHTML()}
</body>
</html>`;
      mimeType = 'text/html';
    } else if (format === 'md') {
      const markdownBody = serializeToMarkdown(editor.getJSON());
      content = `# ${currentTitle}\n\n${markdownBody}\n`;
      mimeType = 'text/markdown';
      filename = `${currentTitle}.md`;
    } else {
      content = `${currentTitle}\n\n${editor.getText()}`;
      filename = `${currentTitle}.txt`;
    }

    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-left">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-900 rounded-lg flex items-center justify-center text-white flex-shrink-0 shadow-sm">
            <FileEdit className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={title}
                onChange={effectiveReadOnly ? undefined : handleTitleChange}
                readOnly={effectiveReadOnly}
                placeholder="Văn bản không tiêu đề"
                className={`text-lg font-bold text-gray-900 leading-tight bg-transparent border-b border-transparent ${
                  effectiveReadOnly ? 'cursor-default' : 'hover:border-gray-300 focus:border-blue-500 focus:outline-none'
                } transition-all px-1 py-0.5 rounded w-48 sm:w-72 truncate`}
                title={effectiveReadOnly ? 'Văn bản đang ở chế độ chỉ đọc (khóa tiêu đề)' : 'Nhấp để sửa tiêu đề văn bản (tự động đồng bộ E2EE)'}
              />
              {/* Nút Tạo mới văn bản nhanh đặt ngay bên cạnh tiêu đề */}
              <button
                type="button"
                onClick={() => {
                  if (viewState === 'SHARED') {
                    if (window.confirm('Tạo văn bản mới sẽ rời khỏi phòng hiện tại. Bạn có muốn tiếp tục?')) {
                      window.location.href = window.location.pathname;
                    }
                  } else {
                    window.location.reload();
                  }
                }}
                className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium text-xs border border-gray-200 shadow-xs transition-all flex items-center gap-1 flex-shrink-0"
                title="Tạo văn bản mới"
              >
                <Plus className="w-3.5 h-3.5 text-gray-600" />
                <span className="hidden sm:inline">Tạo mới</span>
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium mt-0.5 px-1">
              {viewState === 'LOCAL' ? (
                <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                  <FileText className="w-3 h-3" /> Bản nháp cục bộ
                </span>
              ) : decryptError ? (
                <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  <ShieldAlert className="w-3 h-3" /> {syncStatus}
                </span>
              ) : syncStatus === 'Đã kết nối E2EE' ? (
                <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                  <Shield className="w-3 h-3" /> {syncStatus}
                </span>
              ) : (
                <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                  <Shield className="w-3 h-3" /> {syncStatus}
                </span>
              )}

              {isEnforcedByOwner ? (
                <span className="text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium">
                  <Lock className="w-3 h-3 text-amber-700" /> Bị khóa bởi chủ phòng
                </span>
              ) : effectiveReadOnly ? (
                <span className="text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium">
                  <Lock className="w-3 h-3 text-amber-700" /> Chỉ đọc
                </span>
              ) : isCreator && isLockedForViewers ? (
                <span className="text-blue-800 bg-blue-100/80 px-2 py-0.5 rounded-full flex items-center gap-1 font-medium">
                  <Lock className="w-3 h-3 text-blue-700" /> Đang khóa người xem
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Huy hiệu Chủ phòng */}
          {viewState === 'SHARED' && isCreator && (
            <span className="hidden md:inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold bg-gray-900 text-white shadow-xs">
              Chủ phòng
            </span>
          )}

          {/* Danh sách người dùng online & Đổi tên */}
          {viewState === 'SHARED' && (
            <div className="flex items-center gap-2 pr-2 border-r border-gray-200">
              <div className="flex items-center gap-1.5 bg-green-50 text-green-700 px-2.5 py-1 rounded-full text-xs font-semibold border border-green-200">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span className="hidden sm:inline">{onlineUsers.length || 1} trực tuyến</span>
                <span className="sm:hidden">{onlineUsers.length || 1}</span>
              </div>

              <div className="flex -space-x-1.5 overflow-hidden">
                {onlineUsers.map(u => (
                  <span
                    key={u.clientId}
                    title={u.name}
                    style={{ backgroundColor: u.color }}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white text-xs font-bold ring-2 ring-white shadow-xs flex-shrink-0"
                  >
                    {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  const newName = prompt('Nhập tên hiển thị của bạn:', currentUser.name);
                  if (newName && newName.trim()) {
                    const updated = { ...currentUser, name: newName.trim() };
                    setCurrentUser(updated);
                    if (editor?.commands?.updateUser) {
                      editor.commands.updateUser(updated);
                    }
                  }
                }}
                className="hidden md:flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
                title="Bấm để đổi tên hiển thị của bạn"
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: currentUser.color }}></span>
                <span className="max-w-[100px] truncate">{currentUser.name}</span>
              </button>
            </div>
          )}

          {/* Menu Xuất file */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsExportOpen(!isExportOpen)}
              className="px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 rounded-lg font-medium text-sm border border-gray-200 shadow-xs transition-all flex items-center gap-1.5"
              title="Xuất file về máy"
            >
              <Download className="w-4 h-4 text-gray-600" />
              <span className="hidden sm:inline">Xuất</span>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>

            {isExportOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setIsExportOpen(false)} />
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    Định dạng tải về
                  </div>
                  <button
                    onClick={() => handleExport('md')}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between"
                  >
                    <span>Markdown</span>
                    <span className="text-xs text-gray-400 font-mono">.md</span>
                  </button>
                  <button
                    onClick={() => handleExport('html')}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between"
                  >
                    <span>Trang Web (HTML)</span>
                    <span className="text-xs text-gray-400 font-mono">.html</span>
                  </button>
                  <button
                    onClick={() => handleExport('txt')}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600 transition-colors flex items-center justify-between"
                  >
                    <span>Văn bản thuần</span>
                    <span className="text-xs text-gray-400 font-mono">.txt</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Nút Share / Copy Link */}
          {viewState === 'LOCAL' ? (
            <button 
              onClick={onShareRequest}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-sm transition-colors flex items-center gap-2 shadow-xs"
            >
              <Share2 className="w-4 h-4" /> Bật chia sẻ an toàn
            </button>
          ) : (
            <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1 border border-gray-200">
              <span className="text-xs text-gray-500 font-mono px-2 hidden sm:inline">ID: {roomId}</span>
              <button 
                onClick={handleCopyLink}
                className="px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 rounded-md font-medium text-sm shadow-xs transition-all border border-gray-200 flex items-center gap-1.5"
              >
                {isCopied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                <span>{isCopied ? 'Đã chép link' : 'Copy link'}</span>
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
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm flex-1 flex flex-col overflow-hidden">
            {/* Thanh công cụ soạn thảo */}
            <EditorToolbar 
              editor={editor} 
              isReadOnly={effectiveReadOnly}
              isEnforcedByOwner={isEnforcedByOwner}
              onToggleReadOnly={toggleLocalReadOnly}
              isCreator={isCreator}
              isShared={viewState === 'SHARED'}
              isLockedForViewers={isLockedForViewers}
              onToggleLockForViewers={handleToggleLockForViewers}
            />
            
            {/* Vùng gõ nội dung */}
            <div className="flex-1 overflow-y-auto">
              <EditorContent editor={editor} />
            </div>

            {/* Thanh đếm số từ và ký tự tinh gọn */}
            <div className="px-5 py-2 bg-gray-50/80 border-t border-gray-200 flex items-center justify-end text-xs text-gray-500 rounded-b-2xl">
              <span className="font-medium text-gray-600">{wordCount} từ</span>
              <span className="mx-1.5 text-gray-300">·</span>
              <span className="font-medium text-gray-600">{charCount} ký tự</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// ==========================================
// 5. BỘ ĐIỀU HƯỚNG TRẠNG THÁI (State Machine Root)
// ==========================================
export default function App() {
  const [doc] = useState(() => new Y.Doc());
  const urlParams = new URLSearchParams(window.location.search);
  const initialRoomId = urlParams.get('room');
  const initialReadOnly = urlParams.get('mode') === 'readonly' || urlParams.get('mode') === 'view';

  const [viewState, setViewState] = useState(initialRoomId ? 'LOCKED' : 'LOCAL');
  const [roomId, setRoomId] = useState(initialRoomId);
  const [aesKey, setAesKey] = useState(null);
  const [isCreator, setIsCreator] = useState(() => {
    if (!initialRoomId) return true; // Nếu đang ở chế độ bản nháp cục bộ thì người dùng là người tạo
    return sessionStorage.getItem('e2ee_creator_' + initialRoomId) === 'true';
  });
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Kịch bản A: Người dùng tạo văn bản mới và bật chia sẻ
  const handleCreateShare = async (password) => {
    const newRoomId = crypto.randomUUID().split('-')[0]; // Dùng 8 ký tự đầu của UUID cho gọn
    const key = await deriveAESKey(password, newRoomId);
    
    sessionStorage.setItem('e2ee_creator_' + newRoomId, 'true');
    setRoomId(newRoomId);
    setAesKey(key);
    setIsCreator(true);
    setViewState('SHARED');
    setIsShareModalOpen(false);

    window.history.pushState({}, '', `?room=${newRoomId}`);
  };

  // Kịch bản B: Người dùng nhận được link và nhập mật khẩu thủ công
  const handleUnlockJoin = async (password) => {
    const key = await deriveAESKey(password, roomId);
    const wasCreator = sessionStorage.getItem('e2ee_creator_' + roomId) === 'true';
    setAesKey(key);
    setIsCreator(wasCreator);
    setViewState('SHARED');
  };

  if (viewState === 'LOCKED') {
    return <UnlockScreen roomId={roomId} onUnlock={handleUnlockJoin} />;
  }

  return (
    <>
      <Workspace 
        doc={doc}
        viewState={viewState} 
        roomId={roomId} 
        aesKey={aesKey} 
        isCreator={isCreator}
        initialReadOnly={initialReadOnly}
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
