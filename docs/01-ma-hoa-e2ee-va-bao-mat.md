# 01. Mã hóa đầu cuối E2EE, Quản lý khóa & Tự khôi phục phiên chủ phòng

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **Zero-Knowledge End-to-End Encryption (E2EE)**: Mã hóa và giải mã hoàn toàn tại trình duyệt; máy chủ chỉ lưu/chuyển tiếp bản mã, không nắm giữ mật khẩu hay nội dung gốc.
- **Web Crypto API (`crypto.subtle`, `crypto.getRandomValues`)**: Bộ API mật mã tích hợp sẵn của trình duyệt dùng để dẫn xuất khóa, mã hóa, giải mã và sinh số ngẫu nhiên an toàn mật mã.
- **PBKDF2 (SHA-256 + Salt + 100.000 iterations)**: Thuật toán biến mật khẩu người dùng thành khóa 256-bit, làm chậm tấn công brute-force và chống bảng cầu vồng.
- **AES-GCM 256-bit & IV 12 byte**: Mã hóa đối xứng có xác thực toàn vẹn (Authentication Tag 128-bit), tự phát hiện sai mật khẩu hoặc bản mã bị chỉnh sửa.
- **JWK (JSON Web Key) & cờ `extractable`**: Chuẩn JSON giúp xuất/nhập khóa AES lưu xuống `localStorage` riêng cho chủ phòng.
- **`localStorage` & `URLSearchParams`**: Lưu cờ/khóa phiên chủ phòng và đọc tham số URL (`?room=`, `?join=1`, `?role=guest`) để phân biệt chủ phòng với khách mời.

---

## 2. Logic code

1. **Dẫn xuất khóa AES từ mật khẩu (`deriveAESKey`)**:
   - Nạp mật khẩu thô bằng `crypto.subtle.importKey('raw', ...)`.
   - Ghép `salt = 'it4409-room-salt-' + roomId` để hai phòng khác nhau có cùng mật khẩu vẫn sinh ra hai khóa khác nhau.
   - Chạy PBKDF2 (`100000` vòng, `SHA-256`) tạo `CryptoKey` AES-GCM 256-bit.
   - Chủ phòng dùng `extractable = true` để có thể xuất khóa sang JWK; khách cộng tác dùng `extractable = false`.
2. **Mã hóa & Giải mã (`encryptData` / `decryptData`)**:
   - Khi gửi: sinh IV ngẫu nhiên 12 byte (`crypto.getRandomValues(new Uint8Array(12))`), mã hóa `Uint8Array`, đóng gói thành `[12-byte IV | ciphertext + GCM tag]`.
   - Khi nhận: tách 12 byte đầu làm IV và phần còn lại làm ciphertext rồi gọi `crypto.subtle.decrypt`. Nếu sai mật khẩu hoặc dữ liệu bị sửa đổi dù 1 bit, Web Crypto ném lỗi → đặt `decryptError = true` và khóa vùng soạn thảo.
3. **Tự khôi phục phiên Chủ phòng khi reload**:
   - Lúc khởi động, `getInitialAppState()` kiểm tra URL `?room=<roomId>`. Nếu không có `?join=1` / `?role=guest` và `localStorage` có `e2ee_creator_<roomId>` kèm `e2ee_creator_key_<roomId>` → khởi động ở trạng thái `RESTORING`.
   - `App.jsx` tự gọi `loadCreatorKeyFromStorage(roomId)` để nhập lại JWK thành `CryptoKey` rồi chuyển sang `SHARED`. Nếu thất bại thì xóa khóa lỗi và đưa về màn hình `LOCKED` (`UnlockScreen`).

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Dẫn xuất khóa PBKDF2, lưu/đọc/xóa JWK, mã hóa/giải mã AES-GCM | `client/src/utils/crypto.js` | L1–L82 |
| Xác định trạng thái khởi động `RESTORING` / `LOCKED` theo URL & `localStorage` | `client/src/utils/hostStorage.js` | L130–L160 |
| Khôi phục phiên chủ phòng, tạo phòng (`handleCreateShare`), mở khóa (`handleUnlockJoin`, `handleJoinByCode`) | `client/src/App.jsx` | L237–L267, L450–L540, L603–L637 |
| Bắt lỗi giải mã khi đồng bộ ban đầu & nhận gói mới | `client/src/hooks/useE2EESync.js` | L175–L208, L232–L256 |
| Modal tạo mật khẩu (`ShareModal`), vào bằng mã (`JoinRoomModal`), màn hình mở khóa (`UnlockScreen`) | `client/src/components/RoomModals.jsx` | L32–L287 |
| Giao diện báo lỗi "Giải mã thất bại" | `client/src/components/Workspace.jsx` | L506–L534 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Đổi độ dài mật khẩu tối thiểu (hiện là 6 ký tự)**:
  - Sửa điều kiện `password.length < 6` và thông báo lỗi/nút submit tại `client/src/components/RoomModals.jsx` (L49, L78, L120).
- **Đổi số vòng lặp PBKDF2 (hiện là `100000`) hoặc tiền tố Salt (`it4409-room-salt-`)**:
  - Sửa tại `client/src/utils/crypto.js` (L17–L19).
  - *Lưu ý*: Đổi Salt hoặc `iterations` sẽ làm các phòng cũ đã lưu trên MongoDB không giải mã được bằng mật khẩu cũ; đồng thời cần cập nhật giống hệt trong `server/test.mjs` (L16–L33).
- **Đổi độ dài mã phòng `roomId` (hiện là 8 ký tự đầu của UUID)**:
  - Sửa `const newRoomId = crypto.randomUUID().split('-')[0];` tại `client/src/App.jsx` (L452).
- **Tắt tính năng tự đăng nhập lại cho Chủ phòng khi reload (ép chủ phòng luôn nhập lại mật khẩu)**:
  - Không gọi `saveCreatorKeyToStorage` tại `client/src/App.jsx` (L456, L530) và trả về `initialViewState: 'LOCKED'` tại `client/src/utils/hostStorage.js` (L152).
- **Thêm quy tắc mật khẩu mạnh (chữ hoa, số, ký tự đặc biệt)**:
  - Thêm kiểm tra regex trong `handleSubmit` của `ShareModal` tại `client/src/components/RoomModals.jsx` (L46–L58).
- **Đổi tiền tố khóa lưu trong `localStorage`**:
  - Sửa `CREATOR_FLAG_PREFIX` và `CREATOR_KEY_PREFIX` tại `client/src/utils/crypto.js` (L5–L6).
