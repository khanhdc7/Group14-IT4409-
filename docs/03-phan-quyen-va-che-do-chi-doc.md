# Chức năng 03: Phân quyền Chủ phòng khóa người xem & Chế độ chỉ đọc (Read-only)

## 1. Kiến thức được sử dụng

> Xem giải thích đầy đủ từng khái niệm tại [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md).

- **Yjs `Y.Map` đồng bộ trạng thái cấu hình** ([chi tiết](./00-kien-thuc-nen-tang.md#21-crdt-conflict-free-replicated-data-type--yjs)): Lưu cờ `lockedForViewers` trong `doc.getMap('docConfig')` để đồng bộ quyền chỉ đọc E2EE tức thì tới toàn bộ thành viên.
- **Yjs Transaction Origin (`'doc-config'`)** ([chi tiết](./00-kien-thuc-nen-tang.md#21-crdt-conflict-free-replicated-data-type--yjs)): Gắn nhãn riêng cho thao tác bật/tắt khóa để không bị ghi nhầm thành một lần chỉnh sửa nội dung trong lịch sử.
- **TipTap `editor.setEditable(boolean)`** ([chi tiết](./00-kien-thuc-nen-tang.md#31-prosemirror--tiptap-architecture)): Khóa/mở khả năng chỉnh sửa DOM `contenteditable` ngay lập tức mà không cần khởi tạo lại editor.
- **URL Query Parameters & History API (`?mode=readonly` / `?mode=view`)** ([chi tiết](./00-kien-thuc-nen-tang.md#55-history-api--urlsearchparams)): Hỗ trợ mở trực tiếp chế độ chỉ đọc qua link mời và đồng bộ trạng thái trên thanh địa chỉ.
- **Defense-in-Depth (Chặn ở cả tầng UI và tầng mạng)** ([chi tiết](./00-kien-thuc-nen-tang.md#22-kiến-trúc-2-tầng-ydoc-dual-doc-e2ee-tunneling)): Ngoài khóa giao diện, còn chặn gửi gói `update` văn bản ở tầng đồng bộ mạng khi người xem bị khóa.

---

## 2. Vị trí code của chức năng

| Thành phần | File | Phạm vi dòng |
|---|---|---|
| Đọc tham số `?mode=readonly` / `?mode=view` khi khởi động | `client/src/utils/hostStorage.js` | L130–L135 |
| Tính `isEnforcedByOwner`, `effectiveReadOnly`, đồng bộ `docConfig`, hàm toggle khóa/chỉ đọc | `client/src/components/Workspace.jsx` | L60–L62, L229–L233, L256–L266, L334–L352 |
| Chặn gửi update văn bản của người xem bị khóa ở tầng mạng (vẫn cho phép gửi chat) | `client/src/hooks/useE2EESync.js` | L258–L266 |
| Banner chỉ đọc (bị chủ phòng khóa / tự khóa cá nhân), nút **Khóa người xem** & **Chỉ đọc** | `client/src/components/EditorToolbar.jsx` | L61–L129, L654–L690 |
| Khóa ô nhập tiêu đề, huy hiệu trạng thái khóa & tự gắn `mode=readonly` vào link mời | `client/src/components/WorkspaceHeader.jsx`, `client/src/components/Workspace.jsx` | `WorkspaceHeader.jsx` L82–L98, L138–L151; `Workspace.jsx` L373–L381 |
| CSS cho trạng thái `contenteditable="false"` | `client/src/App.css`, `client/src/index.css` | `App.css` L286–L293; `index.css` L318–L325 |

---

## 3. Chức năng này làm được gì

- **Chủ phòng khóa quyền sửa của người xem (Enforced Read-only)**:
  - Trong phòng `SHARED`, chủ phòng có nút **Khóa người xem / Đang khóa người xem** trên thanh công cụ.
  - Khi bật khóa: chủ phòng vẫn soạn thảo bình thường; toàn bộ người xem lập tức chuyển sang chế độ **Chỉ xem (View-only)**, ẩn thanh định dạng (chỉ giữ nút Tìm kiếm), khóa sửa tiêu đề, ẩn cụm Thay thế trong Search & Replace và ẩn nút Khôi phục lịch sử.
  - Người xem bị khóa **không thể tự mở lại chỉnh sửa**, nhưng vẫn có thể nhắn tin trong khung Chat phòng.
- **Chế độ tự khóa bàn phím cá nhân (Local Read-only)**:
  - Bất kỳ người dùng nào cũng có thể bấm **Chỉ đọc** để tránh vô tình gõ nhầm khi đọc tài liệu, rồi bấm **Bật chỉnh sửa** để quay lại bình thường.
  - Hỗ trợ mở link có sẵn `?mode=readonly` hoặc `?mode=view`; nếu bấm **Copy link** khi đang bật chỉ đọc, link mời sẽ tự động đính kèm `mode=readonly`.

---

## 4. Cơ chế hoạt động

1. **Tổng hợp trạng thái quyền**:
   - `isEnforcedByOwner = !isCreator && viewState === 'SHARED' && isLockedForViewers`
   - `effectiveReadOnly = isEnforcedByOwner || isLocalReadOnly`
2. **Đồng bộ khóa từ Chủ phòng**:
   - Khi chủ phòng bấm nút khóa, `handleToggleLockForViewers` thực thi `doc.transact(() => docConfig.set('lockedForViewers', nextVal), 'doc-config')`.
   - Update này được mã hóa E2EE gửi sang tất cả thành viên; `docConfig.observe` trên máy khách tự cập nhật `isLockedForViewers`.
3. **Thực thi 2 lớp bảo vệ**:
   - **Lớp UI**: `useEffect` gọi `editor.setEditable(!effectiveReadOnly)`; `handleDrop` / `handlePaste` kiểm tra `if (!view.editable) return false`; ô tiêu đề gắn `readOnly={effectiveReadOnly}`; `EditorToolbar` render thanh banner chỉ đọc thay cho bộ nút định dạng.
   - **Lớp Mạng**: Trong `useE2EESync.js` (`handleLocalUpdate`), kiểm tra `if (origin !== 'chat-message' && !isCreator && docConfig.get('lockedForViewers')) return;`. Nhờ vậy kể cả khi người xem cố can thiệp DOM/Console, mọi thay đổi văn bản đều bị chặn không mã hóa đẩy lên phòng, trong khi tin nhắn chat (`origin === 'chat-message'`) vẫn đi qua bình thường.
4. **Đồng bộ URL cá nhân**:
   - `toggleLocalReadOnly` kiểm tra `if (isEnforcedByOwner) return;` rồi cập nhật tham số `mode=readonly` trên URL qua `window.history.replaceState`.
