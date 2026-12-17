# 06. Tìm kiếm & Thay thế chuẩn hóa dấu thanh tiếng Việt

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **Unicode Normalization (NFC / NFD) & Chuẩn hóa vị trí dấu thanh tiếng Việt**: Chuẩn hóa các từ khác kiểu bỏ dấu (`Hóa` ↔ `Hoá`, `Thủy` ↔ `Thuỷ`) và khác mã tổ hợp/dựng sẵn về cùng dạng so khớp, nhưng vẫn phân biệt thanh điệu và nguyên âm gốc.
- **ProseMirror Plugin, `PluginKey` & `DecorationSet`**: Tô sáng mọi vị trí khớp bằng lớp trang trí ảo (`Decoration.inline`) mà không sửa nội dung thật hay gửi gói Yjs lên mạng.
- **ProseMirror Transaction Mapping (`tr.mapping.map`) & `tr.replaceWith`**: Tự cập nhật tọa độ highlight khi gõ và thay thế văn bản trong khi giữ nguyên các định dạng (Marks).
- **Duyệt cây tài liệu ProseMirror (`pmDoc.descendants`)**: Ánh xạ chính xác chỉ số ký tự trong từng đoạn sang tọa độ ProseMirror `[from, to]`.

---

## 2. Logic code

1. **Chuẩn hóa truy vấn (`normalizeVietnameseQuery`)**:
   - Đưa chuỗi về `NFC`, chuyển chữ thường nếu không bật `caseSensitive`, sau đó chạy `canonicalizeVietnameseVowelClusters` (dùng bảng `VN_VOWEL_TABLE` 24 nguyên âm × 6 thanh điệu) để dồn dấu thanh trên cụm ≥ 2 nguyên âm liền nhau về nguyên âm đầu cụm.
2. **Tìm kiếm và ánh xạ vị trí (`findVietnameseMatches`)**:
   - Duyệt từng textblock bằng `pmDoc.descendants`.
   - **Bước 1**: Gom từng ký tự gốc + các dấu tổ hợp NFD (`[\u0300-\u036f]`) về ký tự dựng sẵn `NFC` và lưu khoảng tọa độ ProseMirror `{ from, to }` vào `charSpans`.
   - **Bước 2**: Chạy `canonicalizeVietnameseVowelClusters` trên mảng ký tự (giữ ánh xạ 1-1 với `charSpans`).
   - **Bước 3**: Quét `indexOf(normQuery)` để trả về danh sách `{ from, to }`.
3. **Highlight không xâm lấn (`SearchHighlight` Plugin)**:
   - `SearchReplaceBar` đẩy `{ matches, activeIndex }` qua `tr.setMeta(searchHighlightPluginKey, ...)`.
   - Plugin tạo `Decoration.inline` gắn class `search-match-active` (đang chọn) hoặc `search-match` (các vị trí còn lại). Khi văn bản thay đổi (`editor.on('transaction')`), danh sách kết quả tự tính lại theo thời gian thực.
4. **Thay thế bảo toàn định dạng (`handleReplaceCurrent` / `handleReplaceAll`)**:
   - Lấy `marks` tại vị trí khớp và dùng `tr.replaceWith(from, to, state.schema.text(replaceText, marks))`.
   - Với **Thay thế tất cả**, duyệt **ngược từ cuối mảng lên đầu** trong cùng 1 transaction để không làm lệch tọa độ các kết quả phía trước.

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Bảng nguyên âm tiếng Việt, chuẩn hóa dấu, `findVietnameseMatches` & Plugin `SearchHighlight` | `client/src/extensions/searchHighlight.js` | L1–L212 |
| Giao diện & logic Tìm kiếm, Điều hướng, Thay thế (`SearchReplaceBar`) | `client/src/components/SearchReplaceBar.jsx` | L1–L275 |
| Phím tắt `Ctrl+F` / `Cmd+F` & gắn `SearchReplaceBar` | `client/src/components/Workspace.jsx` | L262–L274, L553–L559 |
| Nút bật/tắt **Tìm & Thay thế** trên thanh công cụ | `client/src/components/EditorToolbar.jsx` | L73–L85, L102–L114, L639–L652 |
| CSS màu highlight kết quả khớp & kết quả đang chọn | `client/src/App.css`, `client/src/index.css` | `App.css` L295–L309; `index.css` L327–L341 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Đổi màu highlight kết quả tìm kiếm (vàng) & kết quả đang chọn (cam)**:
  - Sửa `.search-match` và `.search-match-active` tại cả 2 file `client/src/App.css` (L298–L309) và `client/src/index.css` (L330–L341).
- **Thêm tùy chọn tìm kiếm không phân biệt dấu tiếng Việt (VD: gõ `"hoa"` khớp `"hóa"`, `"hòa"`, `"họa"`) hoặc tìm bằng Regex / khớp cả từ (Whole Word)**:
  - Thêm state (VD: `ignoreDiacritics` / `wholeWord`) trong `client/src/components/SearchReplaceBar.jsx` (L12–L20) kèm nút toggle cạnh nút `Aa` (L200–L211).
  - Truyền tham số mới vào `findVietnameseMatches` và xử lý trong `normalizeVietnameseQuery` / `findVietnameseMatches` tại `client/src/extensions/searchHighlight.js` (L75–L154).
- **Đổi phím tắt mở tìm kiếm (VD: thêm `Ctrl+H` để mở thẳng và focus ô Thay thế)**:
  - Sửa `handleKeyDown` tại `client/src/components/Workspace.jsx` (L264–L270).
- **Đổi hành vi cuộn tới kết quả (VD: cuộn tức thì thay vì cuộn mượt)**:
  - Sửa `{ behavior: 'smooth', block: 'center' }` trong `navigateToMatch` tại `client/src/components/SearchReplaceBar.jsx` (L104–L106).
- **Thêm debounce khi gõ từ khóa tìm kiếm (nếu tài liệu rất dài hàng chục nghìn từ)**:
  - Đổi `setTimeout(..., 0)` thành `setTimeout(..., 150)` trong `useEffect` gọi `recomputeMatches(0)` tại `client/src/components/SearchReplaceBar.jsx` (L70–L74).
