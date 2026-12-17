# Chức năng 01: Mã hóa đầu cuối E2EE (Zero-Knowledge), Quản lý khóa & Tự khôi phục phiên chủ phòng

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **Zero-Knowledge End-to-End Encryption (E2EE)** ([chi tiết](./00-kien-thuc-nen-tang.md#11-zero-knowledge-end-to-end-encryption-e2ee)): Toàn bộ dữ liệu văn bản, tiêu đề, chat, lịch sử đều mã hóa tại trình duyệt; server chỉ lưu và chuyển tiếp bản mã.
- **Web Crypto API (`crypto.subtle`, `crypto.getRandomValues`)** ([chi tiết](./00-kien-thuc-nen-tang.md#12-web-crypto-api-cryptosubtle--cryptogetrandomvalues)): Thực thi phép dẫn xuất khóa, mã hóa/giải mã và sinh IV ngẫu nhiên bằng API chuẩn của trình duyệt.
- **PBKDF2 (100.000 vòng, SHA-256 + Salt theo `roomId`)** ([chi tiết](./00-kien-thuc-nen-tang.md#13-pbkdf2-password-based-key-derivation-function-2)): Biến mật khẩu người dùng thành khóa AES 256-bit an toàn, chống brute-force và rainbow table.
- **AES-GCM 256-bit & IV 12 byte ngẫu nhiên** ([chi tiết](./00-kien-thuc-nen-tang.md#14-aes-gcm-256-bit-authenticated-encryption--iv-initialization-vector)): Mã hóa có xác thực toàn vẹn (Authentication Tag 128-bit), tự động phát hiện sai mật khẩu hoặc bản mã bị sửa đổi.
- **JWK (JSON Web Key) & Cờ `extractable`** ([chi tiết](./00-kien-thuc-nen-tang.md#15-jwk-json-web-key--cờ-extractable)): Cho phép chủ phòng xuất/lưu khóa vào trình duyệt để tự đăng nhập lại sau khi reload mà không lưu mật khẩu gốc.
- **`localStorage` & `URLSearchParams`** ([chi tiết](./00-kien-thuc-nen-tang.md#51-localstorage--sessionstorage-web-storage-api)): Phân biệt vai trò chủ phòng với link khách mời (`?join=1` / `?role=guest`) và lưu cờ/khóa phiên chủ phòng.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Dẫn xuất khóa PBKDF2, lưu/đọc/xóa khóa JWK, mã hóa & giải mã AES-GCM | `client/src/utils/crypto.js` | L1–L82 |
| Xác định trạng thái khởi động `RESTORING` / `LOCKED` theo URL & `localStorage` | `client/src/utils/hostStorage.js` | L130–L160 |
| Tự động khôi phục phiên chủ phòng, tạo khóa chia sẻ & mở khóa bằng mật khẩu | `client/src/App.jsx` | L237–L267, L450–L540, L603–L637 |
| Bắt lỗi xác thực GCM khi đồng bộ ban đầu & khi nhận gói tin mới | `client/src/hooks/useE2EESync.js` | L175–L206, L230–L254 |
| Màn hình nhập mật khẩu (`UnlockScreen`), Modal tạo mật khẩu (`ShareModal`, `JoinRoomModal`) | `client/src/components/RoomModals.jsx` | L32–L287 |
| Giao diện báo lỗi giải mã sai mật khẩu trong không gian làm việc | `client/src/components/Workspace.jsx` | L485–L511 |

---

## 3. Chức năng này làm được gì

- Yêu cầu mật khẩu tối thiểu **6 ký tự** khi tạo phòng chia sẻ (có nút ẩn/hiện mật khẩu) để giảm rủi ro dò mật khẩu.
- Mã hóa mọi bản cập nhật Yjs (văn bản, tiêu đề, cấu hình khóa, chat phòng, lịch sử chỉnh sửa) bằng **AES-256-GCM** trước khi rời thiết bị.
- Tự động phát hiện **nhập sai mật khẩu** hoặc **gói tin bị chỉnh sửa trên đường truyền**, khóa màn hình soạn thảo và hiển thị bảng "Giải mã thất bại" kèm lựa chọn quay về bản nháp hoặc tải lại để nhập lại mật khẩu.
- **Tự khôi phục phiên Chủ phòng**: Khi chủ phòng tải lại trang (`F5`) hoặc mở lại phòng từ danh sách "Văn bản của tôi", hệ thống tự nạp khóa JWK đã lưu để vào thẳng phòng mà không cần gõ lại mật khẩu.
- **Phân tách khách mời trên cùng trình duyệt**: Link mời có tham số `?join=1` hoặc `?role=guest` luôn ép người mở vào vai trò khách cộng tác và yêu cầu nhập mật khẩu (kể cả khi mở trên cùng máy của chủ phòng).

---

## 4. Cơ chế hoạt động

1. **Dẫn xuất khóa (`deriveAESKey`)**:
   - Nạp mật khẩu thô bằng `crypto.subtle.importKey('raw', ...)`.
   - Tạo salt gắn với mã phòng: `salt = "it4409-room-salt-" + roomId`.
   - Chạy PBKDF2 (`iterations: 100000`, `hash: 'SHA-256'`) để tạo `CryptoKey` AES-GCM 256-bit.
   - Chủ phòng dùng `extractable = true` để xuất khóa ra JWK lưu vào `localStorage` (`e2ee_creator_key_<roomId>`); người tham gia dùng `extractable = false`.
2. **Đóng gói bản mã (`encryptData`)**:
   - Với mỗi gói `update` nhị phân (`Uint8Array`), sinh `iv = crypto.getRandomValues(new Uint8Array(12))`.
   - Mã hóa bằng `crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, uint8Array)`.
   - Ghép thành mảng byte duy nhất `[12-byte IV | ciphertext + GCM tag]` rồi đẩy lên `sharedArray`.
3. **Giải mã & xác thực (`decryptData`)**:
   - Tách 12 byte đầu làm `iv`, phần còn lại là `ciphertext`.
   - Gọi `crypto.subtle.decrypt`. Nếu mật khẩu sai hoặc dữ liệu bị sửa dù 1 bit, Web Crypto ném ngoại lệ → `useE2EESync` đặt `decryptError = true`, xóa khóa JWK lỗi (nếu có) và hiển thị màn hình cảnh báo.
4. **Luồng khởi động khôi phục chủ phòng**:
   - `getInitialAppState()` đọc `?room=<id>`. Nếu không có `?join=1` và `localStorage` có cả cờ `e2ee_creator_<id>` lẫn khóa `e2ee_creator_key_<id>`, app khởi động ở trạng thái `RESTORING`.
   - `useEffect` trong `App.jsx` gọi `loadCreatorKeyFromStorage(roomId)` nhập lại JWK thành `CryptoKey`, rồi chuyển sang `SHARED`. Nếu đọc/nhập khóa thất bại thì lùi về màn hình `LOCKED` (`UnlockScreen`).
