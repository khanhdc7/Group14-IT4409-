# 05. Trình soạn thảo Rich Text (TipTap), Gạch đầu dòng thông minh & Xử lý Hình ảnh

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **TipTap 2 & ProseMirror Architecture (`useEditor`, `EditorContent`, `Transaction`)**: Trình soạn thảo văn bản giàu định dạng dựa trên trạng thái bất biến và hệ thống mở rộng theo module.
- **ProseMirror Schema (`Mark`, `Node`, `parseHTML`, `renderHTML`)**: Định nghĩa các thẻ định dạng nội tuyến (gạch chân, màu/cỡ/phông chữ) và node khối nguyên tử (`CustomImage`).
- **Keyboard Shortcuts (`addKeyboardShortcuts`) & RegExp**: Can thiệp phím `Enter`, `Tab`, `Shift-Tab`, `Space`, `Backspace`, `Mod-u` để tự động đánh số và căn lề gạch đầu dòng thông minh.
- **Chuyển đổi số La Mã (`romanToInt` / `intToRoman`)**: Tính ký hiệu kế tiếp cho danh sách số La Mã (`I. → II. → III. → IV.`).
- **HTML5 Canvas API & `FileReader`**: Đọc file ảnh sang Data URL và tự động thu nhỏ/nén ảnh lớn trước khi chèn.
- **Drag & Drop + Clipboard Paste (`view.posAtCoords`)**: Chèn ảnh bằng kéo thả vào đúng vị trí chuột hoặc dán trực tiếp từ clipboard (`Ctrl+V`).

---

## 2. Logic code

1. **Khởi tạo Editor (`Workspace.jsx`)**:
   - Tắt `history` mặc định của `StarterKit` (để `@tiptap/extension-collaboration` quản lý Undo/Redo theo CRDT) và tắt `bulletList`/`orderedList`/`listItem` mặc định để nhường cho `SmartBullet`.
   - Gắn các custom extensions: `Underline`, `TextColor`, `FontSize`, `FontFamily`, `CustomImage`, `SmartBullet`, `SearchHighlight`.
2. **Định dạng chữ qua Custom Marks (`formattingExtensions.js`)**:
   - Mỗi Mark đọc và xuất thuộc tính CSS tương ứng qua `parseHTML`/`renderHTML` và cung cấp command (`setTextColor`, `setFontSize`, `setFontFamily`, `toggleUnderline`) cho `EditorToolbar`.
3. **Gạch đầu dòng thông minh (`smartBullet.js`)**:
   - Dùng `BULLET_FULL_REGEX` và `BULLET_EMPTY_REGEX` tách dòng hiện tại thành `[leadingIndent, marker, afterSpace, content]`.
   - Khi nhấn `Enter`: nếu dòng gạch trống → xóa gạch để thoát danh sách; nếu có nội dung → tìm `firstLineIndent` của dòng đầu danh sách và `prevMarker` của dòng ngay trên (để phân biệt `I.` là La Mã hay chữ cái sau `H.`), tính ký hiệu kế tiếp bằng `getNextBulletMarker`, tách đoạn và chèn tiền tố mới.
   - `Tab` / `Shift-Tab` thêm/bớt 4 khoảng trắng đầu dòng; `Space` / `Backspace` trên dòng gạch trống đẩy/lùi từng 1 khoảng trắng.
4. **Chèn, nén & chỉnh sửa hình ảnh (`processImageFile` + `CustomImage`)**:
   - Khi tải/kéo thả/dán ảnh: `processImageFile` giữ nguyên GIF/SVG; với ảnh thường lớn hơn `1200px` hoặc `500KB`, vẽ lại lên `<canvas>` đã giảm kích thước và nén JPEG `0.85` (PNG giữ PNG).
   - `CustomImage` lưu `src`, `alt`, `width`, `align` và bật `draggable: true`. Khi chọn ảnh, `EditorToolbar` hiện thanh điều chỉnh căn lề (Trái/Giữa/Phải), kích thước (`25%`–`100%`) và xóa ảnh.
