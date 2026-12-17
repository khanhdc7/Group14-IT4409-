# E2EE Collaborative Docs — Nhóm 14 (IT4409)

Ứng dụng soạn thảo văn bản cộng tác thời gian thực tích hợp **mã hóa đầu cuối Zero-Knowledge (End-to-End Encryption)**, cho phép nhiều người cùng chỉnh sửa tài liệu đồng thời mà máy chủ trung gian không bao giờ nắm giữ mật khẩu hay đọc được nội dung bản rõ.

- **Bản triển khai chính thức (Live Demo)**: https://group14-it4409.web.app/
- **Môn học**: Công nghệ Web và Dịch vụ trực tuyến (`IT4409`) — Nhóm 14
- **Tài liệu kỹ thuật chi tiết**: Xem thư mục [`docs/`](./docs/README.md)

---

<<<<<<< HEAD
## Kiến trúc hệ thống
=======
Chức năng:
      - Chat trong phòng
      - Lịch sử chỉnh sửa
      - Tách file
>>>>>>> 13f63c0f4a04cfa3365505060c623dab99fd1423

Hệ thống áp dụng mô hình **2 tầng `Y.Doc` (Dual-Doc E2EE Tunneling)**: toàn bộ nội dung văn bản, tiêu đề, cấu hình quyền, tin nhắn chat và lịch sử chỉnh sửa được xử lý ở `Y.Doc` cục bộ, sau đó mã hóa **AES-256-GCM** (khóa dẫn xuất từ mật khẩu bằng **PBKDF2 100.000 vòng + Salt theo mã phòng**) trước khi đồng bộ qua `y-websocket` và lưu xuống **MongoDB Atlas**.

```mermaid
flowchart LR
    subgraph ClientA["Trình duyệt A (Client)"]
        EditorA["TipTap Editor + Chat + Lịch sử"]
        DocA["Local Y.Doc (Plaintext)"]
        CryptoA["Web Crypto (PBKDF2 + AES-256-GCM)"]
        SharedA["Shared Y.Doc (Ciphertext)"]
        EditorA <--> DocA <--> CryptoA <--> SharedA
    end

    subgraph Server["Backend (Render)"]
        WS["Node.js WebSocket Server (y-websocket)"]
        DB[("MongoDB Atlas (e2ee-documents)")]
        WS <--> DB
    end

    subgraph ClientB["Trình duyệt B (Client)"]
        SharedB["Shared Y.Doc (Ciphertext)"]
        CryptoB["Web Crypto (PBKDF2 + AES-256-GCM)"]
        DocB["Local Y.Doc (Plaintext)"]
        EditorB["TipTap Editor + Chat + Lịch sử"]
        SharedB <--> CryptoB <--> DocB <--> EditorB
    end

    SharedA <== "WSS (Chỉ bản mã)" ==> WS <== "WSS (Chỉ bản mã)" ==> SharedB
```

---

## Tính năng nổi bật


### Bảo mật & Mã hóa đầu cuối (E2EE)
- **Zero-Knowledge AES-256-GCM + PBKDF2**: Dẫn xuất khóa 256-bit từ mật khẩu (tối thiểu 6 ký tự, 100.000 vòng SHA-256, salt gắn theo `roomId`), mỗi gói cập nhật dùng IV 12 byte ngẫu nhiên.
- **Xác thực toàn vẹn & Chống dò mã**: Phát hiện tức thì sai mật khẩu hoặc bản mã bị chỉnh sửa dù chỉ 1 bit nhờ thẻ xác thực GCM 128-bit.
- **Tự khôi phục phiên Chủ phòng**: Lưu khóa JWK riêng cho chủ phòng để tải lại trang không cần nhập lại mật khẩu; link khách mời (`?join=1`) luôn tách biệt vai trò cộng tác.

