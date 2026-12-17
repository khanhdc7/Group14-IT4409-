# Chức năng 05: Trình soạn thảo Rich Text (TipTap), Gạch đầu dòng thông minh & Xử lý Hình ảnh

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **TipTap 2 & ProseMirror Schema (`Node`, `Mark`, `Extension`)** ([chi tiết](./00-kien-thuc-nen-tang.md#31-prosemirror--tiptap-architecture)): Xây dựng trình soạn thảo có cấu trúc và mở rộng các định dạng tùy chỉnh.
- **ProseMirror Transactions & Keyboard Shortcuts** ([chi tiết](./00-kien-thuc-nen-tang.md#34-keyboard-shortcuts--editor-event-handlers)): Xử lý phím `Enter`, `Tab`, `Shift+Tab`, `Space`, `Backspace`, `Ctrl+U` trực tiếp trên `state.tr`.
- **Biểu thức chính quy (RegExp) & Chuyển đổi số La Mã** ([chi tiết](./00-kien-thuc-nen-tang.md#34-keyboard-shortcuts--editor-event-handlers)): Nhận diện ký hiệu gạch đầu dòng, khoảng thụt lề và tự động tăng thứ tự (`1.→2.`, `a.→b.`, `I.→II.`).
- **HTML5 Canvas API & `FileReader` (Data URL)** ([chi tiết](./00-kien-thuc-nen-tang.md#53-html5-canvas-api--filereader)): Đọc file ảnh, tự động thu nhỏ và nén dung lượng ảnh trước khi chèn vào tài liệu.
- **Drag & Drop + Clipboard Paste (`view.posAtCoords`)** ([chi tiết](./00-kien-thuc-nen-tang.md#34-keyboard-shortcuts--editor-event-handlers)): Chèn ảnh bằng kéo thả vào đúng vị trí con trỏ chuột hoặc dán trực tiếp bằng `Ctrl+V`.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Hằng số màu chữ, 10 cỡ chữ, 5 phông chữ, 11 kiểu gạch đầu dòng | `client/src/constants/editorConstants.js` | L18–L64 |
| Custom Marks (`Underline`, `TextColor`, `FontSize`, `FontFamily`) & Custom Node (`CustomImage`) | `client/src/extensions/formattingExtensions.js` | L1–L230 |
| Extension `SmartBullet` + chuyển đổi số La Mã & tính ký hiệu kế tiếp | `client/src/extensions/smartBullet.js` | L1–L315 |
| Hàm đọc & nén ảnh bằng `<canvas>` (`processImageFile`) | `client/src/utils/documentExport.js` | L6–L49 |
| Khởi tạo `useEditor`, xử lý kéo thả (`handleDrop`), dán ảnh (`handlePaste`) & đếm từ/ký tự | `client/src/components/Workspace.jsx` | L93–L192, L399–L401, L544–L549 |
| Thanh công cụ định dạng & thanh điều chỉnh ảnh khi đang chọn | `client/src/components/EditorToolbar.jsx` | L43–L693 |
| CSS nội dung soạn thảo & trạng thái chọn/kéo ảnh | `client/src/App.css`, `client/src/index.css` | `App.css` L216–L284; `index.css` L282–L316 |

---

## 3. Chức năng này làm được gì

- **Định dạng văn bản cơ bản & Hoàn tác/Làm lại**: Undo (`Ctrl+Z`), Redo (`Ctrl+Y`), In đậm (`Ctrl+B`), In nghiêng (`Ctrl+I`), Gạch chân (`Ctrl+U`), Gạch ngang, Tiêu đề lớn (`H1`), Tiêu đề vừa (`H2`), Trích dẫn (`Blockquote`), Khối mã (`Code Block`).
- **Tùy chỉnh kiểu chữ**:
  - **5 phông chữ**: Arial, Times New Roman, Comic Sans MS, Courier New, Georgia (kèm đặt lại mặc định).
  - **10 cỡ chữ**: từ `12px` đến `48px`.
  - **Màu chữ**: 10 màu dựng sẵn, bộ chọn màu tùy ý (`<input type="color">`) và nút đặt lại màu mặc định.
- **Gạch đầu dòng thông minh (`SmartBullet`)**:
  - Hỗ trợ **11 kiểu**: `-`, `+`, `*`, `•`, `◦`, `▪`, `→`, số thứ tự (`1.`), chữ thường (`a.`), chữ hoa (`A.`), số La Mã (`I.`).
  - Nhấn `Enter` tự động tạo dòng tiếp theo với ký hiệu tăng dần và căn thẳng lề với dòng đầu danh sách; nhấn `Enter` trên dòng gạch đầu dòng rỗng sẽ thoát danh sách.
  - Nhấn `Tab` / `Shift+Tab` để thụt/lùi 4 khoảng trắng; nhấn `Space` / `Backspace` trên dòng gạch đầu dòng trống để tinh chỉnh từng 1 khoảng trắng.
- **Chèn & Chỉnh sửa Hình ảnh (`CustomImage`)**:
  - 4 cách chèn: tải file từ máy tính, dán URL ảnh, kéo thả file vào vị trí bất kỳ trên trang, hoặc dán ảnh trực tiếp từ clipboard (`Ctrl+V`).
  - Tự động nén ảnh lớn (`> 1200px` hoặc `> 500KB`, giữ nguyên ảnh động GIF và vector SVG).
  - Khi bấm chọn ảnh: hiện thanh công cụ phụ cho phép căn lề (**Trái / Giữa / Phải**), đổi kích thước (**25% / 50% / 75% / 100%**), kéo thả di chuyển vị trí trong văn bản và xóa ảnh.
- **Đếm số từ & số ký tự**: Cập nhật theo thời gian thực ở góc dưới bên phải khung soạn thảo.

---

## 4. Cơ chế hoạt động

1. **Định dạng qua Custom Marks**:
   - `Underline`, `TextColor`, `FontSize`, `FontFamily` mở rộng `Mark.create(...)`, lưu thuộc tính CSS tương ứng (`style: "color: ..."`, `"font-size: ..."`, `"font-family: ..."`) thông qua `parseHTML`/`renderHTML` và cung cấp chuỗi lệnh `set*` / `unset*` cho Toolbar.
   - Tắt `history` mặc định của `StarterKit` (vì `@tiptap/extension-collaboration` dùng `Y.UndoManager` riêng an toàn cho cộng tác) và tắt list mặc định để nhường quyền cho `SmartBullet`.
2. **Cơ chế `SmartBullet`**:
   - Dùng 2 biểu thức chính quy `BULLET_FULL_REGEX` (dòng có nội dung) và `BULLET_EMPTY_REGEX` (dòng chỉ có ký hiệu gạch) để phân tách `[khoảng thụt lề, ký hiệu, khoảng cách sau ký hiệu, nội dung]`.
   - Khi nhấn `Enter`, ngược lên các đoạn liền trước để lấy `firstLineIndent` của dòng đầu chuỗi danh sách và `prevMarker` (giúp phân biệt `I.` là số La Mã `I→II` hay chữ cái sau `H.` là `I→J`), rồi gọi `state.tr.split(...)` và chèn tiền tố mới.
3. **Nén ảnh & Chèn tại vị trí chính xác (`processImageFile` + `CustomImage`)**:
   - `CustomImage` khai báo `group: 'block', atom: true, draggable: true, selectable: true`, lưu 4 thuộc tính `src`, `alt`, `width`, `align`.
   - Khi kéo thả file vào editor, `handleDrop` gọi `view.posAtCoords({ left: event.clientX, top: event.clientY })` để chèn node ảnh vào đúng đoạn văn bản nơi thả chuột.
   - Khi tải/dán ảnh từ máy, `processImageFile` vẽ ảnh lên `<canvas>` đã tính tỷ lệ thu nhỏ về tối đa 1200px rồi xuất Data URL (`image/jpeg` chất lượng 0.85 hoặc `image/png`) trước khi chèn.
