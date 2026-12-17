import { useState, useRef } from 'react';
import {
  Lock,
  Unlock,
  List,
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
  Palette,
  Type,
  RotateCcw,
  Image as ImageIcon,
  Upload,
  Link as LinkIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Eye,
  Edit3,
  Search,
} from 'lucide-react';
import {
  TEXT_COLORS,
  FONT_SIZES,
  FONT_FAMILIES,
  BULLET_TYPES,
} from '../constants/editorConstants';
import { BULLET_FULL_REGEX, BULLET_EMPTY_REGEX } from '../extensions/smartBullet';
import { processImageFile } from '../utils/documentExport';

// ==========================================
// THANH CÔNG CỤ SOẠN THẢO (Rich Text Toolbar)
// ==========================================
export default function EditorToolbar({
  editor,
  onShowToast,
  isReadOnly,
  isEnforcedByOwner,
  onToggleReadOnly,
  isCreator,
  isShared,
  isLockedForViewers,
  onToggleLockForViewers,
  isSearchOpen,
  onToggleSearch,
}) {
  const [isColorOpen, setIsColorOpen] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [isBulletOpen, setIsBulletOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const savedPosRef = useRef(null);
  const fileInputRef = useRef(null);

  if (!editor) return null;

  // Trường hợp 1: Người xem bị Chủ phòng khóa cứng quyền sửa
  if (isEnforcedByOwner) {
    return (
      <div className="flex items-center justify-between p-2.5 px-4 border-b border-amber-200/80 bg-amber-50/80 text-amber-900 rounded-t-2xl text-xs transition-all">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span className="font-semibold text-amber-900">Chế độ chỉ đọc</span>
          <span className="text-amber-700 hidden sm:inline">
            — Chủ sở hữu đã khóa chỉnh sửa đối với người xem.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSearch}
            className={`px-2.5 py-1 rounded-md border font-medium flex items-center gap-1 transition-all ${
              isSearchOpen
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-amber-100/60 text-amber-900 border-amber-300'
            }`}
            title="Tìm kiếm trong văn bản (Ctrl+F)"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm kiếm</span>
          </button>
          <span className="text-[11px] font-semibold bg-amber-200/80 text-amber-800 px-2.5 py-1 rounded-md flex items-center gap-1 shadow-xs">
            <Lock className="w-3 h-3 text-amber-700" /> Chỉ xem (View-only)
          </span>
        </div>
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
          <span className="text-amber-700 hidden sm:inline">
            — Bàn phím đã khóa để tránh vô tình chỉnh sửa.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSearch}
            className={`px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition-all ${
              isSearchOpen
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-amber-100/60 text-amber-900 border-amber-300'
            }`}
            title="Tìm kiếm trong văn bản (Ctrl+F)"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm kiếm</span>
          </button>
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
      </div>
    );
  }

  const currentColor = editor.getAttributes('textColor').color || '#1f2937';
  const currentFontSize = editor.getAttributes('fontSize').size || '';
  const currentFontFamily = editor.getAttributes('fontFamily').family || '';
  const isImageActive = editor.isActive('image');
  const currentImageAttrs = editor.getAttributes('image');

  // Kiểm tra dòng hiện tại đang dùng loại gạch đầu dòng nào
  const currentLineText =
    editor.state.selection.$from.parent.type.name === 'paragraph'
      ? editor.state.selection.$from.parent.textContent
      : '';
  const currentBulletMatch =
    currentLineText.match(BULLET_FULL_REGEX) ||
    currentLineText.match(BULLET_EMPTY_REGEX);
  const activeBulletMarker = currentBulletMatch ? currentBulletMatch[2] : null;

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

      {/* Chọn phông chữ */}
      <div className="flex items-center bg-white border border-gray-200 rounded-lg px-2 py-1 shadow-2xs hover:border-gray-300 transition-colors">
        <select
          value={currentFontFamily}
          onChange={(e) => {
            const family = e.target.value;
            if (!family) {
              editor.chain().focus().unsetFontFamily().run();
            } else {
              editor.chain().focus().setFontFamily(family).run();
            }
          }}
          className="text-xs font-medium text-gray-700 bg-transparent focus:outline-hidden cursor-pointer pr-1 max-w-[130px]"
          title="Phông chữ"
        >
          <option value="">Phông mặc định</option>
          {FONT_FAMILIES.map((ff) => (
            <option key={ff.value} value={ff.value} style={{ fontFamily: ff.value }}>
              {ff.label}
            </option>
          ))}
        </select>
      </div>

      {/* Chọn cỡ chữ */}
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

      {/* Chọn màu chữ */}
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

      {/* Menu chọn loại Danh sách gạch đầu dòng */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsBulletOpen(!isBulletOpen)}
          className={`px-2 py-1.5 rounded-lg transition-all flex items-center gap-1 ${
            isBulletOpen || activeBulletMarker
              ? 'bg-blue-600 text-white shadow-xs'
              : 'hover:bg-white hover:shadow-xs'
          }`}
          title="Danh sách gạch đầu dòng (chọn kiểu -, 1., +, •...)"
        >
          <List className="w-4 h-4" />
          {activeBulletMarker && (
            <span className="text-[11px] font-mono font-bold px-1 rounded bg-white/20">
              {activeBulletMarker}
            </span>
          )}
          <ChevronDown className="w-3 h-3 opacity-80" />
        </button>

        {isBulletOpen && (
          <>
            <div className="fixed inset-0 z-20" onClick={() => setIsBulletOpen(false)} />
            <div className="absolute left-0 mt-2 p-3 bg-white rounded-xl shadow-lg border border-gray-200 z-30 w-64 animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  Chọn kiểu gạch đầu dòng
                </span>
                {activeBulletMarker && (
                  <button
                    type="button"
                    onClick={() => {
                      editor.chain().focus().unsetSmartBullet().run();
                      setIsBulletOpen(false);
                    }}
                    className="text-xs text-red-600 hover:underline font-medium"
                  >
                    Bỏ gạch
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto">
                {BULLET_TYPES.map((b) => {
                  const isSelected = activeBulletMarker === b.marker;
                  return (
                    <button
                      key={b.marker}
                      type="button"
                      onClick={() => {
                        editor.chain().focus().setSmartBullet(b.marker).run();
                        setIsBulletOpen(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between border transition-all ${
                        isSelected
                          ? 'bg-blue-50 border-blue-500 text-blue-700 font-semibold'
                          : 'bg-gray-50/70 hover:bg-blue-50/50 border-gray-200 text-gray-700'
                      }`}
                    >
                      <span className="font-mono font-bold text-blue-600 w-6">
                        {b.marker}
                      </span>
                      <span className="truncate text-[11px] text-gray-600 flex-1">
                        {b.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-gray-400 mt-2.5 pt-2 border-t border-gray-100 leading-snug">
                Mẹo: Nhấn <strong>Tab</strong> hoặc <strong>Space</strong> ở gạch đầu dòng đầu tiên để chỉnh khoảng trống. Nhấn <strong>Enter</strong> để tự động căn thẳng hàng xuống dòng mới.
              </p>
            </div>
          </>
        )}
      </div>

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

      {/* Thanh điều chỉnh vị trí & kích thước khi đang chọn hình ảnh */}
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
            onClick={() => editor.chain().focus().updateImage({ align: 'center' }).run()}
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
            onClick={() => editor.chain().focus().updateImage({ align: 'right' }).run()}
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

      {/* Các nút điều khiển Tìm kiếm, quyền & Chỉ đọc ở góc phải */}
      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleSearch}
          className={`px-2.5 py-1 text-xs font-medium border rounded-lg shadow-xs transition-all flex items-center gap-1.5 ${
            isSearchOpen
              ? 'bg-blue-600 text-white border-blue-600'
              : 'text-gray-600 bg-white hover:bg-gray-100 hover:text-gray-900 border-gray-200'
          }`}
          title="Tìm kiếm & Thay thế chuẩn hóa dấu tiếng Việt (Ctrl+F)"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tìm & Thay thế</span>
        </button>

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
