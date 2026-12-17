# Chức năng 10: Backend Signaling Server, Lưu trữ MongoDB Atlas & Kiểm thử tự động

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **Node.js `http` & `ws` (`WebSocket.Server`)** ([chi tiết](./00-kien-thuc-nen-tang.md#71-nodejs-http--thư-viện-ws-websocketserver)): Cung cấp endpoint HTTP Health Check kèm CORS và máy chủ WebSocket đồng bộ đa phòng trên cùng một cổng.
- **Giới hạn `maxPayload: 10MB` & Bắt lỗi `unhandledRejection`** ([chi tiết](./00-kien-thuc-nen-tang.md#71-nodejs-http--thư-viện-ws-websocketserver)): Chống tấn công từ chối dịch vụ (DoS) bằng gói tin quá lớn và ngăn sập tiến trình server khi mạng DB gián đoạn.
- **`y-websocket/bin/utils` (`setupWSConnection`, `setPersistence`)** ([chi tiết](./00-kien-thuc-nen-tang.md#72-y-websocketbinutils--y-mongodb-provider-mongodbpersistence)): Điều phối phòng đồng bộ Yjs, chuyển tiếp Awareness và thu gom rác CRDT (`gc: true`).
- **`y-mongodb-provider` (`MongodbPersistence`) & MongoDB Atlas** ([chi tiết](./00-kien-thuc-nen-tang.md#72-y-websocketbinutils--y-mongodb-provider-mongodbpersistence)): Lưu bền vững các bản cập nhật Yjs đã mã hóa vào collection `e2ee-documents`.
- **`node:test` & `node:assert/strict`** ([chi tiết](./00-kien-thuc-nen-tang.md#73-nodetest--nodeassertstrict-kiểm-thử-tự-động-tích-hợp-sẵn)): Bộ kiểm thử tự động kiểm chứng E2EE, CRDT, Compaction, Export, Chat và Lịch sử chỉnh sửa.
- **Firebase Hosting (SPA Rewrite)** ([chi tiết](./00-kien-thuc-nen-tang.md#74-firebase-hosting-spa-rewrite)): Cấu hình triển khai bản build frontend tĩnh.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Kết nối MongoDB Atlas (`MongodbPersistence`), `setPersistence`, HTTP Health Check, WebSocket Server & xử lý lỗi toàn cục | `server/index.js` | L1–L76 |
| Khai báo biến môi trường mẫu (`MONGODB_URI`, `PORT`) & dependencies server | `server/.env.example`, `server/package.json` | `.env.example` L1–L2; `package.json` L1–L25 |
| Bộ 14 test tự động toàn diện (TC01–TC14: E2EE, CRDT, Compaction, Export, Chat, Edit History) | `server/test.mjs` | L1–L525 |
| Bộ test riêng cho lõi Lịch sử chỉnh sửa phía client | `client/src/tests/editHistoryUtils.test.mjs` | L1–L214 |
| Cấu hình triển khai Firebase Hosting | `firebase.json`, `.firebaserc` | `firebase.json` L1–L18; `.firebaserc` L1–L7 |

---

## 3. Chức năng này làm được gì

- **Chuyển tiếp & Lưu trữ Zero-Knowledge**: Máy chủ chỉ tiếp nhận và lưu các bản cập nhật Yjs chứa bản mã AES-GCM (`e2ee-updates`) cùng cờ đóng/mở phòng (`room-meta`), không bao giờ nhìn thấy mật khẩu hay văn bản gốc.
- **Bền vững dữ liệu trên MongoDB Atlas**: Khi tất cả thành viên rời phòng hoặc server khởi động lại, trạng thái phòng đã mã hóa vẫn được nạp lại nguyên vẹn từ collection `e2ee-documents`.
- **Endpoint kiểm tra sức khỏe (`GET /` và `GET /health`)**: Trả về JSON gồm trạng thái `ok`, tên dịch vụ, thời gian hoạt động (`uptime`) và `timestamp` (bật CORS `*`), phục vụ giám sát server hoặc giữ kết nối trên các nền tảng cloud; các đường dẫn khác trả `404`.
- **Phòng chống sự cố**:
  - Từ chối các gói tin WebSocket vượt quá `10MB`.
  - Bắt `unhandledRejection` toàn cục để server tiếp tục phục vụ nếu MongoDB Atlas mất kết nối thoáng qua.
- **Kiểm thử tự động 14 kịch bản (`npm test` trong `server/`)**: Xác minh tự động tính đúng đắn của PBKDF2, salt theo phòng, IV ngẫu nhiên, từ chối sai mật khẩu, phát hiện lật 1 bit bản mã (Anti-Tampering), hội tụ CRDT xung đột đồng thời, nén 50 gói tin, xuất Markdown, chat E2EE và gom nhóm + tô màu lịch sử chỉnh sửa 5 phút.

---

## 4. Cơ chế hoạt động

1. **Khởi tạo lưu trữ MongoDB (`server/index.js` L9–L38)**:
   - Đọc `MONGODB_URI` và `PORT` (mặc định `1234`) từ `.env` qua `dotenv`.
   - Khởi tạo `new MongodbPersistence(MONGODB_URI, { collectionName: 'e2ee-documents', flushSize: 100, multipleCollections: false })`.
   - Đăng ký `setPersistence`:
     - **`bindState(docName, ydoc)`**: Khi có client đầu tiên kết nối vào phòng `docName`, nạp `persistedYdoc` từ MongoDB, gộp hai chiều giữa RAM và DB (`mdb.storeUpdate` + `Y.applyUpdate`), rồi gắn listener `ydoc.on('update', update => mdb.storeUpdate(docName, update))` để mọi gói tin mã hóa mới đều được ghi xuống DB.
     - **`writeState(docName, ydoc)`**: Khi toàn bộ kết nối trong phòng đóng lại, gọi `mdb.flushDocument(docName)` để gộp gọn các bản ghi cập nhật trên MongoDB.
2. **Xử lý kết nối HTTP & WebSocket (`server/index.js` L40–L66)**:
   - Tạo `http.createServer` xử lý `/health` và `/`, sau đó gắn `new WebSocket.Server({ server, maxPayload: 10 * 1024 * 1024 })` dùng chung cổng.
   - Mỗi kết nối WebSocket mới được bàn giao cho `setupWSConnection(conn, req, { gc: true })` để định tuyến đúng tên phòng lấy từ đường dẫn URL WebSocket (`ws://host:port/<roomId>`).
