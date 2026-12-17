# 04. Lưu trữ nhiều bản nháp cục bộ & Ngăn kéo "Văn bản của tôi"

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **`localStorage` (Web Storage API)**: Lưu danh sách metadata văn bản của chủ phòng và nội dung nhị phân của từng bản nháp ngoại tuyến.
- **Yjs Serialization (`Y.encodeStateAsUpdate` / `Y.applyUpdate`)**: Lưu và khôi phục trọn vẹn toàn bộ trạng thái `Y.Doc` (nội dung, định dạng, ảnh, tiêu đề, lịch sử chỉnh sửa).
- **Base64 Chunk Encoding/Decoding (`0x8000` byte/chunk)**: Chuyển `Uint8Array` sang chuỗi Base64 an toàn không bị tràn call stack.
- **Debounce (300ms) & sự kiện `beforeunload`**: Tự động lưu mượt sau khi ngừng gõ và lưu khẩn cấp trước khi đóng/reload trang.
- **An toàn vòng đời `Y.Doc` trong React**: Chống lỗi chuyển văn bản quá nhanh gây ghi đè và trì hoãn `doc.destroy()` tránh lỗi khi TipTap đang unmount.

---

## 2. Logic code

1. **Khởi động ứng dụng (`getInitialAppState`)**:
   - Nếu URL không có `?room=`, lọc danh sách `LOCAL` trong `e2ee_host_docs_v1`, ưu tiên nạp bản nháp có ID trùng `e2ee_active_local_doc_id` (hoặc bản sửa gần nhất) bằng `loadDraftStateIntoDoc`. Nếu chưa có bản nháp nào thì tạo mới 1 bản nháp mặc định.
2. **Tự động lưu có chống ghi đè (`App.jsx`)**:
   - `useEffect` lắng nghe `boundDoc.on('update')` và đặt timer debounce `300ms` gắn chặt vào bộ tham chiếu `(boundDoc, boundDocId, boundViewState, boundRoomId)`.
   - Khi timer nổ, kiểm tra `if (docRef.current !== boundDoc) return;` trước khi gọi `persistDocSnapshot`.
   - Trước khi tạo mới, chọn mở văn bản khác, xóa hoặc bật chia sẻ: luôn gọi `cancelPendingSave()` và lưu ngay văn bản hiện tại để không bao giờ mất dữ liệu hoặc ghi đè sang văn bản mới.
3. **Chuyển đổi trạng thái Bản nháp ↔ Chia sẻ**:
   - Khi bật chia sẻ (`handleCreateShare`): đổi mục sang `type: 'SHARED'` kèm `roomId`, gọi `deleteDraftState(targetId)` để không lưu thừa bản plaintext trong `localStorage`.
   - Khi chủ phòng hủy chia sẻ (`handleStopShare(false)`): xóa sạch `room-chat`, lưu lại trạng thái tài liệu vào `e2ee_draft_state_<id>` và đổi mục về `LOCAL`.
4. **Ngăn kéo `HostDocumentsDrawer`**:
   - Sắp xếp theo `updatedAt` giảm dần; hỗ trợ tìm kiếm theo tiêu đề/trích đoạn/mã phòng, lọc theo `ALL` / `LOCAL` / `SHARED`, xác nhận xóa inline ngay trên thẻ và đóng bằng `Esc`.

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Các khóa `localStorage`, chuyển Base64, `extractDocPreview`, `loadHostDocs`/`saveHostDocs`, `saveDraftState`/`loadDraftStateIntoDoc`, `formatRelativeTime`, `getInitialAppState` | `client/src/utils/hostStorage.js` | L1–L206 |
| Lưu tự động debounce 300ms, `beforeunload`, `persistDocSnapshot`, `handleCreateNewDoc`, `handleSelectDoc`, `handleDeleteDoc`, hủy `Y.Doc` an toàn | `client/src/App.jsx` | L66–L235, L269–L448 |
| Component Ngăn kéo "Văn bản của tôi" (`HostDocumentsDrawer`) | `client/src/components/HostDocumentsDrawer.jsx` | L1–L302 |
| Nút **Văn bản của tôi** & nút **Tạo mới** trên Header | `client/src/components/WorkspaceHeader.jsx` | L64–L77, L99–L110 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Đổi thời gian debounce tự lưu bản nháp (hiện là `300ms`)**:
  - Sửa `300` tại `client/src/App.jsx` (L219).
- **Đổi độ dài trích đoạn preview hiển thị trên thẻ văn bản (hiện là `110` ký tự)**:
  - Sửa giá trị mặc định `maxLen = 110` của `extractDocPreview` tại `client/src/utils/hostStorage.js` (L32).
- **Thêm thuộc tính mới cho mỗi mục văn bản (VD: `isPinned` ghim lên đầu, `tags`, `folder`)**:
  - Thêm trường mặc định khi tạo mới trong `getInitialAppState` (`client/src/utils/hostStorage.js` L184–L192), `persistDocSnapshot` (`client/src/App.jsx` L177–L185), `handleCreateNewDoc` (`App.jsx` L279–L287).
  - Cập nhật logic sắp xếp/lọc và giao diện thẻ tại `client/src/components/HostDocumentsDrawer.jsx` (L44–L57, L186–L295).
- **Đổi tên khóa lưu `localStorage` (khi muốn nâng cấp phiên bản schema lưu trữ)**:
  - Sửa `HOST_DOCS_STORAGE_KEY`, `DRAFT_STATE_PREFIX`, `ACTIVE_LOCAL_DOC_KEY` tại `client/src/utils/hostStorage.js` (L8–L10).
- **Chuyển lưu trữ bản nháp từ `localStorage` (~5MB) sang IndexedDB (để lưu được nhiều ảnh lớn hơn)**:
  - Thay phần cài đặt bên trong `saveDraftState`, `loadDraftStateIntoDoc`, `deleteDraftState` tại `client/src/utils/hostStorage.js` (L80–L112) (hoặc dùng `y-indexeddb`) mà không cần sửa giao diện Drawer.
- **Đổi cách hiển thị thời gian tương đối (`Vừa xong`, `X phút trước`...)**:
  - Sửa hàm `formatRelativeTime` tại `client/src/utils/hostStorage.js` (L114–L128).