### Cộng tác thời gian thực & Quản lý phòng
- **Đồng bộ CRDT không xung đột (Yjs)**: Nhiều người chỉnh sửa đồng thời nội dung và tiêu đề tài liệu, tự động hội tụ chính xác.
- **Con trỏ, vùng bôi đen & Định danh cố định**: Hiển thị danh sách người trực tuyến, con trỏ nhấp nháy kèm tên và màu riêng; cố định ID + tên hiển thị theo trình duyệt (`localStorage`), tự đồng bộ khi đổi tên giữa các tab và tự tránh trùng màu.
- **Tạo / Vào / Hủy phòng an toàn**: Copy nhanh mã phòng & link mời; khi chủ phòng bấm **Huỷ chia sẻ**, dữ liệu trên server bị xóa sạch và mọi thành viên khác tự động thoát về trang trống.
- **Nén lịch sử cập nhật (Compaction)**: Tự động gộp mảng cập nhật mã hóa về 1 snapshot duy nhất khi đạt 50 gói tin để tối ưu tốc độ tải phòng.

### Phân quyền & Quản lý tài liệu
- **Chủ phòng khóa người xem (Enforced Read-only)**: Khóa quyền chỉnh sửa của toàn bộ người xem ở cả tầng giao diện lẫn tầng mạng (vẫn cho phép nhắn tin Chat).
- **Chế độ chỉ đọc cá nhân**: Tự khóa bàn phím khi đọc tài liệu và hỗ trợ chia sẻ link kèm `?mode=readonly`.
- **Quản lý nhiều bản nháp ("Văn bản của tôi")**: Lưu tự động nhiều bản nháp ngoại tuyến vào `localStorage`, hỗ trợ tìm kiếm, lọc theo `Tất cả / Bản nháp / Chia sẻ`, chuyển nhanh và xóa có xác nhận.

### Trình soạn thảo, Chat & Lịch sử chỉnh sửa
- **Soạn thảo Rich Text (TipTap 2)**: Undo/Redo, In đậm, In nghiêng, Gạch chân, Gạch ngang, H1/H2, Blockquote, Code Block, 5 phông chữ, 10 cỡ chữ, bảng màu chữ + Color Picker, đếm từ và ký tự theo thời gian thực.
- **Gạch đầu dòng thông minh (`SmartBullet`)**: 11 kiểu danh sách (`-`, `+`, `*`, `•`, `1.`, `a.`, `A.`, `I.`...), tự tăng thứ tự và căn thẳng lề khi nhấn `Enter`, thụt/lùi bằng `Tab` / `Shift+Tab`.
- **Chèn & chỉnh sửa Hình ảnh (`CustomImage`)**: Tải từ máy, dán URL, kéo thả trực tiếp vào vị trí bất kỳ, dán từ clipboard (`Ctrl+V`), tự nén ảnh lớn bằng `<canvas>`, hỗ trợ căn lề và chỉnh kích thước (`25%`–`100%`).
- **Tìm kiếm & Thay thế tiếng Việt (`Ctrl+F`)**: Chuẩn hóa NFC/NFD và vị trí dấu thanh tiếng Việt (`Hóa` ↔ `Hoá`, `Thủy` ↔ `Thuỷ`), highlight thời gian thực, hỗ trợ phân biệt HOA/thường và thay thế giữ nguyên định dạng.
- **Chat phòng mã hóa E2EE**: Trao đổi thời gian thực gắn cạnh phải, đếm số tin chưa đọc và tự dọn sạch khi hủy chia sẻ.
- **Lịch sử chỉnh sửa (Edit History)**: Gom các lần chỉnh sửa cách nhau **tối đa 5 phút** vào 1 bản ghi, lưu rõ thời gian bản ghi, tô màu từng đoạn thêm/xóa (kể cả tiêu đề và hình ảnh) theo từng người dùng, hỗ trợ lọc theo tác giả và khôi phục phiên bản cũ.
- **Xuất tài liệu cục bộ**: Tải xuống trực tiếp dưới 3 định dạng `.md`, `.html`, `.txt` ngay trên trình duyệt.

---

## Công nghệ sử dụng

| Tầng | Công nghệ chính |
|---|---|
| **Frontend** | React 19, Vite 8, TipTap 2 (ProseMirror), Yjs, `y-websocket`, Tailwind CSS, `lucide-react`, Web Crypto API |
| **Backend** | Node.js, `ws`, `y-websocket`, `y-mongodb-provider`, MongoDB Atlas, `dotenv` |
| **Kiểm thử** | Node.js Test Runner (`node:test`, `node:assert/strict`), ESLint |
| **Triển khai** | Firebase Hosting (Frontend SPA) + Render (Backend WebSocket Server) |

---

## Cấu trúc dự án

