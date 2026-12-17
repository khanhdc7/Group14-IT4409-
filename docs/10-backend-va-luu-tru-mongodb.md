# 10. Backend WebSocket Signaling Server, Lưu trữ MongoDB Atlas & Kiểm thử tự động

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **Node.js `http` & `ws` (`WebSocket.Server`)**: Chạy HTTP Health Check (bật CORS) và WebSocket Server trên cùng một cổng `PORT`.
- **Giới hạn `maxPayload` (10MB) & `process.on('unhandledRejection')`**: Chống DoS bằng gói tin lớn và tránh sập tiến trình khi kết nối MongoDB Atlas chập chờn.
- **`y-websocket/bin/utils` (`setupWSConnection`, `setPersistence`)**: Quản lý phòng đồng bộ Yjs, chuyển tiếp Awareness và bật thu gom rác CRDT (`gc: true`).
- **`y-mongodb-provider` (`MongodbPersistence`) & MongoDB Atlas**: Lưu bền vững các gói cập nhật Yjs đã mã hóa xuống collection `e2ee-documents`.
- **`dotenv` & Biến môi trường**: Tách cấu hình nhạy cảm (`MONGODB_URI`, `PORT`) khỏi mã nguồn.
- **`node:test` & `node:assert/strict`**: Bộ test tự động tích hợp sẵn trong Node.js kiểm chứng E2EE, CRDT, Compaction, Export, Chat và Lịch sử chỉnh sửa.
- **Firebase Hosting (SPA Rewrite) & Render**: Mô hình triển khai tách biệt Frontend tĩnh và Backend WebSocket.

---

## 2. Logic code

1. **Khởi tạo lưu trữ MongoDB (`server/index.js`)**:
   - Đọc `MONGODB_URI` và `PORT` (mặc định `1234`). Nếu thiếu `MONGODB_URI` thì báo lỗi và thoát ngay.
   - Tạo `MongodbPersistence` gắn với collection `e2ee-documents` (`flushSize: 100`, `multipleCollections: false`).
   - Đăng ký `setPersistence`:
     - `bindState(docName, ydoc)`: Khi phòng được mở, đọc `persistedYdoc` từ MongoDB, đồng bộ hai chiều RAM ↔ DB và gắn `ydoc.on('update', update => mdb.storeUpdate(docName, update))`.
     - `writeState(docName, ydoc)`: Khi phòng không còn kết nối nào, gọi `mdb.flushDocument(docName)` để gộp và xả dữ liệu gọn xuống MongoDB.
2. **HTTP Health Check & WebSocket**:
   - `http.createServer` bật CORS `*`, trả JSON sức khỏe server cho `GET /` và `GET /health` (gồm `status`, `service`, `uptime`, `timestamp`), trả `404` cho các đường dẫn khác.
   - Gắn `WebSocket.Server` (`maxPayload: 10MB`) lên cùng `server`, mỗi kết nối gọi `setupWSConnection(conn, req, { gc: true })`.
   - Bắt `unhandledRejection` toàn cục và lắng nghe trên `0.0.0.0:PORT` (tương thích triển khai Render/cloud).
3. **Kiểm thử tự động (`server/test.mjs` & `client/src/tests/editHistoryUtils.test.mjs`)**:
   - Kiểm chứng 14 kịch bản (TC01–TC14): dẫn xuất khóa PBKDF2, salt theo phòng, IV ngẫu nhiên, từ chối sai mật khẩu, phát hiện lật 1 bit bản mã, đồng bộ E2EE 2 tầng, xung đột CRDT đồng thời, Compaction 50 gói + khóa người xem, xuất Markdown, Chat E2EE và Lịch sử chỉnh sửa gom nhóm 5 phút + tô màu nhiều người dùng.

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Toàn bộ HTTP + WebSocket Server & cấu hình `MongodbPersistence` | `server/index.js` | L1–L76 |
| Dependencies & script `start` / `test` của server | `server/package.json` | L1–L25 |
| Mẫu biến môi trường (`MONGODB_URI`, `PORT`) | `server/.env.example` | L1–L2 |
| Bộ 14 test tự động toàn hệ thống (TC01–TC14) | `server/test.mjs` | L1–L525 |
| Bộ test riêng cho lõi lịch sử chỉnh sửa phía client | `client/src/tests/editHistoryUtils.test.mjs` | L1–L214 |
| Cấu hình triển khai Firebase Hosting | `firebase.json`, `.firebaserc` | `firebase.json` L1–L18; `.firebaserc` L1–L7 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Đổi cổng chạy mặc định (hiện là `1234`) hoặc đổi chuỗi kết nối MongoDB**:
  - Sửa `PORT` / `MONGODB_URI` trong file `server/.env` (trên local) hoặc trong mục **Environment Variables** của Render (khi deploy). Cổng mặc định dự phòng nằm tại `server/index.js` (L10).
- **Đổi tên collection MongoDB (hiện là `e2ee-documents`) hoặc ngưỡng gộp bản ghi `flushSize` (hiện là `100`)**:
  - Sửa `collectionName`, `flushSize`, `multipleCollections` tại `server/index.js` (L17–L21).
- **Đổi giới hạn kích thước gói tin WebSocket chống DoS (hiện là `10MB`)**:
  - Sửa `maxPayload: 10 * 1024 * 1024` tại `server/index.js` (L59–L62) (nên tăng nếu cho phép gửi nhiều ảnh độ phân giải cao trong 1 snapshot).
- **Giới hạn CORS chỉ cho phép domain chính thức (thay vì `*`)**:
  - Sửa `Access-Control-Allow-Origin` tại `server/index.js` (L41) (VD: `'https://group14-it4409.web.app'`, hoặc đọc từ biến môi trường `process.env.ALLOWED_ORIGIN`).
- **Thêm HTTP API mới (VD: thống kê số phòng đang hoạt động, ping giữ Render không ngủ)**:
  - Thêm nhánh `if (request.url === '/...')` trong callback của `http.createServer` tại `server/index.js` (L40–L57).
- **Thêm cơ chế xác thực kết nối WebSocket / giới hạn tốc độ (Rate Limiting)**:
  - Kiểm tra header `req.headers.origin` hoặc giới hạn số kết nối trên mỗi IP ngay trong `wss.on('connection', (conn, req) => ...)` tại `server/index.js` (L64–L66) trước khi gọi `setupWSConnection`.
- **Thêm testcase tự động mới**:
  - Thêm `test('TC15 ...', ...)` vào cuối `server/test.mjs` và chạy kiểm chứng bằng `cd server; npm test`.
