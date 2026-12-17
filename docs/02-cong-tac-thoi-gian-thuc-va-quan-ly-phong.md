# 02. Cộng tác thời gian thực (CRDT), Định danh cố định theo trình duyệt, Quản lý phòng & Nén lịch sử

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **CRDT & Yjs (`Y.Doc`, `Y.Array`, `Y.Map`, `Y.Text`, `Y.XmlFragment`)**: Cấu trúc dữ liệu phân tán cho phép nhiều người cùng sửa và tự hội tụ không xung đột.
- **Kiến trúc 2 tầng `Y.Doc` (Dual-Doc E2EE Tunneling)**: Tách `doc` cục bộ (bản rõ) và `sharedDoc` mạng (chỉ chứa bản mã AES-GCM) để server không đọc được dữ liệu.
- **WebSocket & `y-websocket` (`WebsocketProvider`)**: Kênh truyền thông hai chiều độ trễ thấp theo từng phòng `roomId`, tự kết nối lại khi mất mạng.
- **Awareness Protocol & `CollaborationCursor`**: Đồng bộ trạng thái tạm thời gồm danh sách người trực tuyến, con trỏ nhấp nháy và vùng bôi đen kèm màu + tên.
- **Nén lịch sử cập nhật (History Compaction)**: Tự động gộp mảng `e2ee-updates` về 1 snapshot duy nhất khi đủ ngưỡng để tăng tốc tải phòng.
- **`localStorage` & Sự kiện `storage` giữa các tab**: Cố định 1 ID + tên + màu duy nhất gắn liền với mỗi trình duyệt và tự đồng bộ khi đổi tên giữa các tab.
- **Clipboard API & History API**: Sao chép mã/link mời và đổi URL phòng không tải lại trang.

---

## 2. Logic code

1. **Định danh cố định theo trình duyệt (`userProfile.js` + `Workspace.jsx`)**:
   - `loadOrCreateBrowserUser()` đọc khóa `e2ee_browser_user_v1` từ `localStorage`. Nếu chưa có, sinh 1 lần duy nhất `{ id: crypto.randomUUID(), name: "Thành viên #XXX", color }` rồi lưu cố định.
   - Khi đổi tên (`handleRenameUser`), ghi đè vào `localStorage`, đẩy sang Awareness & `CollaborationCursor`. Các tab khác cùng trình duyệt nhận sự kiện `window.addEventListener('storage', ...)` và tự cập nhật tên mới.
2. **Luồng đồng bộ 2 tầng trong `useE2EESync`**:
   - Khởi tạo `sharedDoc` (gán `sharedDoc.clientID = doc.clientID` để con trỏ khớp đúng vị trí), kết nối `WebsocketProvider(VITE_WS_URL, roomId, sharedDoc)`.
   - **Đồng bộ lần đầu (`p.on('sync')`)**: Nếu `roomMeta.get('closed') === true` thì thoát phòng. Nếu `sharedArray` đã có bản mã thì giải mã song song (`Promise.all`), gộp bằng `Y.mergeUpdates` và áp vào `doc` với `origin = 'remote'`. Nếu phòng mới và là chủ phòng thì nén `doc`, mã hóa và đẩy lên.
   - **Đồng bộ hai chiều**: `doc.on('update')` mã hóa thay đổi cục bộ đẩy vào `sharedArray`; `sharedArray.observe` giải mã gói từ mạng áp vào `doc`.
3. **Nén lịch sử (`compactHistory`)**:
   - Khi `sharedArray.length >= 50`, nén toàn bộ `doc` bằng `Y.encodeStateAsUpdate(doc)`, mã hóa thành 1 gói duy nhất rồi xóa hết mảng cũ và chèn gói snapshot vào trong 1 transaction.
4. **Awareness & Tự đổi màu tránh trùng**:
   - Trong `handleAwarenessChange`, lọc những người dùng khác trình duyệt (`u.clientId !== doc.clientID && u.id !== currentUserRef.current.id`). Nếu bị trùng màu và chưa chỉnh sửa trong phòng, tự gọi `pickDistinctColor` chọn màu chưa dùng.
