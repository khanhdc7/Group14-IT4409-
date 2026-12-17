# Chức năng 08: Lịch sử chỉnh sửa (Gom nhóm 5 phút, Lưu thời gian bản ghi & Tô màu theo người dùng)

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **Thuật toán gom nhóm theo cửa sổ thời gian trượt (Time-Gap Clustering ≤ 5 phút)** ([chi tiết](./00-kien-thuc-nen-tang.md#46-thuật-toán-gom-nhóm-theo-cửa-sổ-thời-gian-trượt-time-gap-clustering)): Gom mọi lần chỉnh sửa liên tiếp cách nhau tối đa 5 phút (`300.000ms`) vào cùng 1 bản ghi.
- **Thuật toán Myers O(ND) Diff** ([chi tiết](./00-kien-thuc-nen-tang.md#43-thuật-toán-myers-ond-diff)): Tìm tập thay đổi ngắn nhất giữa hai phiên bản tài liệu nhanh và tiết kiệm bộ nhớ.
- **Tokenization tiếng Việt (Unicode NFC & Unicode Property Escapes)** ([chi tiết](./00-kien-thuc-nen-tang.md#42-tokenization-hỗ-trợ-tiếng-việt-bằng-unicode-property-escapes)): Tách từ, khoảng trắng, dấu câu và khối văn bản không làm vỡ chữ có dấu tiếng Việt.
- **Sequential Attribution Replay (Tái hiện tác giả từng token)** ([chi tiết](./00-kien-thuc-nen-tang.md#44-sequential-attribution-replay-tái-hiện-tác-giả-từng-token)): Theo dõi chính xác từng từ/ảnh được thêm hoặc xóa bởi ai để tô đúng màu của người đó kể cả khi nhiều người cùng sửa trong 1 bản ghi 5 phút.
- **Hash FNV-1a (Chống trùng lặp ảnh base64)** ([chi tiết](./00-kien-thuc-nen-tang.md#45-hash-fnv-1a-fingerprinting-chống-trùng-lặp-ảnh)): Tách ảnh lớn sang `Y.Map('edit-history-assets')` để không nhân bản ảnh trong mỗi bản ghi lịch sử.
- **Yjs `Y.Array('edit-history')` + E2EE + `sessionStorage`** ([chi tiết](./00-kien-thuc-nen-tang.md#21-crdt-conflict-free-replicated-data-type--yjs)): Lưu trữ lịch sử được mã hóa E2EE cùng tài liệu, đồng bộ giữa mọi thành viên và giữ màu riêng biệt cho từng người dùng.
- **Debounce (1.2s) & Flush trước khi chuyển ngữ cảnh / `beforeunload`** ([chi tiết](./00-kien-thuc-nen-tang.md#56-sự-kiện-vòng-đời-beforeunload--debounce)): Ghi bản sửa mượt mà sau khi ngừng gõ mà không bỏ sót chỉnh sửa vừa thực hiện.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Chống trùng lặp ảnh (`dehydrateEditorJson` / `hydrateEditorJson`), chuyển JSON sang khối & chữ ký nội dung | `client/src/utils/editHistory/snapshotUtils.js` | L1–L167 |
| Ghi bản ghi CRDT-safe (`recordHistoryEntry`) & gom nhóm 5 phút (`groupEntriesIntoRecords`) | `client/src/utils/editHistory/historyRecords.js` | L1–L207 |
| Tách từ tiếng Việt, Myers Diff & tính toán vùng tô màu theo người dùng (`computeRecordDiffView`) | `client/src/utils/editHistory/diffEngine.js` | L1–L487 |
| Định dạng thời gian lưu bản ghi (`Hôm nay`, `HH:mm:ss · DD/MM/YYYY`, khoảng thời gian) | `client/src/utils/editHistory/timeFormat.js` | L1–L60 |
| Hook theo dõi chỉnh sửa, debounce/flush & khôi phục bản ghi (`useEditHistory`) | `client/src/hooks/useEditHistory.js` | L1–L236 |
| Giao diện xem trước tài liệu tô màu, chú giải tác giả, lọc màu & khôi phục (`EditHistoryView`) | `client/src/components/editHistory/EditHistoryView.jsx` | L1–L527 |
| Cột danh sách bản ghi lịch sử bên phải & mở rộng chi tiết các lượt sửa (`HistorySidebar`) | `client/src/components/editHistory/HistorySidebar.jsx` | L1–L203 |
| Nút **Lịch sử** trên Header (kèm số lượng bản ghi) & tích hợp ẩn/hiện không hủy TipTap | `client/src/components/WorkspaceHeader.jsx`, `client/src/components/Workspace.jsx` | `WorkspaceHeader.jsx` L204–L229; `Workspace.jsx` L465–L483 |
| CSS tô màu đoạn thêm (`.history-diff-added`) & đoạn xóa (`.history-diff-deleted`) | `client/src/App.css` | L311–L327 |

---

## 3. Chức năng này làm được gì

- **Hoạt động ở cả Bản nháp cục bộ (`LOCAL`) lẫn Phòng chia sẻ (`SHARED`)**: Mở bằng nút **Lịch sử** trên thanh Header, đóng nhanh bằng phím `Esc` hoặc nút **Quay lại soạn thảo** mà không mất vị trí con trỏ trong trình soạn thảo.
- **Gom nhóm đúng quy tắc ≤ 5 phút**:
  - Các lần chỉnh sửa liên tiếp cách nhau **tối đa 5 phút** (của 1 người hay nhiều người cùng sửa) được gom vào **1 bản ghi duy nhất**.
  - Lần chỉnh sửa cách lần trước **quá 5 phút** tự động tách thành **bản ghi mới**.
- **Hiển thị rõ thời gian lưu bản ghi**: Mỗi bản ghi lưu và hiển thị cả ngày (`Hôm nay` / `Hôm qua` / `DD/MM/YYYY`), khoảng thời gian chỉnh sửa (VD: `01:01 – 01:05:24`) và mốc thời gian lưu cuối (`Lưu lúc: HH:mm:ss · DD/MM/YYYY`), kèm khả năng mở rộng xem từng lượt sửa bên trong phiên 5 phút.
- **Tô màu khác nhau theo từng người dùng**:
  - Mỗi người dùng có một màu riêng (hệ thống tự đổi màu nếu người mới vào bị trùng màu với người online hoặc tác giả có sẵn).
  - Văn bản/tiêu đề được **thêm** có nền pastel + gạch chân đậm theo màu của người thêm; phần bị **xóa** hiển thị gạch ngang + viền nét đứt theo màu của người xóa; ảnh được thêm/xóa có khung màu + thẻ tên tác giả. Di chuột lên đoạn tô màu sẽ hiện tooltip người sửa & thời điểm chính xác.
  - Hỗ trợ 2 chế độ xem: **Thay đổi bản ghi** (tô màu phần sửa trong bản ghi 5 phút đang chọn) và **Màu toàn văn bản** (tô màu toàn bộ tài liệu theo người viết từng đoạn).
  - Thanh **Chú giải màu người sửa** thống kê `+từ / -từ` cho từng người; bấm vào tên một người để làm nổi bật riêng chỉnh sửa của người đó; có nút bật/tắt **Phần đã xóa**.
- **Khôi phục phiên bản cũ**: Khi xem bản ghi cũ (và không ở chế độ chỉ đọc), bấm **Khôi phục bản này** sẽ đưa cả nội dung lẫn tiêu đề về đúng bản ghi đó và tạo thêm một mốc `Bản khôi phục` trong lịch sử.

---

## 4. Cơ chế hoạt động

1. **Ghi nhận chỉnh sửa (`useEditHistory` + `recordHistoryEntry`)**:
   - Lắng nghe `doc.on('update', (_u, origin) => ...)`, bỏ qua các nguồn không phải chỉnh sửa văn bản (`remote`, `chat-message`, `edit-history`, `doc-config`).
   - Debounce 1.2 giây sau khi ngừng gõ; đồng thời tự flush ngay khi mở Lịch sử, chuyển văn bản, bật chia sẻ, ngắt phòng hoặc `beforeunload`.
   - Trong `recordHistoryEntry`:
     - Chạy `dehydrateEditorJson` tách ảnh `data:` sang `doc.getMap('edit-history-assets')` theo hash FNV-1a.
     - Nếu chữ ký `(title + snapshot)` không đổi so với bản lưu cuối thì bỏ qua.
     - Nếu phần tử cuối cùng của `yHistory` là **cùng một tác giả** và `now - lastEntry.timestamp <= 5 phút` → cập nhật tại chỗ (coalesce, giữ nguyên `startedAt`, cập nhật `timestamp = now`), giúp gõ liên tục không gây phình mảng.
     - Nếu khác tác giả hoặc quá 5 phút → `yHistory.push([newEntry])` (an toàn CRDT, hai người không bao giờ ghi đè nhau). Giới hạn tối đa `MAX_HISTORY_ENTRIES = 200` phần tử.
2. **Gom nhóm thành bản ghi 5 phút (`groupEntriesIntoRecords`)**:
   - Sắp xếp các entry theo `startedAt` tăng dần.
   - Duyệt tuần tự: nếu `entry.startedAt - lastRecord.savedAt <= 300000` (5 phút) thì gom vào `lastRecord`, mở rộng `savedAt = Math.max(lastRecord.savedAt, entry.timestamp)`; ngược lại tạo bản ghi mới.
   - Tổng hợp danh sách `contributors` duy nhất kèm màu riêng và gắn `baseEntry` (trạng thái ngay trước bản ghi) + `finalEntry`.
3. **Tính Diff & Gắn màu tác giả (`computeRecordDiffView`)**:
   - **Chế độ `record`**: Bắt đầu từ `baseEntry` (không tô màu), áp lần lượt từng entry trong bản ghi qua `myersDiff` lên luồng token sống. Các từ được thêm mang màu tác giả entry đó; các từ bị xóa giữ lại dưới dạng token `isDeleted: true` mang màu người xóa (nếu cùng một người tự thêm rồi tự xóa trong cùng bản ghi thì ẩn đi cho gọn).
   - **Chế độ `cumulative`**: Chạy replay từ bản ghi đầu tiên đến bản ghi đang chọn (bỏ qua token đã xóa), giúp mọi từ còn lại trên trang đều mang đúng màu của người đã viết ra nó.
   - Gộp các token liền kề cùng tác giả & cùng định dạng (`mergeAdjacentInlineSpans`) rồi dựng lại thành các khối hiển thị (`h1`, `h2`, `p`, `blockquote`, `codeBlock`, `image`).
