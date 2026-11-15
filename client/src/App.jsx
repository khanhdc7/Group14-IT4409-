import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { useEditor, EditorContent } from '@tiptap/react';
import { Node, Mark, mergeAttributes } from '@tiptap/core';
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
  List,
  FileText,
  FileEdit,
  Users,
  Download,
  ChevronDown,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading1,
  Heading2,
  Code,
  Quote,
  Undo,
  Redo,
  LogIn,
  LogOut,
  Info,
  X,
  Palette,
  Type,
  RotateCcw,
  Image as ImageIcon,
  Upload,
  Link as LinkIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2
} from 'lucide-react';
import './index.css';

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

// Extension đổi màu chữ (TextColor) cho TipTap
const TextColor = Mark.create({
  name: 'textColor',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => element.style.color?.replace(/['"]+/g, '') || null,
        renderHTML: (attributes) => {
          if (!attributes.color) return {};
          return { style: `color: ${attributes.color}` };
        },
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: (element) => (element.style.color ? {} : false),
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      setTextColor:
        (color) =>
        ({ commands }) => {
          if (!color) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { color });
        },
      unsetTextColor:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

// Extension đổi cỡ chữ (FontSize) cho TipTap
const FontSize = Mark.create({
  name: 'fontSize',
  addAttributes() {
    return {
      size: {
        default: null,
        parseHTML: (element) => element.style.fontSize?.replace(/['"]+/g, '') || null,
        renderHTML: (attributes) => {
          if (!attributes.size) return {};
          return { style: `font-size: ${attributes.size}` };
        },
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: (element) => (element.style.fontSize ? {} : false),
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      setFontSize:
        (size) =>
        ({ commands }) => {
          if (!size) return commands.unsetMark(this.name);
          return commands.setMark(this.name, { size });
        },
      unsetFontSize:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});

// Extension hình ảnh (CustomImage) hỗ trợ kéo thả vị trí, căn lề và chỉnh kích thước
const CustomImage = Node.create({
  name: 'image',
  group: 'block',
  draggable: true,
  selectable: true,
  atom: true,

  addAttributes() {
    return {
      src: {
        default: null,
      },
      alt: {
        default: 'Hình ảnh',
      },
      width: {
        default: '50%',
      },
      align: {
        default: 'center',
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (element) => ({
          src: element.getAttribute('src'),
          alt: element.getAttribute('alt') || 'Hình ảnh',
          width: element.getAttribute('data-width') || element.style.width || '50%',
          align: element.getAttribute('data-align') || 'center',
        }),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const { width = '50%', align = 'center', src, alt } = HTMLAttributes;
    const alignStyle =
      align === 'left'
        ? 'margin-left: 0; margin-right: auto;'
        : align === 'right'
        ? 'margin-left: auto; margin-right: 0;'
        : 'margin-left: auto; margin-right: auto;';

    return [
      'img',
      mergeAttributes({
        src,
        alt,
        'data-width': width,
        'data-align': align,
        class: 'editor-image',
        style: `width: ${width}; max-width: 100%; height: auto; display: block; border-radius: 8px; margin-top: 12px; margin-bottom: 12px; ${alignStyle}`,
      }),
    ];
  },

  addCommands() {
    return {
      setImage:
        (options) =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: options,
          }),
      updateImage:
        (options) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, options),
    };
  },
});

// Hàm đọc và tối ưu dung lượng ảnh để đồng bộ E2EE mượt mà
function processImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('File không phải là hình ảnh'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
        resolve(dataUrl);
        return;
      }
      const img = new window.Image();
      img.onload = () => {
        const MAX_DIM = 1200;
        let { width, height } = img;
        if (width <= MAX_DIM && height <= MAX_DIM && file.size <= 500 * 1024) {
          resolve(dataUrl);
          return;
        }
        if (width > height && width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outputType, 0.85));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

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

const COLORS = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#d97706'];
const getRandomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

const TEXT_COLORS = [
  { label: 'Đen (Mặc định)', value: '#1f2937' },
  { label: 'Xám', value: '#6b7280' },
  { label: 'Đỏ', value: '#dc2626' },
  { label: 'Cam', value: '#ea580c' },
  { label: 'Vàng đậm', value: '#d97706' },
  { label: 'Xanh lá', value: '#16a34a' },
  { label: 'Xanh ngọc', value: '#0891b2' },
  { label: 'Xanh dương', value: '#2563eb' },
  { label: 'Tím', value: '#7c3aed' },
  { label: 'Hồng', value: '#db2777' },
];

const FONT_SIZES = [
  { label: '12px', value: '12px' },
  { label: '14px', value: '14px' },
  { label: '16px', value: '16px' },
  { label: '18px', value: '18px' },
  { label: '20px', value: '20px' },
  { label: '24px', value: '24px' },
  { label: '28px', value: '28px' },
  { label: '32px', value: '32px' },
  { label: '36px', value: '36px' },
  { label: '48px', value: '48px' },
];

// ==========================================
// 2. THANH CÔNG CỤ SOẠN THẢO (Rich Text Toolbar)
// ==========================================
function EditorToolbar({ editor, onShowToast }) {
  const [isColorOpen, setIsColorOpen] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const savedPosRef = useRef(null);
  const fileInputRef = useRef(null);

  if (!editor) return null;

  const currentColor = editor.getAttributes('textColor').color || '#1f2937';
  const currentFontSize = editor.getAttributes('fontSize').size || '';
  const isImageActive = editor.isActive('image');
  const currentImageAttrs = editor.getAttributes('image');

  const insertImageAtSavedPos = (src, alt = 'Hình ảnh') => {
    if (!src) return;
    const pos = savedPosRef.current ?? editor.state.selection.from;
    editor
      .chain()
      .focus()
      .insertContentAt(pos, {
        type: 'image',
        attrs: { src, alt, width: '50%', align: 'center' },
      })
      .run();
    setIsImageOpen(false);
    setImageUrl('');
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processImageFile(file);
      insertImageAtSavedPos(dataUrl, file.name);
    } catch (err) {
      if (onShowToast) onShowToast(err.message || 'Không thể tải hình ảnh', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleUrlSubmit = (e) => {
    e.preventDefault();
    if (!imageUrl.trim()) return;
    insertImageAtSavedPos(imageUrl.trim());
  };

  return (
    <div className="flex flex-wrap items-center gap-1 p-2 border-b border-gray-200 bg-gray-50/80 text-gray-700 rounded-t-2xl">
      <button
        type="button"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
        className="p-1.5 rounded-lg hover:bg-white hover:shadow-xs disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
        title="Hoàn tác (Ctrl+Z)"
      >
        <Undo className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
        className="p-1.5 rounded-lg hover:bg-white hover:shadow-xs disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
        title="Làm lại (Ctrl+Y)"
      >
        <Redo className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('bold') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="In đậm (Ctrl+B)"
      >
        <Bold className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('italic') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="In nghiêng (Ctrl+I)"
      >
        <Italic className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('underline') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Gạch chân (Ctrl+U)"
      >
        <UnderlineIcon className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleStrike().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('strike') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Gạch ngang"
      >
        <Strikethrough className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      {/* Chọn cỡ chữ (Font Size) */}
      <div className="flex items-center bg-white border border-gray-200 rounded-lg px-2 py-1 shadow-2xs hover:border-gray-300 transition-colors">
        <Type className="w-3.5 h-3.5 text-gray-500 mr-1.5 shrink-0" />
        <select
          value={currentFontSize}
          onChange={(e) => {
            const size = e.target.value;
            if (!size) {
              editor.chain().focus().unsetFontSize().run();
            } else {
              editor.chain().focus().setFontSize(size).run();
            }
          }}
          className="text-xs font-medium text-gray-700 bg-transparent focus:outline-hidden cursor-pointer pr-1"
          title="Cỡ chữ"
        >
          <option value="">Mặc định</option>
          {FONT_SIZES.map((fs) => (
            <option key={fs.value} value={fs.value}>
              {fs.label}
            </option>
          ))}
        </select>
      </div>

      {/* Chọn màu chữ (Text Color) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsColorOpen(!isColorOpen)}
          className="p-1.5 rounded-lg hover:bg-white hover:shadow-xs transition-all flex flex-col items-center justify-center gap-0.5"
          title="Đổi màu chữ"
        >
          <Palette className="w-4 h-4" style={{ color: currentColor }} />
          <span
            className="w-4 h-1 rounded-full"
            style={{ backgroundColor: currentColor }}
          />
        </button>

        {isColorOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsColorOpen(false)} />
            <div className="absolute left-0 mt-2 p-3 bg-white rounded-xl shadow-lg border border-gray-200 z-30 w-52 animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  Màu chữ
                </span>
                <button
                  type="button"
                  onClick={() => {
                    editor.chain().focus().unsetTextColor().run();
                    setIsColorOpen(false);
                  }}
                  className="text-xs text-gray-500 hover:text-blue-600 flex items-center gap-1 transition-colors"
                  title="Đặt lại màu mặc định"
                >
                  <RotateCcw className="w-3 h-3" />
                  Mặc định
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2 mb-3">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => {
                      editor.chain().focus().setTextColor(c.value).run();
                      setIsColorOpen(false);
                    }}
                    className={`w-7 h-7 rounded-full border transition-transform hover:scale-110 flex items-center justify-center ${
                      currentColor.toLowerCase() === c.value.toLowerCase()
                        ? 'ring-2 ring-offset-1 ring-blue-500 border-white'
                        : 'border-gray-200'
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>

              <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
                <label className="text-xs text-gray-600 font-medium">Tùy chỉnh:</label>
                <input
                  type="color"
                  value={currentColor}
                  onChange={(e) => {
                    editor.chain().focus().setTextColor(e.target.value).run();
                  }}
                  className="w-8 h-6 p-0 border-0 rounded cursor-pointer bg-transparent"
                  title="Chọn màu tùy ý"
                />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('heading', { level: 1 }) ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Tiêu đề lớn (H1)"
      >
        <Heading1 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('heading', { level: 2 }) ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Tiêu đề vừa (H2)"
      >
        <Heading2 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('bulletList') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Danh sách gạch đầu dòng"
      >
        <List className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      <button
        type="button"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('blockquote') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Trích dẫn"
      >
        <Quote className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        className={`p-1.5 rounded-lg transition-all ${editor.isActive('codeBlock') ? 'bg-blue-600 text-white shadow-xs' : 'hover:bg-white hover:shadow-xs'}`}
        title="Khối mã (Code block)"
      >
        <Code className="w-4 h-4" />
      </button>

      <div className="w-[1px] h-5 bg-gray-300 mx-1" />

      {/* Chèn hình ảnh vào vị trí con trỏ */}
      <div className="relative">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => {
            savedPosRef.current = editor.state.selection.from;
            setIsImageOpen(!isImageOpen);
          }}
          className={`p-1.5 rounded-lg transition-all flex items-center gap-1 text-xs font-medium ${
            isImageOpen || isImageActive
              ? 'bg-blue-600 text-white shadow-xs'
              : 'hover:bg-white hover:shadow-xs'
          }`}
          title="Chèn hình ảnh vào vị trí con trỏ"
        >
          <ImageIcon className="w-4 h-4" />
          <span className="hidden sm:inline">Chèn ảnh</span>
        </button>

        {isImageOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsImageOpen(false)} />
            <div className="absolute left-0 mt-2 p-3.5 bg-white rounded-xl shadow-lg border border-gray-200 z-30 w-72 animate-in fade-in zoom-in-95 duration-100">
              <div className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-2.5">
                Chèn ảnh vào vị trí con trỏ
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 px-3 mb-3 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 border border-blue-200 transition-colors"
              >
                <Upload className="w-4 h-4" />
                Tải ảnh từ máy tính
              </button>

              <form onSubmit={handleUrlSubmit} className="space-y-2">
                <label className="block text-xs text-gray-600 font-medium">
                  Hoặc dán đường dẫn (URL) ảnh:
                </label>
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <LinkIcon className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="url"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full pl-7 pr-2 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-hidden"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!imageUrl.trim()}
                    className="px-3 py-1.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg text-xs font-medium disabled:opacity-40 transition-colors shrink-0"
                  >
                    Chèn
                  </button>
                </div>
              </form>

              <p className="text-[11px] text-gray-400 mt-2.5 leading-snug">
                Mẹo: Bạn có thể kéo thả file ảnh hoặc dán (Ctrl+V) trực tiếp vào vị trí bất kỳ, hoặc kéo ảnh đã chèn để đổi vị trí.
              </p>
            </div>
          </>
        )}
      </div>

      {/* Thanh điều chỉnh vị trí (căn lề) & kích thước khi đang chọn một hình ảnh */}
      {isImageActive && (
        <div className="flex items-center gap-1 ml-1 pl-2 border-l border-blue-200 bg-blue-50/70 px-2 py-0.5 rounded-lg">
          <span className="text-[11px] font-semibold text-blue-700 mr-1 hidden md:inline">
            Ảnh:
          </span>
          <button
            type="button"
            onClick={() => editor.chain().focus().updateImage({ align: 'left' }).run()}
            className={`p-1 rounded transition-colors ${
              currentImageAttrs.align === 'left'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 hover:bg-white'
            }`}
            title="Căn trái"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().updateImage({ align: 'center' }).run()
            }
            className={`p-1 rounded transition-colors ${
              (currentImageAttrs.align || 'center') === 'center'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 hover:bg-white'
            }`}
            title="Căn giữa"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().updateImage({ align: 'right' }).run()
            }
            className={`p-1 rounded transition-colors ${
              currentImageAttrs.align === 'right'
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 hover:bg-white'
            }`}
            title="Căn phải"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-4 bg-blue-200 mx-0.5" />

          {['25%', '50%', '75%', '100%'].map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => editor.chain().focus().updateImage({ width: w }).run()}
              className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                (currentImageAttrs.width || '50%') === w
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:bg-white'
              }`}
              title={`Kích thước ${w}`}
            >
              {w}
            </button>
          ))}

          <button
            type="button"
            onClick={() => editor.chain().focus().deleteSelection().run()}
            className="p-1 rounded text-red-600 hover:bg-red-50 transition-colors ml-0.5"
            title="Xóa ảnh"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 3. TOAST, MODAL & SCREENS
// ==========================================
function Toast({ message, type = 'info', onClose }) {
  if (!message) return null;

  return (
    <div className={`toast-container toast-${type}`}>
      <Info size={18} style={{ flexShrink: 0 }} />
      <span className="text-sm font-medium">{message}</span>
      <button onClick={onClose} className="toast-close ml-auto">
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
    onConfirm(password.trim());
    setPassword('');
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="bg-blue-600 p-6 text-white text-center">
          <Shield className="w-12 h-12 mx-auto mb-2 opacity-90" />
          <h2 className="text-xl font-bold">Khóa & Chia sẻ Tài liệu</h2>
          <p className="text-blue-100 text-sm mt-1">Dữ liệu sẽ được mã hóa đầu cuối (E2EE) trước khi rời thiết bị.</p>
        </div>
        <form onSubmit={handleSubmit} className="p-6">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Tạo mật khẩu mã hóa phòng
            </label>
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-hidden transition-all text-sm"
            />
            <p className="text-xs text-gray-500 mt-2 flex items-start gap-1">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
              Hãy nhớ mật khẩu này để gửi kèm mã phòng. Máy chủ KHÔNG lưu mật khẩu và không thể khôi phục.
            </p>
          </div>
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!password.trim()}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 text-sm"
            >
              Mã hóa & Bắt đầu chia sẻ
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
    onJoin(cleanRoomId, password.trim());
    setTargetRoomId('');
    setPassword('');
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="bg-gray-900 p-6 text-white text-center">
          <LogIn className="w-12 h-12 mx-auto mb-2 opacity-90" />
          <h2 className="text-xl font-bold">Vào Phòng Cộng Tác</h2>
          <p className="text-gray-300 text-sm mt-1">Nhập mã phòng và mật khẩu giải mã để kết nối.</p>
        </div>
        <form onSubmit={handleSubmit} className="p-6">
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mã phòng (Room ID)</label>
              <input
                type="text"
                autoFocus
                value={targetRoomId}
                onChange={(e) => setTargetRoomId(e.target.value)}
                placeholder="Ví dụ: a1b2c3d4"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-gray-900 outline-hidden text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu giải mã</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu..."
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-900 focus:border-gray-900 outline-hidden text-sm"
              />
            </div>
          </div>
          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!targetRoomId.trim() || !password.trim()}
              className="px-5 py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-lg font-medium transition-colors disabled:opacity-50 text-sm"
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
    if (password.trim()) onUnlock(password.trim());
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8 text-center border border-gray-100">
        <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock className="w-8 h-8 text-blue-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Tài liệu đã bị khóa</h2>
        <p className="text-gray-500 mb-6 text-sm">
          Bạn đang truy cập phòng <span className="font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-700 font-semibold">{roomId}</span>. Vui lòng nhập mật khẩu từ người tạo để giải mã E2EE.
        </p>

        <form onSubmit={handleSubmit}>
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu giải mã..."
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-hidden text-center mb-4 text-sm"
          />
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="w-1/2 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold transition-colors text-sm"
            >
              Về bản nháp
            </button>
            <button
              type="submit"
              disabled={!password.trim()}
              className="w-1/2 py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              <Unlock className="w-4 h-4" /> Mở khóa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 4. KHÔNG GIAN LÀM VIỆC CHÍNH (Workspace)
// ==========================================
function Workspace({
  doc,
  viewState,
  roomId,
  aesKey,
  isCreator,
  onShareRequest,
  onJoinRequest,
  onStopShare,
  onShowToast,
}) {
  const [provider, setProvider] = useState(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isRoomIdCopied, setIsRoomIdCopied] = useState(false);
  const [decryptError, setDecryptError] = useState(false);
  const decryptErrorRef = useRef(decryptError);
  decryptErrorRef.current = decryptError;

  const [syncStatus, setSyncStatus] = useState(
    viewState === 'LOCAL' ? 'Lưu cục bộ (Ngoại tuyến)' : 'Đang thiết lập mạng...'
  );
  const [title, setTitle] = useState('Văn bản không tiêu đề');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isExportOpen, setIsExportOpen] = useState(false);

  // Sinh ngẫu nhiên tên và màu con trỏ người dùng
  const [currentUser, setCurrentUser] = useState(() => {
    const randomColor = getRandomColor();
    const randomNum = Math.floor(100 + Math.random() * 900);
    return {
      name: `Thành viên #${randomNum}`,
      color: randomColor,
    };
  });

  const hasPushedInitial = useRef(false);
  const sharedArrayRef = useRef(null);
  const roomMetaRef = useRef(null);
  const networkDocRef = useRef(null);

  // Cấu hình extensions cho TipTap
  const activeProvider = viewState === 'SHARED' ? provider : null;
  const extensions = [
    StarterKit.configure({ history: false }),
    Underline,
    TextColor,
    FontSize,
    CustomImage,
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
      extensions,
      editorProps: {
        attributes: {
          class: 'prose max-w-none focus:outline-hidden min-h-[480px] p-6 text-gray-800 leading-relaxed tiptap',
        },
        handleDrop: (view, event, _slice, moved) => {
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
                  const tr = view.state.tr.insert(insertPos, node);
                  view.dispatch(tr);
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
                  const tr = view.state.tr.replaceSelectionWith(node);
                  view.dispatch(tr);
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

  // Tính số từ và ký tự
  const editorText = editor ? editor.getText() : '';
  const charCount = editorText.length;
  const wordCount = editorText.trim() ? editorText.trim().split(/\s+/).length : 0;

  // Đồng bộ tiêu đề văn bản qua doc.getText('title')
  useEffect(() => {
    const yTitle = doc.getText('title');
    const initialTitle = yTitle.toString();
    setTitle(initialTitle || 'Văn bản không tiêu đề');

    const handleTitleObserve = (event) => {
      if (event.transaction.local) return;
      const val = yTitle.toString();
      setTitle(val || 'Văn bản không tiêu đề');
    };
    yTitle.observe(handleTitleObserve);

    return () => {
      yTitle.unobserve(handleTitleObserve);
    };
  }, [doc]);

  const handleTitleChange = (e) => {
    const newTitle = e.target.value;
    setTitle(newTitle);
    const yTitle = doc.getText('title');
    doc.transact(() => {
      yTitle.delete(0, yTitle.length);
      yTitle.insert(0, newTitle);
    });
  };

  // Reset khi quay về LOCAL
  useEffect(() => {
    if (viewState === 'LOCAL') {
      setProvider(null);
      setOnlineUsers([]);
      setDecryptError(false);
      setSyncStatus('Lưu cục bộ (Ngoại tuyến)');
      hasPushedInitial.current = false;
    }
  }, [viewState]);

  // Luồng mạng E2EE
  useEffect(() => {
    if (viewState !== 'SHARED' || !roomId || !aesKey) return;

    setDecryptError(false);
    const sharedDoc = new Y.Doc();
    sharedDoc.clientID = doc.clientID; // Đồng bộ clientID để CollaborationCursor nhận diện chính xác
    const sharedArray = sharedDoc.getArray('e2ee-updates');
    const roomMeta = sharedDoc.getMap('room-meta');
    let isApplyingRemote = false;

    const p = new WebsocketProvider('ws://localhost:1234', roomId, sharedDoc);
    networkDocRef.current = sharedDoc;
    sharedArrayRef.current = sharedArray;
    roomMetaRef.current = roomMeta;
    setProvider(p);

    p.on('status', (event) => {
      if (event.status === 'connected') setSyncStatus('Đã kết nối E2EE');
      else setSyncStatus('Đang kết nối lại...');
    });

    // Awareness: Quản lý con trỏ và danh sách người dùng online
    const awareness = p.awareness;
    awareness.setLocalStateField('user', currentUser);

    const handleAwarenessChange = () => {
      const states = awareness.getStates();
      const users = [];
      states.forEach((state, clientId) => {
        if (state.user) {
          users.push({ clientId, ...state.user });
        }
      });
      setOnlineUsers(users);
    };
    awareness.on('change', handleAwarenessChange);
    handleAwarenessChange();

    // Lắng nghe sự kiện chủ phòng đóng phòng qua roomMeta
    const handleMetaChange = () => {
      if (roomMeta.get('closed') === true && !isCreator) {
        onShowToast(
          `Chủ phòng đã huỷ chia sẻ phòng "${roomId}". Bạn đã được chuyển về bản nháp trống.`,
          'warning'
        );
        onStopShare(true);
      }
    };
    roomMeta.observe(handleMetaChange);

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
      } catch (err) {
        console.error('Lỗi nén lịch sử tài liệu:', err);
      } finally {
        isCompacting = false;
      }
    };

    // 1. TẢI VỀ & GIẢI MÃ KHI ĐỒNG BỘ LẦN ĐẦU
    p.on('sync', async (isSynced) => {
      if (!isSynced) return;

      if (!isCreator && roomMeta.get('closed') === true) {
        onShowToast(`Phòng "${roomId}" đã kết thúc phiên chia sẻ.`, 'warning');
        onStopShare(true);
        return;
      }

      if (isCreator && !hasPushedInitial.current) {
        roomMeta.set('closed', false);
        const fullState = Y.encodeStateAsUpdate(doc);
        const encrypted = await encryptData(fullState, aesKey);
        sharedArray.push([encrypted]);
        hasPushedInitial.current = true;
      } else if (!isCreator) {
        const allEncrypted = sharedArray.toArray();
        if (allEncrypted.length > 0) {
          isApplyingRemote = true;
          try {
            const decryptedUpdates = await Promise.all(
              allEncrypted.map((blob) => decryptData(blob, aesKey))
            );
            const merged = Y.mergeUpdates(decryptedUpdates);
            Y.applyUpdate(doc, merged, 'remote');
          } catch (e) {
            console.error('Lỗi giải mã lịch sử ban đầu:', e);
            setDecryptError(true);
            setSyncStatus('Lỗi mật khẩu giải mã!');
          } finally {
            isApplyingRemote = false;
          }
        }
      }
    });

    // 2. LẮNG NGHE CẬP NHẬT TỪ MẠNG
    const handleRemoteArrayEvent = async (event) => {
      if (event.transaction.local) return;

      for (const op of event.changes.delta) {
        if (op.insert) {
          for (const blob of op.insert) {
            try {
              const decrypted = await decryptData(blob, aesKey);
              isApplyingRemote = true;
              Y.applyUpdate(doc, decrypted, 'remote');
            } catch (e) {
              console.error('Lỗi giải mã cập nhật từ mạng:', e);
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
      if (origin === 'remote' || isApplyingRemote || decryptErrorRef.current) return;
      try {
        const encrypted = await encryptData(update, aesKey);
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
      awareness.off('change', handleAwarenessChange);
      roomMeta.unobserve(handleMetaChange);
      sharedArray.unobserve(handleRemoteArrayEvent);
      doc.off('update', handleLocalUpdate);
      p.destroy();
      sharedDoc.destroy();
      setProvider(null);
    };
  }, [viewState, roomId, aesKey, isCreator, doc, currentUser, onStopShare, onShowToast]);

  // Xử lý ngắt kết nối / Hủy chia sẻ
  const handleDisconnectRoom = () => {
    if (isCreator && networkDocRef.current && sharedArrayRef.current && roomMetaRef.current) {
      networkDocRef.current.transact(() => {
        roomMetaRef.current.set('closed', true);
        sharedArrayRef.current.delete(0, sharedArrayRef.current.length);
      });

      setTimeout(() => {
        onShowToast('Đã huỷ chia sẻ phòng và xóa dữ liệu trên máy chủ.', 'info');
        onStopShare(false);
      }, 150);
    } else {
      onShowToast(`Đã rời khỏi phòng "${roomId}".`, 'info');
      onStopShare(true);
    }
  };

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
    blockquote { border-left: 4px solid #3b82f6; padding-left: 12px; color: #4b5563; }
    pre { background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 6px; overflow-x: auto; }
  </style>
</head>
<body>
  <h1>${currentTitle}</h1>
  ${editor.getHTML()}
</body>
</html>`;
      mimeType = 'text/html';
    } else if (format === 'md') {
      content = `# ${currentTitle}\n\n${editor.getText()}`;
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

  const handleCopyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setIsRoomIdCopied(true);
    setTimeout(() => setIsRoomIdCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-900 rounded-lg flex items-center justify-center text-white shrink-0 shadow-xs">
            <FileEdit className="w-5 h-5" />
          </div>
          <div>
            <input
              type="text"
              value={title}
              onChange={handleTitleChange}
              placeholder="Văn bản không tiêu đề"
              className="text-lg font-bold text-gray-900 leading-tight bg-transparent border-b border-transparent hover:border-gray-300 focus:border-blue-500 focus:outline-hidden transition-all px-1 py-0.5 rounded w-56 sm:w-80 truncate"
              title="Nhấp để sửa tiêu đề (tự động đồng bộ E2EE)"
            />
            <div className="flex items-center gap-2 text-xs font-medium mt-0.5 px-1">
              {viewState === 'LOCAL' ? (
                <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <FileText className="w-3 h-3" /> Bản nháp cục bộ
                </span>
              ) : (
                <span
                  className={`px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    decryptError ? 'text-red-600 bg-red-50' : 'text-blue-600 bg-blue-50'
                  }`}
                >
                  <Shield className="w-3 h-3" /> {syncStatus}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Trạng thái người dùng online */}
          {viewState === 'SHARED' && (
            <div className="flex items-center gap-2 pr-2 border-r border-gray-200">
              <div className="flex items-center gap-1.5 bg-green-50 text-green-700 px-2.5 py-1 rounded-full text-xs font-semibold border border-green-200">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span className="hidden sm:inline">{onlineUsers.length || 1} trực tuyến</span>
                <span className="sm:hidden">{onlineUsers.length || 1}</span>
              </div>

              <div className="flex -space-x-1.5 overflow-hidden">
                {onlineUsers.map((u) => (
                  <span
                    key={u.clientId}
                    title={u.name}
                    style={{ backgroundColor: u.color }}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white text-xs font-bold ring-2 ring-white shadow-xs shrink-0"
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
                    if (provider) {
                      provider.awareness.setLocalStateField('user', updated);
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

          {/* Nhóm điều khiển Chia sẻ / Kết nối */}
          {viewState === 'LOCAL' ? (
            <div className="flex items-center gap-2">
              <button
                onClick={onJoinRequest}
                className="px-3.5 py-1.5 bg-white hover:bg-gray-50 text-gray-700 rounded-lg font-medium text-sm border border-gray-200 shadow-xs transition-colors flex items-center gap-1.5"
              >
                <LogIn className="w-4 h-4" />
                <span className="hidden sm:inline">Vào phòng bằng mã</span>
              </button>
              <button
                onClick={onShareRequest}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-sm transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Share2 className="w-4 h-4" /> Bật chia sẻ E2EE
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1 border border-gray-200">
              <button
                onClick={handleCopyRoomId}
                className="text-xs text-gray-600 font-mono px-2 py-1 hover:bg-white rounded transition-colors flex items-center gap-1"
                title="Bấm để copy mã phòng"
              >
                <span>Mã: <strong>{roomId}</strong></span>
                {isRoomIdCopied && <span className="text-[10px] bg-green-600 text-white px-1 rounded">Đã chép</span>}
              </button>
              <button
                onClick={handleCopyLink}
                className="px-2.5 py-1 bg-white hover:bg-gray-50 text-gray-700 rounded-md font-medium text-xs shadow-xs transition-all border border-gray-200 flex items-center gap-1"
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isCopied ? 'Đã chép link' : 'Copy link'}</span>
              </button>
              <button
                onClick={handleDisconnectRoom}
                className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-md font-medium text-xs transition-colors flex items-center gap-1 border border-red-200"
                title={isCreator ? 'Hủy phòng đối với tất cả thành viên' : 'Rời phòng về chế độ nháp'}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isCreator ? 'Huỷ chia sẻ' : 'Rời phòng'}</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Editor Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 flex flex-col relative">
        {decryptError ? (
          <div className="absolute inset-0 bg-white/90 backdrop-blur-xs z-20 flex flex-col items-center justify-center rounded-2xl border border-red-100 p-6 text-center">
            <ShieldAlert className="w-16 h-16 text-red-500 mb-4" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Giải mã thất bại</h3>
            <p className="text-gray-500 mb-6 max-w-md text-sm">
              Mật khẩu bạn nhập không khớp với thẻ xác thực GCM của văn bản phòng <strong>{roomId}</strong>.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleDisconnectRoom}
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors text-sm"
              >
                Về lại bản nháp
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 transition-colors text-sm"
              >
                Tải lại & Nhập lại mật khẩu
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-xs flex-1 flex flex-col">
            {/* Thanh công cụ định dạng */}
            <EditorToolbar editor={editor} onShowToast={onShowToast} />

            {/* Vùng gõ nội dung */}
            <div className="flex-1 overflow-y-auto">
              <EditorContent editor={editor} />
            </div>

            {/* Footer đếm từ & ký tự */}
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
// 5. BỘ ĐIỀU HƯỚNG TRẠNG THÁI (App Root)
// ==========================================
export default function App() {
  const [doc, setDoc] = useState(() => new Y.Doc());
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

    setDoc((prevDoc) => {
      prevDoc.destroy();
      return new Y.Doc();
    });
    setRoomId(targetRoomId);
    setAesKey(key);
    setIsCreator(false);
    setViewState('SHARED');
    setIsJoinModalOpen(false);

    window.history.pushState({}, '', `?room=${targetRoomId}`);
    showToast(`Đã kết nối vào phòng "${targetRoomId}"!`, 'info');
  };

  const handleUnlockJoin = async (password) => {
    const key = await deriveAESKey(password, roomId);
    setDoc((prevDoc) => {
      prevDoc.destroy();
      return new Y.Doc();
    });
    setAesKey(key);
    setIsCreator(false);
    setViewState('SHARED');
  };

  const handleStopShare = useCallback((resetDocument = false) => {
    if (resetDocument === true) {
      setDoc((prevDoc) => {
        prevDoc.destroy();
        return new Y.Doc();
      });
    }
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