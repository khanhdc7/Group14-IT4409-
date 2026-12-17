# Chức năng 07: Chat phòng mã hóa đầu cuối E2EE

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **Yjs `Y.Array('room-chat')` & Transaction Origin (`'chat-message'`)** ([chi tiết](./00-kien-thuc-nen-tang.md#21-crdt-conflict-free-replicated-data-type--yjs)): Lưu trữ và đồng bộ danh sách tin nhắn ngay trong `Y.Doc` tài liệu; gắn nhãn `'chat-message'` để tách biệt khỏi thao tác sửa văn bản.
- **Kiến trúc 2 tầng Y.Doc & AES-256-GCM** ([chi tiết](./00-kien-thuc-nen-tang.md#22-kiến-trúc-2-tầng-ydoc-dual-doc-e2ee-tunneling)): Mọi tin nhắn chat tự động được mã hóa đầu cuối bằng chính khóa AES của phòng trước khi rời khỏi trình duyệt.
- **Yjs `ArrayEvent.changes.delta`** ([chi tiết](./00-kien-thuc-nen-tang.md#21-crdt-conflict-free-replicated-data-type--yjs)): Đếm chính xác số tin nhắn mới đến từ người khác (`!event.transaction.local`) để hiện huy hiệu số tin chưa đọc.
- **React `useRef` & `scrollIntoView`** ([chi tiết](./00-kien-thuc-nen-tang.md#61-react-19-hooks--custom-hooks)): Tự cuộn xuống tin nhắn mới nhất khi mở khung chat và theo dõi trạng thái đóng/mở khung chat (`isChatOpenRef`) bên trong listener Yjs.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Giao diện khung Chat bên phải (`RoomChatPanel`) | `client/src/components/RoomChatPanel.jsx` | L1–L135 |
| Lắng nghe `doc.getArray('room-chat')`, đếm tin chưa đọc & hàm gửi tin `handleSendChatMessage` | `client/src/components/Workspace.jsx` | L268–L285, L313–L332, L553–L561 |
| Cho phép gửi tin nhắn chat kể cả khi người xem bị chủ phòng khóa sửa văn bản | `client/src/hooks/useE2EESync.js` | L261–L266 |
| Bỏ qua tin nhắn chat không ghi vào lịch sử chỉnh sửa văn bản | `client/src/hooks/useEditHistory.js` | L126–L134 |
| Nút **Chat** kèm chấm đỏ số tin chưa đọc (`9+`) trên thanh Header | `client/src/components/WorkspaceHeader.jsx` | L296–L314 |
| Tự động xóa sạch toàn bộ lịch sử chat khi chủ phòng bấm **Huỷ chia sẻ** | `client/src/App.jsx` | L555–L563 |

---

## 3. Chức năng này làm được gì

- **Trao đổi thời gian thực song song khi soạn thảo**: Khung chat gắn cố định ở cạnh phải (trên desktop không che nội dung văn bản; trên màn hình nhỏ mở dạng slide-over có nền mờ).
- **Mã hóa đầu cuối E2EE**: Tin nhắn dùng chung khóa AES-GCM của phòng, server không đọc được nội dung trao đổi.
- **Nhận diện người gửi trực quan**: Tin nhắn của mình căn phải (nền xanh dương), tin nhắn người khác căn trái kèm chấm màu trùng màu con trỏ, tên hiển thị và mốc giờ `HH:mm`.
- **Thông báo tin nhắn chưa đọc**: Khi đóng khung chat, tin nhắn từ người khác làm tăng huy hiệu số màu đỏ trên nút **Chat** (hiển thị tối đa `9+`), tự xóa số chưa đọc khi mở khung chat.
- **Hoạt động kể cả khi chỉ đọc**: Người xem bị chủ phòng khóa quyền sửa văn bản vẫn có thể nhắn tin trao đổi bình thường.
- **Tự hủy khi kết thúc phiên chia sẻ**: Khi chủ phòng bấm **Huỷ chia sẻ**, toàn bộ lịch sử chat trong `room-chat` bị xóa sạch khỏi bản nháp giữ lại.

---

## 4. Cơ chế hoạt động

1. **Gửi tin nhắn (`handleSendChatMessage`)**:
   - Tạo đối tượng tin nhắn `{ id: crypto.randomUUID(), senderId: doc.clientID, senderName, senderColor, text, timestamp: Date.now() }` (giới hạn tối đa 1.000 ký tự).
   - Đẩy vào `doc.getArray('room-chat')` trong `doc.transact(..., 'chat-message')`.
2. **Đồng bộ mã hóa & Cách ly với các chức năng khác**:
   - `useE2EESync` nhận sự kiện `doc.on('update', update, origin)` với `origin === 'chat-message'` → bỏ qua kiểm tra khóa chỉ đọc, mã hóa AES-GCM và gửi vào `sharedArray`.
   - `useEditHistory` nhận `origin === 'chat-message'` → bỏ qua để không tạo bản ghi lịch sử chỉnh sửa văn bản giả.
3. **Nhận tin & Đếm chưa đọc (`yChat.observe`)**:
   - Cập nhật state `chatMessages = yChat.toArray()`.
   - Nếu `!event.transaction.local` (tin từ người khác) và `!isChatOpenRef.current` (đang đóng khung chat), cộng số phần tử trong các phép `op.insert` của `event.changes.delta` vào `unreadChatCount`.
4. **Dọn dẹp khi đóng phòng**:
   - Trong `handleStopShare(false)` (`App.jsx` L556–L562), thực thi `yChat.delete(0, yChat.length)` trước khi lưu bản nháp xuống `localStorage`.
