# 07. Chat phòng mã hóa đầu cuối E2EE

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **Yjs `Y.Array('room-chat')` & Transaction Origin (`'chat-message'`)**: Lưu trữ tin nhắn ngay bên trong `Y.Doc` tài liệu và gắn nhãn `'chat-message'` để tách biệt khỏi thao tác sửa nội dung văn bản.
- **Kiến trúc 2 tầng Y.Doc + AES-256-GCM**: Tin nhắn tự động được mã hóa đầu cuối cùng khóa phòng trước khi gửi lên server.
- **Yjs `ArrayEvent.changes.delta`**: Đếm số tin nhắn mới từ người khác khi khung chat đang đóng để hiện chấm đỏ số tin chưa đọc.
- **Định danh cố định `currentUser.id` (`senderUserId`)**: Giữ nguyên nhận diện tin nhắn của bản thân ("Bạn") ở phía bên phải ngay cả sau khi tải lại trang.
- **React `useRef` & `scrollIntoView`**: Tự cuộn xuống cuối khung chat khi có tin mới và đọc trạng thái đóng/mở khung chat mà không phải đăng ký lại listener.

---

## 2. Logic code

1. **Gửi tin nhắn (`handleSendChatMessage` trong `Workspace.jsx`)**:
   - Đóng gói đối tượng tin nhắn `{ id: crypto.randomUUID(), senderId: doc.clientID, senderUserId: currentUser.id, senderName: currentUser.name, senderColor: currentUser.color, text, timestamp: Date.now() }`.
   - Đẩy vào `doc.getArray('room-chat')` trong `doc.transact(..., 'chat-message')`.
2. **Cách ly luồng đồng bộ & lịch sử**:
   - `useE2EESync` thấy `origin === 'chat-message'` → vẫn cho phép mã hóa gửi lên mạng ngay cả khi người xem bị chủ phòng khóa quyền sửa văn bản.
   - `useEditHistory` thấy `origin === 'chat-message'` → bỏ qua để không tạo bản ghi lịch sử chỉnh sửa văn bản.
3. **Nhận tin, đếm chưa đọc & nhận diện tin của mình**:
   - `yChat.observe` cập nhật `chatMessages`. Nếu `!event.transaction.local && !isChatOpenRef.current`, cộng tổng độ dài `op.insert` trong `event.changes.delta` vào `unreadChatCount`.
   - `RoomChatPanel` xác định `isMine = msg.senderUserId ? msg.senderUserId === currentUserId : msg.senderId === currentClientId` (tương thích ngược với tin cũ).
4. **Tự xóa khi kết thúc chia sẻ**:
   - Khi chủ phòng bấm **Huỷ chia sẻ** (`handleStopShare(false)` trong `App.jsx`), xóa toàn bộ `yChat.delete(0, yChat.length)` trước khi lưu lại bản nháp cục bộ.

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Giao diện khung Chat (`RoomChatPanel`) | `client/src/components/RoomChatPanel.jsx` | L1–L138 |
| Quan sát `room-chat`, đếm chưa đọc, `handleSendChatMessage` & gắn `RoomChatPanel` | `client/src/components/Workspace.jsx` | L289–L306, L334–L354, L582–L592 |
| Cho phép gửi tin chat khi người xem bị khóa sửa văn bản | `client/src/hooks/useE2EESync.js` | L260–L268 |
| Bỏ qua tin chat không ghi vào lịch sử chỉnh sửa | `client/src/hooks/useEditHistory.js` | L126–L134 |
| Nút **Chat** kèm huy hiệu chưa đọc (`9+`) trên Header | `client/src/components/WorkspaceHeader.jsx` | L296–L314 |
| Xóa toàn bộ lịch sử chat khi chủ phòng hủy chia sẻ | `client/src/App.jsx` | L555–L563 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Đổi giới hạn độ dài mỗi tin nhắn (hiện là `1000` ký tự)**:
  - Sửa thuộc tính `maxLength={1000}` tại `client/src/components/RoomChatPanel.jsx` (L123).
- **Giới hạn số lượng tin nhắn lưu giữ tối đa trong phòng (tránh đầy bộ nhớ nếu chat quá nhiều)**:
  - Thêm đoạn kiểm tra `if (yChat.length > 200) yChat.delete(0, yChat.length - 200);` ngay sau `yChat.push([...])` trong `handleSendChatMessage` tại `client/src/components/Workspace.jsx` (L339–L351).
- **Thêm trường dữ liệu cho tin nhắn (VD: `replyTo`, `reactions`, tệp đính kèm, cờ `isEdited`)**:
  - Bổ sung trường vào object trong `handleSendChatMessage` (`client/src/components/Workspace.jsx` L341–L349) và hiển thị tương ứng trong vòng lặp `messages.map(...)` tại `client/src/components/RoomChatPanel.jsx` (L76–L110).
- **Giữ lại lịch sử chat trong bản nháp khi chủ phòng bấm Huỷ chia sẻ (thay vì tự xóa)**:
  - Xóa hoặc comment đoạn `yChat.delete(0, yChat.length)` tại `client/src/App.jsx` (L556–L562).
- **Đổi chiều rộng khung Chat trên desktop (hiện là `md:w-80 lg:w-96`)**:
  - Sửa class chiều rộng thẻ `<aside>` tại `client/src/components/RoomChatPanel.jsx` (L47).
- **Đổi ngưỡng hiển thị badge chưa đọc (hiện là `9+`)**:
  - Sửa `unreadChatCount > 9 ? '9+' : unreadChatCount` tại `client/src/components/WorkspaceHeader.jsx` (L309–L311).
