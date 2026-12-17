# Chức năng 02: Cộng tác thời gian thực (CRDT), Con trỏ, Danh sách trực tuyến, Quản lý phòng & Nén lịch sử

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **CRDT & Yjs (`Y.Doc`, `Y.Array`, `Y.Map`, `Y.Text`, `Y.XmlFragment`)** ([chi tiết](./00-kien-thuc-nen-tang.md#21-crdt-conflict-free-replicated-data-type--yjs)): Cho phép nhiều người chỉnh sửa song song và tự động hội tụ không xung đột.
- **Kiến trúc 2 tầng `Y.Doc` (Dual-Doc E2EE Tunneling)** ([chi tiết](./00-kien-thuc-nen-tang.md#22-kiến-trúc-2-tầng-ydoc-dual-doc-e2ee-tunneling)): Tách `doc` cục bộ (plaintext) khỏi `sharedDoc` mạng (chỉ chứa bản mã).
- **WebSocket & `y-websocket` (`WebsocketProvider`)** ([chi tiết](./00-kien-thuc-nen-tang.md#23-websocket--y-websocket-websocketprovider)): Kênh đồng bộ thời gian thực hai chiều có tự kết nối lại.
- **Awareness Protocol & `CollaborationCursor`** ([chi tiết](./00-kien-thuc-nen-tang.md#24-awareness-protocol-trạng-thái-hiện-diện-tạm-thời)): Đồng bộ danh sách người đang online, con trỏ nhấp nháy và vùng bôi đen kèm nhãn tên/màu.
- **Cơ chế Nén lịch sử (History Compaction)** ([chi tiết](./00-kien-thuc-nen-tang.md#25-lịch-sử-cập-nhật--cơ-chế-nén-history-compaction)): Gom mảng cập nhật mã hóa thành 1 snapshot duy nhất khi vượt ngưỡng 50 phần tử.
- **`sessionStorage`, `Clipboard API`, `History API`** ([chi tiết](./00-kien-thuc-nen-tang.md#51-localstorage--sessionstorage-web-storage-api)): Lưu hồ sơ người dùng theo từng tab, sao chép mã/link mời và cập nhật URL phòng không reload trang.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Luồng mạng E2EE 2 tầng, Awareness, chọn màu không trùng, Compaction & đóng phòng | `client/src/hooks/useE2EESync.js` | L14–L354 |
| Gắn TipTap `Collaboration` + `CollaborationCursor`, đồng bộ tiêu đề & copy link/mã phòng | `client/src/components/Workspace.jsx` | L93–L190, L287–L399 |
| Giao diện Header: trạng thái kết nối, số người online, avatar, đổi tên, mã phòng, copy link, hủy/rời phòng | `client/src/components/WorkspaceHeader.jsx` | L57–L353 |
| Quản lý vòng đời tạo phòng, vào phòng bằng mã/link, hủy chia sẻ | `client/src/App.jsx` | L450–L601 |
| Hồ sơ người dùng theo tab & chọn màu phân biệt | `client/src/utils/userProfile.js` | L1–L74 |
| CSS con trỏ & nhãn tên người cộng tác | `client/src/App.css`, `client/src/index.css` | `App.css` L187–L214; `index.css` L343–L365 |

---

## 3. Chức năng này làm được gì

- **Tạo phòng bảo mật**: Sinh `roomId` ngẫu nhiên 8 ký tự, giữ nguyên nội dung bản nháp hiện tại, đẩy URL thành `?room=<roomId>`.
- **Vào phòng bằng mã hoặc link mời**: Người được mời bấm link (`?room=...&join=1`) hoặc nhập mã phòng + mật khẩu để đồng bộ toàn bộ tài liệu tức thì.
- **Đồng bộ văn bản & tiêu đề theo thời gian thực**: Nhiều người gõ đồng thời trên cùng một đoạn văn vẫn hội tụ chính xác; tiêu đề tài liệu và tiêu đề tab trình duyệt (`document.title`) tự cập nhật theo thời gian thực.
- **Con trỏ & danh sách trực tuyến**: Hiển thị số người online, vòng tròn avatar chữ cái đầu, con trỏ + vùng bôi đen kèm tên & màu riêng của từng người; cho phép bấm đổi tên hiển thị tức thì và tự đổi màu nếu trùng với người đang online.
- **Hủy chia sẻ / Rời phòng an toàn**:
  - Chủ phòng bấm **Huỷ chia sẻ** → phát tín hiệu đóng phòng, xóa sạch dữ liệu trên server, tự giữ lại nội dung thành bản nháp cục bộ.
  - Người tham gia nhận tín hiệu đóng phòng → tự động thoát về bản nháp trắng kèm thông báo Toast.

---

## 4. Cơ chế hoạt động

1. **Thiết lập 2 `Y.Doc`**:
   - Khi `viewState === 'SHARED'`, `useE2EESync` tạo `sharedDoc` mới và gán `sharedDoc.clientID = doc.clientID` để `CollaborationCursor` khớp chính xác vị trí con trỏ.
   - Mở `WebsocketProvider(VITE_WS_URL, roomId, sharedDoc)` kết nối tới server.
2. **Đồng bộ ban đầu (`p.on('sync')`)**:
   - Kiểm tra `roomMeta.get('closed')`: nếu `true`, tự thoát phòng.
   - Nếu `sharedArray` đã có dữ liệu: giải mã song song bằng `Promise.all`, gộp bằng `Y.mergeUpdates` và áp vào `doc` với `origin = 'remote'` (bật cờ `isApplyingRemote = true` để không gửi ngược lại mạng).
   - Nếu `sharedArray` trống và là Chủ phòng: đánh dấu `roomMeta.set('closed', false)`, nén toàn bộ `doc` hiện tại, mã hóa AES-GCM và đẩy lên `sharedArray`.
3. **Đồng bộ thời gian thực 2 chiều**:
   - **Cục bộ → Mạng (`doc.on('update')`)**: Bỏ qua `origin === 'remote'`, mã hóa gói `update` và `sharedArray.push([encrypted])`.
   - **Mạng → Cục bộ (`sharedArray.observe`)**: Đọc các phần tử `op.insert` mới từ máy khác, giải mã và `Y.applyUpdate(doc, decrypted, 'remote')`.
4. **Nén lịch sử (`compactHistory`)**:
   - Khi `sharedArray.length >= 50`, dùng cờ `isCompacting` tránh chạy chồng chéo, chụp `Y.encodeStateAsUpdate(doc)`, mã hóa thành 1 phần tử duy nhất rồi thay thế toàn bộ `sharedArray` trong 1 transaction.
5. **Awareness & Chống trùng màu**:
   - Mỗi tab lưu hồ sơ `{ id, name, color }` trong `sessionStorage` để reload không mất danh tính nhưng 2 tab cùng máy vẫn khác nhau.
   - Trong `handleAwarenessChange`, nếu người dùng mới vào chưa chỉnh sửa mà bị trùng màu với thành viên khác, hệ thống tự chọn màu chưa dùng qua `pickDistinctColor(...)` và cập nhật lại Awareness mà không ngắt WebSocket.
6. **Hủy phòng (`disconnectRoom`)**:
   - Chủ phòng thực hiện transaction đặt `roomMeta.set('closed', true)` và `sharedArray.delete(0, length)`. Mọi máy khách lắng nghe `roomMeta.observe` nhận được `closed === true` sẽ lập tức gọi `onStopShare(true)` để reset `Y.Doc` về trống.
