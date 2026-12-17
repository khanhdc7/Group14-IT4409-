# Chức năng 06: Tìm kiếm & Thay thế chuẩn hóa dấu thanh tiếng Việt

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **Unicode Normalization (NFC / NFD) & Chuẩn hóa vị trí dấu thanh tiếng Việt** ([chi tiết](./00-kien-thuc-nen-tang.md#41-unicode-normalization-nfc--nfd--chuẩn-hóa-dấu-thanh-tiếng-việt)): Đảm bảo so khớp chính xác các từ gõ khác kiểu bỏ dấu (`Hóa` ↔ `Hoá`, `Thủy` ↔ `Thuỷ`) hoặc khác bảng mã NFD/NFC mà vẫn phân biệt thanh điệu và nguyên âm gốc.
- **ProseMirror Plugin, `PluginKey` & `DecorationSet`** ([chi tiết](./00-kien-thuc-nen-tang.md#33-prosemirror-plugin-pluginkey--decorationset)): Tô sáng toàn bộ vị trí khớp bằng lớp trang trí ảo (`Decoration.inline`) mà không làm thay đổi nội dung thật hay phát sinh gói Yjs.
- **ProseMirror Transaction Mapping (`tr.mapping.map`) & `tr.replaceWith`** ([chi tiết](./00-kien-thuc-nen-tang.md#33-prosemirror-plugin-pluginkey--decorationset)): Giữ nguyên vị trí highlight khi tài liệu thay đổi và thay thế văn bản trong khi bảo toàn các định dạng chữ (Marks) sẵn có.
- **Duyệt cây tài liệu ProseMirror (`pmDoc.descendants`)** ([chi tiết](./00-kien-thuc-nen-tang.md#31-prosemirror--tiptap-architecture)): Duyệt từng khối văn bản (`isTextblock`) để ánh xạ chính xác chỉ số ký tự sang tọa độ ProseMirror `[from, to]`.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Bảng nguyên âm tiếng Việt, chuẩn hóa dấu, tìm kiếm ánh xạ vị trí & Plugin `SearchHighlight` | `client/src/extensions/searchHighlight.js` | L1–L212 |
| Giao diện thanh Tìm kiếm & Thay thế (`SearchReplaceBar`) | `client/src/components/SearchReplaceBar.jsx` | L1–L275 |
| Phím tắt `Ctrl+F` / `Cmd+F` (tự nhường trình duyệt khi đang mở Lịch sử) & gắn component | `client/src/components/Workspace.jsx` | L241–L253, L532–L538 |
| Nút mở **Tìm & Thay thế** / **Tìm kiếm** trên thanh công cụ (kể cả chế độ chỉ đọc) | `client/src/components/EditorToolbar.jsx` | L73–L85, L102–L114, L639–L652 |
| CSS tô màu vàng cho kết quả khớp (`.search-match`) và màu cam cho kết quả đang chọn (`.search-match-active`) | `client/src/App.css`, `client/src/index.css` | `App.css` L295–L309; `index.css` L327–L341 |

---

## 3. Chức năng này làm được gì

- **Mở nhanh bằng `Ctrl+F` / `Cmd+F`** hoặc bấm nút trên thanh công cụ; đóng nhanh bằng `Esc`.
- **Khớp thông minh tiếng Việt**: Tìm `"Hóa"` khớp cả `"Hoá"`, tìm `"Thủy"` khớp cả `"Thuỷ"`, hỗ trợ cả văn bản dán vào ở dạng Unicode tổ hợp (NFD) và dựng sẵn (NFC), nhưng vẫn phân biệt đúng thanh điệu (`Hóa ≠ Hòa`) và nguyên âm (`a ≠ ă ≠ â`).
- **Tùy chọn phân biệt HOA / thường (`Aa`)**.
- **Điều hướng kết quả**: Hiển thị chỉ số `vị trí hiện tại / tổng số khớp` (VD: `2/5`), nhảy tới kết quả trước/sau (`Shift+Enter` / `Enter` hoặc nút mũi tên) kèm cuộn mượt tới giữa màn hình.
- **Cập nhật highlight theo thời gian thực**: Khi bản thân hoặc người cộng tác khác sửa văn bản, số kết quả và vùng highlight tự tính toán lại tức thì.
- **Thay thế từng vị trí hoặc Thay thế tất cả**: Tự động giữ nguyên định dạng (in đậm, màu chữ, cỡ chữ...) của đoạn chữ bị thay; tự ẩn cụm thay thế khi đang ở chế độ chỉ đọc.

---

## 4. Cơ chế hoạt động

1. **Chuẩn hóa chuỗi truy vấn (`normalizeVietnameseQuery`)**:
   - Đưa chuỗi về chuẩn `NFC`, chuyển chữ thường nếu không bật `caseSensitive`, rồi gọi `canonicalizeVietnameseVowelClusters` để dồn dấu thanh của mọi cụm ≥ 2 nguyên âm liền nhau về nguyên âm đầu cụm.
2. **Tìm vị trí khớp kèm ánh xạ tọa độ (`findVietnameseMatches`)**:
   - Duyệt từng textblock bằng `pmDoc.descendants`.
   - **Bước 1**: Gom từng ký tự gốc cùng các dấu tổ hợp NFD theo sau (`[\u0300-\u036f]`) về 1 ký tự `NFC`, đồng thời lưu span tọa độ gốc `{ from, to }` tương ứng vào `charSpans`.
   - **Bước 2**: Chạy `canonicalizeVietnameseVowelClusters` trên mảng ký tự NFC (bảo toàn ánh xạ 1-1 với `charSpans`).
   - **Bước 3**: Quét `indexOf(normQuery)` để thu danh sách `{ from: charSpans[start].from, to: charSpans[end].to }`.
3. **Hiển thị highlight bằng `SearchHighlight` Plugin**:
   - `SearchReplaceBar` gửi danh sách `matches` và `activeIndex` qua `tr.setMeta(searchHighlightPluginKey, ...)`.
   - Hàm `decorations(state)` tạo `Decoration.inline` với class `search-match-active` (vị trí đang chọn) hoặc `search-match` (các vị trí còn lại).
4. **Thay thế bảo toàn định dạng & không lệch chỉ số**:
   - Lấy `marks` từ node tại vị trí khớp rồi dùng `tr.replaceWith(from, to, state.schema.text(replaceText, marks))`.
   - Với **Thay thế tất cả (`handleReplaceAll`)**, duyệt vòng lặp **ngược từ cuối mảng về đầu** (`i = matches.length - 1` xuống `0`) trên cùng một transaction để việc thay đổi độ dài chuỗi phía sau không làm lệch tọa độ `from/to` của các kết quả phía trước.
