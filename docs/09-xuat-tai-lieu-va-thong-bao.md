# 09. Xuất tài liệu (.md, .html, .txt) & Hệ thống thông báo (Toast)

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **Duyệt đệ quy cây JSON TipTap (`serializeToMarkdown`)**: Chuyển cấu trúc node/mark của tài liệu sang cú pháp Markdown chuẩn giữ nguyên định dạng.
- **`Blob`, `URL.createObjectURL` & `URL.revokeObjectURL`**: Tạo file và tải xuống trực tiếp từ bộ nhớ trình duyệt (bảo toàn Zero-Knowledge, không cần gửi dữ liệu qua máy chủ).
- **React State Callback & CSS Keyframe Animation (`slideInUp`)**: Hiển thị thông báo nổi có 3 mức độ (`info`, `warning`, `error`) tự biến mất sau thời gian cấu hình.

---

## 2. Logic code

1. **Chuyển JSON sang Markdown (`serializeToMarkdown`)**:
   - Đệ quy qua từng node trong `editor.getJSON()`:
     - Node `text`: bọc chuỗi lần lượt theo `marks` (`code` → `bold` → `italic` → `strike` → `underline`).
     - Các node khối (`doc`, `paragraph`, `heading`, `blockquote`, `codeBlock`, `bulletList`, `orderedList`, `image`, `hardBreak`, `horizontalRule`): ghép nội dung con theo đúng cú pháp Markdown.
2. **Đóng gói & tải xuống (`exportDocumentFile`)**:
   - Chọn nhánh theo `format`:
     - `'html'`: Tạo tài liệu HTML5 hoàn chỉnh kèm UTF-8, tiêu đề, bộ CSS dựng sẵn và `editor.getHTML()`.
     - `'md'`: Ghép `# <tiêu đề>\n\n` + `serializeToMarkdown(editor.getJSON())`.
     - `'txt'`: Ghép `<tiêu đề>\n\n` + `editor.getText()`.
   - Tạo `Blob`, sinh URL tạm bằng `URL.createObjectURL(blob)`, gắn vào thẻ `<a download>` và giả lập `click()`, sau đó thu hồi RAM bằng `URL.revokeObjectURL(url)`.
3. **Hiển thị Toast (`showToast` trong `App.jsx` + `Toast` trong `RoomModals.jsx`)**:
   - Đặt `toast = { message, type }` và hẹn `setTimeout(..., 5000)`. Khi hết hạn, dùng `setToast((prev) => (prev?.message === message ? null : prev))` để không đóng nhầm thông báo mới hơn.

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| `serializeToMarkdown` & `exportDocumentFile` | `client/src/utils/documentExport.js` | L51–L163 |
| Gọi xuất file (`handleExport`) | `client/src/components/Workspace.jsx` | L390–L393 |
| Dropdown menu **Xuất** chọn 3 định dạng | `client/src/components/WorkspaceHeader.jsx` | L231–L275 |
| Component `Toast` | `client/src/components/RoomModals.jsx` | L18–L30 |
| State & hàm `showToast` tự ẩn sau 5 giây | `client/src/App.jsx` | L112–L117 |
| CSS 3 kiểu Toast & animation `slideInUp` | `client/src/index.css` | L605–L669 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Thêm định dạng xuất mới (VD: `.json`, `.doc`/`.docx`, hoặc in/xuất PDF qua `window.print()`)**:
  - Thêm nhánh `else if (format === '...')` trong `exportDocumentFile` tại `client/src/utils/documentExport.js` (L123–L153).
  - Thêm nút chọn tương ứng vào menu dropdown **Xuất** tại `client/src/components/WorkspaceHeader.jsx` (L247–L271).
- **Chỉnh giao diện/CSS của file `.html` xuất ra**:
  - Sửa thẻ `<style>` trong template HTML tại `client/src/utils/documentExport.js` (L130–L137).
- **Bổ sung xuất thêm định dạng mới vào Markdown (VD: màu chữ hoặc bảng)**:
  - Thêm nhánh xử lý trong `serializeToMarkdown` tại `client/src/utils/documentExport.js` (L51–L112) (nhớ cập nhật test TC10 tại `server/test.mjs` nếu thay đổi cú pháp).
- **Đổi tên file mặc định khi chưa đặt tiêu đề (hiện là `tai-lieu.<ext>`)**:
  - Sửa `const currentTitle = title.trim() || 'tai-lieu';` tại `client/src/utils/documentExport.js` (L118).
- **Đổi thời gian tự tắt của Toast (hiện là `5000ms`) hoặc thêm loại Toast mới (VD: `success`)**:
  - Sửa `5000` (hoặc thêm tham số `duration`) trong `showToast` tại `client/src/App.jsx` (L112–L117).
  - Thêm class CSS `.toast-success` tại `client/src/index.css` (L627–L642) và đổi vị trí hiển thị tại `.toast-container` (L609–L625).
