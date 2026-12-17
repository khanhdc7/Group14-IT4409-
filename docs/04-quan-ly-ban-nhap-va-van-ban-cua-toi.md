# Chức năng 04: Lưu trữ nhiều bản nháp cục bộ & Ngăn kéo "Văn bản của tôi"

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **`localStorage` (Web Storage API)** ([chi tiết](./00-kien-thuc-nen-tang.md#51-localstorage--sessionstorage-web-storage-api)): Lưu danh sách metadata các văn bản của chủ phòng và nội dung nhị phân của từng bản nháp cục bộ.
- **Yjs State Serialization (`Y.encodeStateAsUpdate` / `Y.applyUpdate`)** ([chi tiết](./00-kien-thuc-nen-tang.md#21-crdt-conflict-free-replicated-data-type--yjs)): Lưu nguyên vẹn toàn bộ cấu trúc tài liệu (văn bản, định dạng, ảnh, tiêu đề, lịch sử chỉnh sửa) dưới dạng nhị phân `Uint8Array`.
- **Base64 Chunk Encoding/Decoding** ([chi tiết](./00-kien-thuc-nen-tang.md#52-base64-encodingdecoding-btoa--atob-theo-chunk)): Chuyển đổi `Uint8Array` sang chuỗi Base64 theo khối 32KB để lưu an toàn vào `localStorage` mà không bị tràn ngăn xếp.
- **Debounce & Sự kiện `beforeunload`** ([chi tiết](./00-kien-thuc-nen-tang.md#56-sự-kiện-vòng-đời-beforeunload--debounce)): Tự động lưu sau 300ms ngừng gõ và lưu khẩn cấp trước khi đóng/tải lại trang.
- **Quản lý vòng đời `Y.Doc` an toàn trong React** ([chi tiết](./00-kien-thuc-nen-tang.md#61-react-19-hooks--custom-hooks)): Trì hoãn hủy `doc.destroy()` sang microtask/timeout sau khi chuyển văn bản để tránh TipTap đọc vào `Y.Doc` đã bị hủy và tránh lỗi ghi đè khi chuyển nhanh giữa các văn bản.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Các hàm đọc/ghi/xóa bản nháp, chuyển đổi Base64, trích đoạn preview, định dạng thời gian tương đối & khởi tạo app | `client/src/utils/hostStorage.js` | L1–L206 |
| Lưu tự động debounce 300ms, `beforeunload`, tạo mới / chọn mở / xóa văn bản, hủy `Y.Doc` cũ an toàn | `client/src/App.jsx` | L66–L235, L269–L448 |
| Giao diện Ngăn kéo "Văn bản của tôi" (`HostDocumentsDrawer`): tìm kiếm, lọc, xác nhận xóa inline | `client/src/components/HostDocumentsDrawer.jsx` | L1–L302 |
| Nút **Văn bản của tôi** (kèm số lượng) & nút **Tạo mới** trên thanh Header | `client/src/components/WorkspaceHeader.jsx` | L64–L77, L99–L110 |

---

## 3. Chức năng này làm được gì

- **Tự động lưu nhiều bản nháp ngoại tuyến**: Mọi bản nháp tạo ra đều tự động lưu vào `localStorage`, tự khôi phục đúng bản nháp đang mở gần nhất khi tải lại trang hoặc mở lại trình duyệt.
- **Quản lý tập trung qua ngăn kéo "Văn bản của tôi"** (dành cho chủ phòng, đóng nhanh bằng phím `Esc`):
  - Hiển thị danh sách sắp xếp mới cập nhật lên đầu kèm tiêu đề, trích đoạn nội dung (tối đa 110 ký tự), nhãn trạng thái (**Bản nháp** / **Chia sẻ** + mã phòng) và thời gian sửa tương đối (`Vừa xong`, `5 phút trước`, `14:30 18/12`).
  - **Tìm kiếm** theo tiêu đề, trích đoạn nội dung hoặc mã phòng.
  - **Lọc** theo 3 tab: `Tất cả`, `Bản nháp`, `Chia sẻ`.
  - **Tạo văn bản mới** nhanh từ cả Header lẫn trong Drawer.
  - **Chuyển nhanh giữa các văn bản**: Chuyển sang bản nháp khác hoặc mở lại phòng đang chia sẻ (tự nạp khóa JWK đã lưu nếu có).
  - **Xóa văn bản** có bước xác nhận ngay trên thẻ (inline confirm) và tự chuyển sang bản nháp còn lại nếu đang xóa văn bản hiện tại.
- **Cảnh báo đầy bộ nhớ trình duyệt**: Nếu lưu bản nháp thất bại do vượt quota `localStorage` (VD: chứa nhiều ảnh dung lượng lớn), hiển thị Toast cảnh báo cho người dùng.

---

## 4. Cơ chế hoạt động

1. **Cấu trúc khóa lưu trữ trong `localStorage`**:
   - `e2ee_host_docs_v1`: Mảng JSON metadata `{ id, type: 'LOCAL' | 'SHARED', roomId, title, preview, createdAt, updatedAt }`.
   - `e2ee_draft_state_<docId>`: Chuỗi Base64 của `Y.encodeStateAsUpdate(yDoc)` cho từng bản nháp cục bộ.
   - `e2ee_active_local_doc_id`: ID bản nháp cục bộ đang mở gần nhất.
2. **Chống ghi đè khi chuyển văn bản nhanh**:
   - Trong `useEffect` lắng nghe `boundDoc.on('update')` (`App.jsx` L204–L235), mỗi lần gõ sẽ hủy timer cũ và đặt debounce 300ms gắn chặt với bộ biến đóng `(boundDoc, boundDocId, boundViewState, boundRoomId)`.
   - Khi timer nổ, kiểm tra `if (docRef.current !== boundDoc) return;` trước khi lưu. Đồng thời trước mọi thao tác chuyển/tạo/chia sẻ, gọi `cancelPendingSave()` và flush trạng thái hiện tại trước khi thay `Y.Doc` mới.
3. **Chuyển đổi giữa Bản nháp ↔ Chia sẻ**:
   - Khi bấm **Bật chia sẻ E2EE** (`handleCreateShare`): chuyển mục trong `hostDocs` sang `type: 'SHARED'` kèm `roomId`, đồng thời gọi `deleteDraftState(targetId)` để xóa bản lưu plaintext khỏi `localStorage` (dữ liệu giờ chỉ tồn tại ở dạng mã hóa E2EE).
   - Khi chủ phòng bấm **Huỷ chia sẻ** (`handleStopShare(false)`): dọn sạch chat phòng cũ, lưu lại nội dung tài liệu về `e2ee_draft_state_<id>` và chuyển trạng thái mục về `LOCAL`.
4. **Trích đoạn tự động (`extractDocPreview`)**:
   - Duyệt đệ quy cây `yDoc.getXmlFragment('default')`, gom chuỗi từ các `Y.XmlText`, chuẩn hóa khoảng trắng và cắt gọn tối đa 110 ký tự kèm dấu `…`.