5. **Đếm từ & ký tự**: Tính trực tiếp từ `editor.getText()` ở cuối khung soạn thảo.

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Danh sách màu chữ, cỡ chữ, phông chữ, 11 kiểu gạch đầu dòng | `client/src/constants/editorConstants.js` | L18–L64 |
| Custom Marks (`Underline`, `TextColor`, `FontSize`, `FontFamily`) & Node `CustomImage` | `client/src/extensions/formattingExtensions.js` | L1–L230 |
| Extension `SmartBullet`, regex nhận diện & logic tăng ký hiệu/số La Mã | `client/src/extensions/smartBullet.js` | L1–L315 |
| Đọc & nén ảnh bằng `<canvas>` (`processImageFile`) | `client/src/utils/documentExport.js` | L6–L49 |
| Cấu hình `useEditor`, `handleDrop`, `handlePaste` & đếm từ/ký tự | `client/src/components/Workspace.jsx` | L114–L213, L422–L424, L566–L571 |
| Thanh công cụ định dạng & thanh điều khiển ảnh (`EditorToolbar`) | `client/src/components/EditorToolbar.jsx` | L43–L693 |
| CSS nội dung `.tiptap` & hình ảnh | `client/src/App.css`, `client/src/index.css` | `App.css` L216–L284; `index.css` L282–L316 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Thêm phông chữ, cỡ chữ, màu chữ dựng sẵn hoặc kiểu gạch đầu dòng mới**:
  - Sửa trực tiếp các mảng `FONT_FAMILIES`, `FONT_SIZES`, `TEXT_COLORS`, `BULLET_TYPES` tại `client/src/constants/editorConstants.js` (L18–L64).
  - Nếu thêm ký hiệu gạch đầu dòng mới (VD: `✓`, `★`), nhớ bổ sung ký hiệu đó vào `BULLET_MARKER_PATTERN` (L48) và mảng ký hiệu cố định trong `getNextBulletMarker` (L54) tại `client/src/extensions/smartBullet.js`.
- **Đổi số khoảng trắng khi nhấn `Tab` / `Shift+Tab` (hiện là 4 khoảng trắng)**:
  - Sửa `'    '` và regex `/^( {1,4}|\t)/` tại `client/src/extensions/smartBullet.js` (L249, L254, L266).
- **Đổi ngưỡng nén ảnh (hiện tối đa `1200px`, `500KB`, chất lượng JPEG `0.85`)**:
  - Sửa `MAX_DIM = 1200`, `500 * 1024`, và `0.85` trong `processImageFile` tại `client/src/utils/documentExport.js` (L21–L42).
- **Đổi kích thước/căn lề mặc định khi chèn ảnh hoặc thêm mức kích thước (VD: `33%`, `66%`)**:
  - Đổi mặc định `width: '50%'`, `align: 'center'` tại `client/src/extensions/formattingExtensions.js` (L169–L174), `EditorToolbar.jsx` (L159), `Workspace.jsx` (L155, L189).
  - Sửa mảng `['25%', '50%', '75%', '100%']` tại `client/src/components/EditorToolbar.jsx` (L606).
- **Thêm nút định dạng mới (VD: Heading 3, Highlight nền chữ, Căn lề đoạn văn, Checkbox)**:
  - Tạo hoặc cài extension TipTap tương ứng → thêm vào mảng `extensions` tại `client/src/components/Workspace.jsx` (L115–L138) → thêm nút điều khiển vào `client/src/components/EditorToolbar.jsx` → cập nhật thêm trong `serializeToMarkdown` (`documentExport.js`) và `extractBlocksFromJson` (`snapshotUtils.js`) nếu muốn xuất file và lịch sử hỗ trợ định dạng mới đó.
