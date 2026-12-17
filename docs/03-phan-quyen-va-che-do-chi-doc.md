# 03. Phân quyền Chủ phòng khóa người xem & Chế độ chỉ đọc (Read-only)

## 1. Các kiến thức được sử dụng

> Xem giải thích chi tiết từng kiến thức tại [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md).

- **Yjs `Y.Map('docConfig')` & Transaction Origin (`'doc-config'`)**: Đồng bộ cờ cấu hình `lockedForViewers` qua kênh E2EE mà không làm phát sinh bản ghi lịch sử chỉnh sửa giả.
- **TipTap `editor.setEditable(boolean)`**: Bật/tắt thuộc tính `contenteditable` của ProseMirror ngay lập tức.
- **Phòng thủ nhiều lớp (Defense-in-Depth: tầng UI + tầng mạng)**: Vừa khóa giao diện soạn thảo vừa chặn gửi bản cập nhật văn bản ở tầng đồng bộ mạng.
- **`URLSearchParams` & `window.history.replaceState`**: Đọc/ghi tham số `?mode=readonly` hoặc `?mode=view` trên URL mà không reload trang.

---

## 2. Logic code

1. **Xác định quyền hiệu lực (`Workspace.jsx`)**:
   - `isEnforcedByOwner = !isCreator && viewState === 'SHARED' && isLockedForViewers` (người xem bị chủ phòng ép chỉ đọc).
   - `effectiveReadOnly = isEnforcedByOwner || isLocalReadOnly` (chỉ đọc do chủ phòng khóa hoặc tự khóa cá nhân).
2. **Đồng bộ cờ khóa từ Chủ phòng**:
   - Chủ phòng bấm **Khóa người xem** → `handleToggleLockForViewers` chạy `doc.transact(() => docConfig.set('lockedForViewers', !isLockedForViewers), 'doc-config')`.
   - Mọi máy khách quan sát `docConfig.observe` sẽ tự cập nhật `isLockedForViewers`.
3. **Thực thi khóa ở 2 lớp**:
   - **Tầng UI**: `editor.setEditable(!effectiveReadOnly)`; ô tiêu đề đặt `readOnly={effectiveReadOnly}`; `handleDrop`/`handlePaste` từ chối khi `!view.editable`; `EditorToolbar` ẩn thanh định dạng và hiện banner chỉ đọc; `SearchReplaceBar` ẩn cụm Thay thế; `EditHistoryView` ẩn nút Khôi phục.
   - **Tầng mạng (`useE2EESync.js`)**: Trong `handleLocalUpdate`, kiểm tra `if (origin !== 'chat-message' && !isCreator && docConfig.get('lockedForViewers')) return;` → chặn mọi update văn bản từ người xem, nhưng vẫn cho phép gửi tin nhắn chat (`origin === 'chat-message'`).
4. **Chế độ tự khóa bàn phím cá nhân (`toggleLocalReadOnly`)**:
   - Nếu đang bị chủ phòng khóa (`isEnforcedByOwner === true`) thì không cho tự mở.
   - Khi bật/tắt, tự thêm hoặc xóa `?mode=readonly` trên URL; hàm `handleCopyLink` tự đính kèm `mode=readonly` nếu người copy đang ở chế độ chỉ đọc.

---

## 3. Vị trí code

| Thành phần | File | Dòng |
|---|---|---|
| Đọc tham số `?mode=readonly` / `?mode=view` lúc khởi động | `client/src/utils/hostStorage.js` | L130–L135 |
| Tính quyền, đồng bộ `docConfig`, `handleToggleLockForViewers`, `toggleLocalReadOnly`, gắn `mode=readonly` vào link | `client/src/components/Workspace.jsx` | L85–L87, L250–L254, L277–L287, L356–L374, L395–L403 |
| Chặn gửi update văn bản của người xem bị khóa ở tầng mạng | `client/src/hooks/useE2EESync.js` | L260–L268 |
| Banner chỉ đọc & nút **Khóa người xem** / **Chỉ đọc** | `client/src/components/EditorToolbar.jsx` | L61–L129, L654–L690 |
| Khóa ô tiêu đề & huy hiệu trạng thái khóa trên Header | `client/src/components/WorkspaceHeader.jsx` | L82–L98, L138–L151 |
| CSS con trỏ & outline khi `contenteditable="false"` | `client/src/App.css`, `client/src/index.css` | `App.css` L286–L293; `index.css` L318–L325 |

---

## 4. Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi

- **Chặn luôn cả Chat khi chủ phòng khóa người xem**:
  - Bỏ điều kiện `origin !== 'chat-message'` tại `client/src/hooks/useE2EESync.js` (L264), đồng thời truyền `isReadOnly={isEnforcedByOwner}` vào `RoomChatPanel` để ẩn/khóa ô nhập chat trong `client/src/components/RoomChatPanel.jsx` (L114–L133).
- **Mặc định khóa người xem ngay khi Chủ phòng vừa tạo phòng chia sẻ**:
  - Đặt `doc.getMap('docConfig').set('lockedForViewers', true)` trong `handleCreateShare` tại `client/src/App.jsx` (L450–L493).
- **Thêm quyền chi tiết hơn (VD: cho phép bình luận, cho phép tải về / cấm xuất file đối với người xem)**:
  - Lưu thêm khóa mới trong `doc.getMap('docConfig')` (VD: `allowExport: false`), lắng nghe thêm trong `useEffect` của `Workspace.jsx` (L277–L287) và truyền xuống `WorkspaceHeader.jsx` để ẩn nút Xuất file.
- **Thêm tham số URL mới kích hoạt chỉ đọc (ngoài `readonly` và `view`)**:
  - Cập nhật điều kiện `initialReadOnly` tại `client/src/utils/hostStorage.js` (L133–L134).
- **Cho phép giữ lại nút Xuất hoặc Lịch sử ở dạng khác khi bị khóa**:
  - Điều chỉnh banner chỉ đọc tại `client/src/components/EditorToolbar.jsx` (L61–L129).
