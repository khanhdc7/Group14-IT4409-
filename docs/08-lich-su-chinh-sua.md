# 08. Lịch sử chỉnh sửa (Gom nhóm 5 phút, Lưu thời gian & Tô màu theo người dùng)

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **Gom nhóm theo cửa sổ thời gian trượt (Time-Gap Clustering ≤ 5 phút)**: Gom các lần chỉnh sửa liên tiếp cách nhau tối đa `5 phút` (`300.000ms`) vào cùng 1 bản ghi, tách bản ghi mới khi khoảng nghỉ vượt quá 5 phút.
- **Thuật toán Myers O(ND) Diff**: Tìm chuỗi thêm/xóa ngắn nhất giữa hai phiên bản tài liệu nhanh với `Int32Array` và cắt tiền tố/hậu tố chung.
- **Tokenization tiếng Việt (Unicode NFC & Unicode Property Escapes)**: Tách chính xác từng từ có dấu tiếng Việt, khoảng trắng, dấu câu và ranh giới khối văn bản.
- **Sequential Attribution Replay**: Tái hiện tuần tự từng lượt chỉnh sửa trong bản ghi để gắn đúng tác giả và màu sắc cho từng đoạn thêm/xóa kể cả khi nhiều người cùng sửa trong 1 phiên 5 phút.
- **Hash FNV-1a (Chống trùng lặp ảnh)**: Tách dữ liệu ảnh base64 sang `Y.Map('edit-history-assets')` theo mã băm để snapshot nhẹ.
- **Yjs `Y.Array('edit-history')` + E2EE + `localStorage` định danh cố định**: Lịch sử được mã hóa E2EE cùng tài liệu, đồng bộ giữa mọi thành viên và giữ cố định ID + màu của từng trình duyệt.
- **Debounce (1.2s) & Flush chủ động**: Ghi lịch sử sau khi ngừng gõ và flush ngay khi mở Lịch sử, chuyển tài liệu, chia sẻ hoặc đóng trang.

---

## 2. Logic code

1. **Theo dõi & ghi nhận chỉnh sửa (`useEditHistory.js` + `historyRecords.js`)**:
   - Lắng nghe `doc.on('update', (_u, origin))`, bỏ qua các nguồn `remote`, `chat-message`, `edit-history`, `doc-config` và cờ `isRestoringHistoryRef`.
   - Debounce `1200ms` rồi gọi `flushPendingHistoryRecord()` → gọi `recordHistoryEntry(...)`.
   - `recordHistoryEntry` chạy `dehydrateEditorJson` để chuyển ảnh `data:` sang `edit-history-assets`, kiểm tra chữ ký `computeContentSignature(title, snapshot)` tránh ghi trùng.
   - Nếu phần tử cuối của `yHistory` là **cùng `authorId`** và `now - lastEntry.timestamp <= 5 phút` → gộp tại chỗ (giữ `startedAt`, cập nhật `timestamp = now`). Nếu khác tác giả hoặc `> 5 phút` → `yHistory.push([newEntry])` (an toàn CRDT, không ghi đè lẫn nhau). Giữ tối đa `MAX_HISTORY_ENTRIES = 200`.
2. **Gom bản ghi theo khoảng 5 phút (`groupEntriesIntoRecords`)**:
   - Sắp xếp các entry tăng dần theo `startedAt`.
   - Nếu `entry.startedAt - lastRec.savedAt <= 300000` (và không phải mốc baseline/restore) → gom vào cùng `lastRec`, cập nhật `savedAt = Math.max(savedAt, entry.timestamp)`. Ngược lại → tạo bản ghi mới.
   - Tổng hợp `contributors` (mỗi người kèm màu riêng), `baseEntry` và `finalEntry`.
