# Tài Liệu Kỹ Thuật & Hướng Dẫn Chỉnh Sửa — E2EE Collaborative Docs (Group 14 - IT4409)

Thư mục `docs/` tổng hợp tài liệu phân tích chi tiết cho từng chức năng hiện có của dự án.

Mỗi file chức năng đều gồm đầy đủ 4 phần cố định:
1. **Các kiến thức được sử dụng** *(tên + mô tả ngắn gọn, dẫn chiếu sang file kiến thức chi tiết)*
2. **Logic code** *(luồng xử lý và cơ chế cài đặt)*
3. **Vị trí code** *(file và khoảng dòng code chính xác)*
4. **Nếu muốn sửa thông số, thêm thông số hoặc thay đổi hành vi** *(chỉ rõ từng file & dòng cần sửa cho từng nhu cầu mở rộng)*

---

## Danh sách các file chức năng

| STT | Chức năng | File tài liệu |
|---|---|---|
| 01 | Mã hóa đầu cuối E2EE, Quản lý khóa & Tự khôi phục phiên chủ phòng | [01-ma-hoa-e2ee-va-bao-mat.md](./01-ma-hoa-e2ee-va-bao-mat.md) |
| 02 | Cộng tác thời gian thực (CRDT), Định danh cố định theo trình duyệt, Quản lý phòng & Nén lịch sử | [02-cong-tac-thoi-gian-thuc-va-quan-ly-phong.md](./02-cong-tac-thoi-gian-thuc-va-quan-ly-phong.md) |
| 03 | Phân quyền Chủ phòng khóa người xem & Chế độ chỉ đọc (Read-only) | [03-phan-quyen-va-che-do-chi-doc.md](./03-phan-quyen-va-che-do-chi-doc.md) |
| 04 | Lưu trữ nhiều bản nháp cục bộ & Ngăn kéo "Văn bản của tôi" | [04-quan-ly-ban-nhap-va-van-ban-cua-toi.md](./04-quan-ly-ban-nhap-va-van-ban-cua-toi.md) |
| 05 | Trình soạn thảo Rich Text (TipTap), Gạch đầu dòng thông minh & Xử lý Hình ảnh | [05-trinh-soan-thao-van-ban-va-dinh-dang.md](./05-trinh-soan-thao-van-ban-va-dinh-dang.md) |
| 06 | Tìm kiếm & Thay thế chuẩn hóa dấu thanh tiếng Việt | [06-tim-kiem-va-thay-the-tieng-viet.md](./06-tim-kiem-va-thay-the-tieng-viet.md) |
| 07 | Chat phòng mã hóa đầu cuối E2EE | [07-chat-phong-ma-hoa-e2ee.md](./07-chat-phong-ma-hoa-e2ee.md) |
| 08 | Lịch sử chỉnh sửa (Gom nhóm 5 phút, Lưu thời gian & Tô màu theo người dùng) | [08-lich-su-chinh-sua.md](./08-lich-su-chinh-sua.md) |
| 09 | Xuất tài liệu (`.md`, `.html`, `.txt`) & Hệ thống thông báo (Toast) | [09-xuat-tai-lieu-va-thong-bao.md](./09-xuat-tai-lieu-va-thong-bao.md) |
| 10 | Backend WebSocket Signaling Server, Lưu trữ MongoDB Atlas & Kiểm thử tự động | [10-backend-va-luu-tru-mongodb.md](./10-backend-va-luu-tru-mongodb.md) |

---

## Tài liệu kiến thức chi tiết (Dùng chung cho toàn bộ project)

- [kien-thuc-chi-tiet.md](./kien-thuc-chi-tiet.md) — Giải thích chi tiết toàn bộ kiến thức, thuật toán, giao thức, Web APIs, React/Vite và Backend MongoDB đã được nêu ngắn gọn trong 10 file chức năng ở trên.