```text
Group14-IT4409-/
├── client/                         # Ứng dụng Frontend (React + Vite)
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── App.jsx                 # Điều hướng trạng thái gốc & vòng đời văn bản
│       ├── App.css / index.css     # Style ProseMirror, con trỏ, search & diff lịch sử
│       ├── constants/              # Bảng màu, phông chữ, cỡ chữ, kiểu gạch đầu dòng
│       ├── extensions/             # Custom TipTap extensions (Formatting, SmartBullet, SearchHighlight)
│       ├── hooks/                  # Custom hooks (useE2EESync, useEditHistory)
│       ├── utils/                  # E2EE crypto, hostStorage, documentExport, userProfile
│       │   └── editHistory/        # Lõi lịch sử 5 phút, Myers Diff, chống trùng lặp ảnh
│       ├── components/             # Workspace, Header, Toolbar, SearchBar, Drawer, Chat, Modals
│       │   └── editHistory/        # EditHistoryView & HistorySidebar
│       └── tests/                  # Unit tests cho lõi lịch sử chỉnh sửa
├── server/                         # Backend WebSocket Signaling Server
│   ├── index.js                    # HTTP Health Check + WebSocket + MongoDB Persistence
│   ├── test.mjs                    # Bộ 14 kiểm thử tự động (E2EE, CRDT, Chat, Edit History)
│   ├── .env.example                # Mẫu biến môi trường (PORT, MONGODB_URI)
│   └── package.json
├── docs/                           # Tài liệu kỹ thuật chi tiết từng chức năng & kiến thức nền tảng
├── firebase.json / .firebaserc     # Cấu hình triển khai Firebase Hosting
└── README.md
```

---

## Hướng dẫn cài đặt & Chạy cục bộ

### Yêu cầu môi trường
- **Node.js** `>= 18` (khuyến nghị bản LTS `20+` hoặc `24+`)
- **npm** `>= 9`
- Tài khoản/chuỗi kết nối **MongoDB Atlas** (hoặc MongoDB cục bộ)

### 1. Khởi chạy Backend (`server/`)

```bash
cd server
npm install
```

Tạo file `server/.env` dựa trên `server/.env.example`:

```env
PORT=1234
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority
```

Chạy server:

```bash
npm start
# Hoặc: node index.js
```

Kiểm tra server đang hoạt động tại: `http://localhost:1234/health`

### 2. Khởi chạy Frontend (`client/`)

Mở một terminal mới:

```bash
cd client
npm install
npm run dev
```

*(Tùy chọn)* Nếu muốn trỏ frontend tới một WebSocket server khác `ws://localhost:1234`, tạo file `client/.env`:

```env
VITE_WS_URL=wss://<your-render-backend>.onrender.com
```

### 3. Chạy kiểm thử tự động & Build production

```bash
# Chạy 14 bài test tự động (E2EE, CRDT, Compaction, Export, Chat, Edit History)
cd server
npm test

# Chạy test riêng cho lõi lịch sử chỉnh sửa ở client
cd ../client
node --test src/tests/editHistoryUtils.test.mjs

# Build bản production cho frontend
npm run build
```

---

## Triển khai (Deployment)

- **Frontend (Firebase Hosting)**:
  ```bash
  cd client
  npm run build
  cd ..
  firebase deploy --only hosting
  ```
- **Backend (Render)**:
  - Root Directory: `server`
  - Build Command: `npm install`
  - Start Command: `npm start`
  - Environment Variables: cấu hình `MONGODB_URI` (Render tự cấp biến `PORT`).

---

## Tài liệu kỹ thuật

Toàn bộ giải thích chi tiết về **kiến thức sử dụng, logic code, vị trí dòng code và hướng dẫn chỉnh sửa/mở rộng** cho từng chức năng được lưu trong thư mục `docs/`:

- [Mục lục tài liệu (`docs/README.md`)](./docs/README.md)
- [Tổng hợp kiến thức nền tảng chi tiết (`docs/kien-thuc-chi-tiet.md`)](./docs/kien-thuc-chi-tiet.md)

---

## Định hướng phát triển (Roadmap)

- [ ] Chế độ giao diện Sáng / Tối (`Dark / Light Mode`)
- [ ] Danh sách công việc (`Checkbox / Task List`)
- [ ] Bình luận theo đoạn văn bản (`Inline Comments`)