3. **Tính Diff & tô màu theo từng người dùng (`computeRecordDiffView`)**:
   - **Chế độ `record` (Thay đổi bản ghi)**: Bắt đầu từ `baseEntry`, áp từng entry trong bản ghi qua `myersDiff`. Từ thêm mang màu người thêm; từ xóa giữ lại tại chỗ với `isDeleted: true` và màu người xóa (ẩn lỗi gõ do chính người đó thêm rồi tự xóa trong cùng bản ghi).
   - **Chế độ `cumulative` (Màu toàn văn bản)**: Replay từ bản ghi đầu tới bản ghi đang chọn (bỏ qua token đã xóa) để toàn bộ văn bản hiện màu của người đã viết từng đoạn.
   - Gộp các token liền kề cùng tác giả & định dạng (`mergeAdjacentInlineSpans`), dựng lại khối HTML để `EditHistoryView` hiển thị kèm chú giải màu, lọc theo 1 người và khôi phục phiên bản (`restoreHistoryRecord`).

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Tách/nạp ảnh chống trùng lặp (`dehydrateEditorJson` / `hydrateEditorJson`), `extractBlocksFromJson`, chữ ký | `client/src/utils/editHistory/snapshotUtils.js` | L1–L167 |
| Hằng số 5 phút, `recordHistoryEntry`, `groupEntriesIntoRecords` | `client/src/utils/editHistory/historyRecords.js` | L1–L207 |
| Tách từ tiếng Việt, `myersDiff`, `computeRecordDiffView` | `client/src/utils/editHistory/diffEngine.js` | L1–L487 |
| Định dạng ngày/giờ/khoảng thời gian lưu bản ghi | `client/src/utils/editHistory/timeFormat.js` | L1–L60 |
| Hook theo dõi, debounce/flush & khôi phục bản ghi (`useEditHistory`) | `client/src/hooks/useEditHistory.js` | L1–L236 |
| Giao diện xem trước tài liệu tô màu, thanh chú giải & lọc tác giả (`EditHistoryView`) | `client/src/components/editHistory/EditHistoryView.jsx` | L1–L527 |
| Cột danh sách bản ghi bên phải & mở rộng chi tiết lượt sửa (`HistorySidebar`) | `client/src/components/editHistory/HistorySidebar.jsx` | L1–L203 |
| Nút **Lịch sử** trên Header & ẩn/hiện `EditHistoryView` không hủy TipTap | `client/src/components/WorkspaceHeader.jsx`, `client/src/components/Workspace.jsx` | `WorkspaceHeader.jsx` L204–L229; `Workspace.jsx` L486–L505 |
| CSS highlight đoạn thêm & đoạn xóa | `client/src/App.css` | L311–L327 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Đổi khoảng thời gian gom nhóm bản ghi (hiện là 5 phút = `5 * 60 * 1000`)**:
  - Sửa hằng số `HISTORY_GROUP_WINDOW_MS` tại `client/src/utils/editHistory/historyRecords.js` (L12).
  - Cập nhật lại dòng chữ mô tả `"≤ 5 phút"` trong `client/src/components/editHistory/HistorySidebar.jsx` (L52, L161), `EditHistoryView.jsx` (L345, L446), `WorkspaceHeader.jsx` (L214).
- **Đổi số lượng lượt lịch sử tối đa lưu trong tài liệu (hiện là `200`)**:
  - Sửa `MAX_HISTORY_ENTRIES` tại `client/src/utils/editHistory/historyRecords.js` (L13).
- **Đổi thời gian chờ sau khi ngừng gõ mới ghi lịch sử (hiện là `1200ms`)**:
  - Sửa `1200` trong `setTimeout` tại `client/src/hooks/useEditHistory.js` (L145).
- **Đổi chế độ xem mặc định khi mở Lịch sử (từ `'record'` sang `'cumulative'`) hoặc mặc định ẩn phần đã xóa**:
  - Sửa `useState('record')` và `useState(true)` tại `client/src/components/editHistory/EditHistoryView.jsx` (L75–L76).
- **Đổi độ đậm màu nền highlight / kiểu gạch chân / kiểu gạch xóa**:
  - Sửa `hexToRgba(color, 0.2)` / `0.13` và `boxShadow` tại `client/src/components/editHistory/EditHistoryView.jsx` (L210–L240) và class `.history-diff-added` / `.history-diff-deleted` tại `client/src/App.css` (L314–L327).
- **Đổi giới hạn hiệu năng Myers Diff (hiện `maxD = 1800`)**:
  - Sửa `1800` tại `client/src/utils/editHistory/diffEngine.js` (L89).
- **Thêm thông tin mới vào mỗi bản ghi lịch sử (VD: ghi chú phiên bản / tên phiên bản đặt thủ công, thống kê số ký tự)**:
  - Thêm thuộc tính vào `newEntry` / `updatedEntry` trong `recordHistoryEntry` (`client/src/utils/editHistory/historyRecords.js` L66–L104) và hiển thị trong `HistorySidebar.jsx` (L68–L185).
- **Cho phép xóa thủ công lịch sử chỉnh sửa hoặc xuất lịch sử**:
  - Thêm nút thao tác gọi `doc.transact(() => doc.getArray('edit-history').delete(0, len), 'edit-history')` trong `HistorySidebar.jsx` hoặc `EditHistoryView.jsx`.
