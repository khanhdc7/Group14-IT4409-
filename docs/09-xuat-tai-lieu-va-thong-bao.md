# Chức năng 09: Xuất tài liệu (.md, .html, .txt) & Hệ thống thông báo (Toast)

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **Duyệt đệ quy AST/JSON TipTap (`serializeToMarkdown`)** ([chi tiết](./00-kien-thuc-nen-tang.md#32-schema-node-mark-và-attributes)): Chuyển đổi cấu trúc cây JSON của TipTap/ProseMirror sang cú pháp Markdown chuẩn giữ nguyên định dạng.
- **`Blob`, `URL.createObjectURL` & `URL.revokeObjectURL`** ([chi tiết](./00-kien-thuc-nen-tang.md#54-blob-urlcreateobjecturl--clipboard-api)): Đóng gói file và tải xuống hoàn toàn ở phía trình duyệt (Zero-Knowledge, không gửi nội dung lên server).
- **React State Callback & CSS Keyframe Animation (`slideInUp`)** ([chi tiết](./00-kien-thuc-nen-tang.md#61-react-19-hooks--custom-hooks)): Hiển thị thông báo nổi tự ẩn sau 5 giây với 3 mức độ (`info`, `warning`, `error`).

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Bộ chuyển đổi sang Markdown (`serializeToMarkdown`) & hàm xuất file (`exportDocumentFile`) | `client/src/utils/documentExport.js` | L51–L163 |
| Gọi xuất file trong Workspace (`handleExport`) | `client/src/components/Workspace.jsx` | L368–L371 |
| Menu dropdown **Xuất** chọn 3 định dạng trên thanh Header | `client/src/components/WorkspaceHeader.jsx` | L231–L275 |
| Component `Toast` | `client/src/components/RoomModals.jsx` | L18–L30 |
| Quản lý state & hàm `showToast` tự đóng sau 5 giây | `client/src/App.jsx` | L112–L117 |
| CSS 3 kiểu Toast & hiệu ứng trượt `slideInUp` | `client/src/index.css` | L605–L669 |

---

## 3. Chức năng này làm được gì

- **Xuất tài liệu ra 3 định dạng ngay trên máy người dùng**:
  - **Markdown (`.md`)**: Chuyển tiêu đề thành `# Tiêu đề`, bảo toàn in đậm (`**`), in nghiêng (`*`), gạch chân (`<u>`), gạch ngang (`~~`), mã inline (`` ` ``), khối mã (` ``` `), trích dẫn (`>`), tiêu đề H1/H2 và ảnh (`![alt](src)`).
  - **Trang Web (`.html`)**: Xuất file HTML5 đầy đủ thẻ `<head>`, bảng mã UTF-8, tiêu đề và bộ CSS dựng sẵn cho tiêu đề, trích dẫn, code block, rồi nhúng `editor.getHTML()`.
  - **Văn bản thuần (`.txt`)**: Xuất tiêu đề và nội dung thuần `editor.getText()`.
  - Tên file tải về tự động đặt theo tiêu đề hiện tại của văn bản (mặc định `tai-lieu.<ext>` nếu chưa đặt tên).
- **Hệ thống thông báo Toast**:
  - Hiển thị góc dưới bên phải với 3 màu sắc phân biệt (`info`, `warning`, `error`) khi tạo phòng, vào phòng, hủy chia sẻ, bị chủ phòng đóng phòng, thay thế tất cả, khôi phục lịch sử, đầy bộ nhớ trình duyệt hoặc tải ảnh lỗi.
  - Tự động biến mất sau 5 giây hoặc bấm nút `X` để đóng ngay.

---

## 4. Cơ chế hoạt động

1. **Chuyển đổi sang Markdown (`serializeToMarkdown`)**:
   - Đệ quy qua từng node JSON của `editor.getJSON()`:
     - Với `type === 'text'`: lần lượt bọc chuỗi theo các `marks` (`code` → `bold` → `italic` → `strike` → `underline`).
     - Với `doc`, `paragraph`, `heading`, `blockquote`, `codeBlock`, `image`, `hardBreak`, `horizontalRule`: ghép nội dung các node con với ký hiệu Markdown tương ứng.
2. **Tạo và tải file cục bộ (`exportDocumentFile`)**:
   - Tạo `new Blob([content], { type: "${mimeType};charset=utf-8" })`.
   - Sinh URL tạm bằng `URL.createObjectURL(blob)`, tạo thẻ `<a>` ẩn gắn `href` và `download = filename`, kích hoạt `a.click()`, sau đó gỡ thẻ `<a>` và gọi `URL.revokeObjectURL(url)` để giải phóng bộ nhớ.
3. **Quản lý vòng đời Toast (`showToast`)**:
   - Đặt state `toast = { message, type }` và hẹn `setTimeout(..., 5000)`. Khi hết 5 giây, dùng cập nhật hàm `setToast((prev) => (prev?.message === message ? null : prev))` để tránh đóng nhầm một thông báo mới hơn vừa xuất hiện.
