# Tài Liệu Kỹ Thuật & Giải Thích Chức Năng — E2EE Collaborative Docs (Group 14 - IT4409)

Thư mục `docs/` chứa toàn bộ tài liệu phân tích chi tiết các chức năng hiện có của dự án.

Mỗi file chức năng được trình bày thống nhất theo 4 phần:
1. **Kiến thức được sử dụng** *(nêu tên đầy đủ + ý chính, kèm liên kết sang file kiến thức chung)*
2. **Vị trí code của chức năng** *(đường dẫn file và phạm vi dòng code chính xác)*
3. **Chức năng này làm được gì** *(mô tả đầy đủ tính năng và trải nghiệm người dùng)*
4. **Cơ chế hoạt động** *(luồng dữ liệu và cách cài đặt kỹ thuật chi tiết)*

---

## Tài liệu kiến thức nền tảng chung

- [00-kien-thuc-nen-tang.md](./00-kien-thuc-nen-tang.md) — **Từ điển kiến thức nền tảng**: Giải thích chi tiết toàn bộ mật mã học (E2EE, PBKDF2, AES-GCM, JWK), CRDT/Yjs/WebSocket/Awareness, TipTap/ProseMirror, thuật toán tiếng Việt & Myers Diff, Web APIs, React/Vite và Backend MongoDB.

---

## Danh sách chi tiết từng chức năng

| STT | Chức năng | Tài liệu |
|---|---|---|
| 01 | Mã hóa đầu cuối E2EE (Zero-Knowledge), Quản lý khóa & Tự khôi phục phiên chủ phòng | [01-ma-hoa-e2ee-va-bao-mat.md](./01-ma-hoa-e2ee-va-bao-mat.md) |
| 02 | Cộng tác thời gian thực (CRDT), Con trỏ, Danh sách trực tuyến, Quản lý phòng & Nén lịch sử | [02-cong-tac-thoi-gian-thuc-va-quan-ly-phong.md](./02-cong-tac-thoi-gian-thuc-va-quan-ly-phong.md) |
| 03 | Phân quyền Chủ phòng khóa người xem & Chế độ chỉ đọc (Read-only) | [03-phan-quyen-va-che-do-chi-doc.md](./03-phan-quyen-va-che-do-chi-doc.md) |
| 04 | Lưu trữ nhiều bản nháp cục bộ & Ngăn kéo "Văn bản của tôi" | [04-quan-ly-ban-nhap-va-van-ban-cua-toi.md](./04-quan-ly-ban-nhap-va-van-ban-cua-toi.md) |
| 05 | Trình soạn thảo Rich Text (TipTap), Gạch đầu dòng thông minh & Xử lý Hình ảnh | [05-trinh-soan-thao-van-ban-va-dinh-dang.md](./05-trinh-soan-thao-van-ban-va-dinh-dang.md) |
| 06 | Tìm kiếm & Thay thế chuẩn hóa dấu thanh tiếng Việt | [06-tim-kiem-va-thay-the-tieng-viet.md](./06-tim-kiem-va-thay-the-tieng-viet.md) |
| 07 | Chat phòng mã hóa đầu cuối E2EE | [07-chat-phong-ma-hoa-e2ee.md](./07-chat-phong-ma-hoa-e2ee.md) |
| 08 | Lịch sử chỉnh sửa (Gom nhóm 5 phút, Lưu thời gian bản ghi & Tô màu theo người dùng) | [08-lich-su-chinh-sua.md](./08-lich-su-chinh-sua.md) |
| 09 | Xuất tài liệu (`.md`, `.html`, `.txt`) & Hệ thống thông báo (Toast) | [09-xuat-tai-lieu-va-thong-bao.md](./09-xuat-tai-lieu-va-thong-bao.md) |
| 10 | Backend Signaling Server, Lưu trữ MongoDB Atlas & Kiểm thử tự động | [10-backend-va-luu-tru-mongodb.md](./10-backend-va-luu-tru-mongodb.md) |