5. **Hủy phòng / Rời phòng (`disconnectRoom`)**:
   - Chủ phòng đặt `roomMeta.set('closed', true)` và xóa sạch `sharedArray`, chờ 350ms cho gói tin gửi đi rồi giữ lại bản nháp cục bộ. Người xem nhận `roomMeta.observe` thấy `closed === true` lập tức reset về bản nháp trắng.

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Luồng mạng E2EE 2 tầng, Awareness, chống trùng màu, Compaction & hủy/rời phòng | `client/src/hooks/useE2EESync.js` | L14–L356 |
| Hồ sơ định danh cố định theo trình duyệt (`localStorage`) & chọn màu | `client/src/utils/userProfile.js` | L1–L76 |
| Danh sách 10 màu người dùng (`USER_COLORS`) | `client/src/constants/editorConstants.js` | L5–L16 |
| Đồng bộ `storage` giữa các tab, đồng bộ tiêu đề, đổi tên, copy mã/link, cấu hình TipTap `CollaborationCursor` | `client/src/components/Workspace.jsx` | L56–L192, L307–L423 |
| Thanh Header (trạng thái kết nối, trực tuyến, avatar, đổi tên, mã phòng, copy link, hủy/rời) | `client/src/components/WorkspaceHeader.jsx` | L23–L353 |
| Điều phối tạo phòng, vào phòng, hủy chia sẻ | `client/src/App.jsx` | L450–L601 |
| CSS con trỏ & nhãn tên cộng tác | `client/src/App.css`, `client/src/index.css` | `App.css` L187–L214; `index.css` L343–L365 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Đổi URL WebSocket server mặc định (khi chưa khai báo `.env`)**:
  - Sửa `import.meta.env.VITE_WS_URL || 'ws://localhost:1234'` tại `client/src/hooks/useE2EESync.js` (L75), hoặc tạo/sửa biến `VITE_WS_URL` trong `client/.env`.
- **Đổi ngưỡng nén lịch sử Compaction (hiện là 50 gói update)**:
  - Sửa số `50` tại 2 chỗ trong `client/src/hooks/useE2EESync.js` (L148 và L274).
- **Đổi thời gian chờ gửi tín hiệu đóng phòng trước khi ngắt kết nối (hiện là `350ms`)**:
  - Sửa `350` tại `client/src/hooks/useE2EESync.js` (L341).
- **Đổi bảng màu người dùng / thêm màu mới**:
  - Thêm hoặc sửa mã hex trong mảng `USER_COLORS` tại `client/src/constants/editorConstants.js` (L5–L16).
- **Đổi định dạng tên mặc định (hiện là `Thành viên #XXX`) hoặc thêm trường hồ sơ mới (VD: avatar URL, vai trò)**:
  - Sửa cấu trúc object `created` và điều kiện kiểm tra trong `loadOrCreateBrowserUser()` tại `client/src/utils/userProfile.js` (L44–L67), và cập nhật đồng bộ `handleStorageSync` tại `client/src/components/Workspace.jsx` (L72–L84).
- **Đổi nơi lưu định danh (VD: muốn mỗi tab 1 ID riêng thay vì cố định theo trình duyệt)**:
  - Đổi `localStorage` thành `sessionStorage` trong `client/src/utils/userProfile.js` (L46, L72).
- **Chỉnh khoảng nghỉ responsive trên thanh Header khi bật chia sẻ**:
  - Điều chỉnh các class breakpoint (`lg:`, `xl:`, `2xl:`) tại `client/src/components/WorkspaceHeader.jsx` (L59–L352).
- **Đổi giao diện đổi tên (hiện dùng `window.prompt` thành Modal riêng)**:
  - Thay hàm `handleRenameUser` tại `client/src/components/Workspace.jsx` (L411–L420).
