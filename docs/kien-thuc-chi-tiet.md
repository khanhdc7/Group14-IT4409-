# Kiến Thức Chi Tiết Toàn Bộ Project (Knowledge Base)

Tài liệu này giải thích **đầy đủ và chi tiết** toàn bộ các kiến thức, giao thức, thuật toán, API trình duyệt, thư viện và mô hình kiến trúc đã được nêu ngắn gọn trong 10 file chức năng (`01` → `10`) của dự án **E2EE Collaborative Docs (Group 14 - IT4409)**.

---

## Mục lục

1. [Mật mã học & Bảo mật](#1-mật-mã-học--bảo-mật)
2. [Cộng tác thời gian thực, CRDT & Đồng bộ mạng](#2-cộng-tác-thời-gian-thực-crdt--đồng-bộ-mạng)
3. [Trình soạn thảo Rich Text (TipTap & ProseMirror)](#3-trình-soạn-thảo-rich-text-tiptap--prosemirror)
4. [Thuật toán xử lý văn bản tiếng Việt, Diff & Lịch sử](#4-thuật-toán-xử-lý-văn-bản-tiếng-việt-diff--lịch-sử)
5. [Web APIs của trình duyệt & Lưu trữ phía Client](#5-web-apis-của-trình-duyệt--lưu-trữ-phía-client)
6. [React, Kiến trúc Frontend & CSS](#6-react-kiến-trúc-frontend--css)
7. [Backend Node.js, MongoDB, Kiểm thử & Triển khai](#7-backend-nodejs-mongodb-kiểm-thử--triển-khai)

---

## 1. Mật mã học & Bảo mật

### 1.1. Zero-Knowledge End-to-End Encryption (E2EE)
- **Khái niệm**: Mô hình mã hóa đầu cuối trong đó dữ liệu được mã hóa ngay tại trình duyệt người gửi trước khi truyền ra mạng và chỉ giải mã được tại trình duyệt người nhận có đúng khóa. Máy chủ trung gian (server) không nắm giữ mật khẩu, không có khóa và không thể đọc bất kỳ nội dung bản rõ nào (**Zero-Knowledge**).
- **Lợi ích**: Ngay cả khi máy chủ WebSocket hoặc cơ sở dữ liệu MongoDB bị rò rỉ hay tấn công, kẻ tấn công chỉ thu được dữ liệu nhị phân đã mã hóa.

### 1.2. Web Crypto API (`crypto.subtle` & `crypto.getRandomValues`)
- **Khái niệm**: Bộ API mật mã chuẩn W3C tích hợp sẵn trong trình duyệt hiện đại và Node.js (chạy ở tầng native C++/Rust, bảo mật và nhanh hơn thư viện JS thuần).
- **Các phương thức sử dụng**:
  - `crypto.subtle.importKey('raw', ...)`: Đưa chuỗi mật khẩu thô vào đối tượng khóa nguồn cho PBKDF2.
  - `crypto.subtle.deriveKey(...)`: Dẫn xuất khóa AES-GCM 256-bit từ khóa nguồn.
  - `crypto.subtle.encrypt(...)` / `decrypt(...)`: Mã hóa và giải mã mảng byte nhị phân (`Uint8Array`).
  - `crypto.subtle.exportKey('jwk', key)` / `importKey('jwk', ...)`: Xuất và nhập khóa ở định dạng JSON Web Key.
  - `crypto.getRandomValues(new Uint8Array(12))`: Sinh số ngẫu nhiên an toàn mật mã (CSPRNG) — không dùng `Math.random()` vì `Math.random()` có thể đoán trước.
  - `crypto.randomUUID()`: Sinh chuỗi định danh duy nhất UUID v4 (dùng cho `roomId`, `docId`, `messageId`, `authorId`).

### 1.3. PBKDF2 (Password-Based Key Derivation Function 2)
- **Khái niệm**: Thuật toán chuẩn (RFC 2898) chuyển mật khẩu độ dài tùy ý của con người thành khóa mật mã có độ dài cố định (256-bit) bằng cách băm lặp nhiều vòng (`HMAC-SHA-256`) kết hợp với **Salt**.
- **Hai yếu tố sống còn**:
  - **Salt (`it4409-room-salt-<roomId>`)**: Giá trị công khai gắn theo từng phòng, chống tấn công bảng tra sẵn (Rainbow Table) và đảm bảo hai phòng dùng cùng một mật khẩu vẫn sinh ra hai khóa AES khác nhau.
  - **Số vòng lặp (`iterations: 100000`)**: Cố ý tăng chi phí tính toán mỗi lần thử mật khẩu để làm chậm mạnh các cuộc tấn công brute-force/từ điển.

### 1.4. AES-GCM 256-bit & IV 12 byte ngẫu nhiên
- **AES-256-GCM (AEAD — Authenticated Encryption with Associated Data)**:
  - **Tính bí mật (Confidentiality)**: Mã hóa nội dung bằng AES khóa 256-bit.
  - **Tính toàn vẹn & xác thực (Integrity & Authenticity)**: Tự động sinh thêm **Authentication Tag 128-bit** gắn vào cuối bản mã. Nếu sai mật khẩu hoặc bản mã bị sửa dù chỉ 1 bit (Anti-Tampering), phép giải mã lập tức ném ngoại lệ thay vì trả về dữ liệu rác.
- **IV 12 byte (Initialization Vector — 96-bit)**:
  - Tạo ngẫu nhiên mới hoàn toàn cho **mỗi gói tin**. Nhờ đó hai lần mã hóa cùng một nội dung vẫn ra hai bản mã khác nhau hoàn toàn.
  - Cấu trúc gói nhị phân lưu và truyền: `[ 12 byte IV | Ciphertext + 16 byte GCM Tag ]`.

### 1.5. JWK (JSON Web Key) & Cờ `extractable`
- **JWK**: Định dạng JSON chuẩn (RFC 7517) biểu diễn khóa mật mã (`{ kty: "oct", k: "...", alg: "A256GCM", ext: true }`), cho phép lưu trữ khóa AES vào `localStorage` mà không phải lưu mật khẩu dạng chữ rõ.
- **Cờ `extractable`**: Quy định khóa `CryptoKey` có được phép xuất ra ngoài bộ nhớ Web Crypto hay không. Trong project: Chủ phòng dùng `extractable = true` để lưu JWK phục vụ tự đăng nhập khi reload; Khách cộng tác dùng `extractable = false` để khóa nằm kín trong bộ nhớ phiên.

### 1.6. Phòng thủ nhiều lớp (Defense-in-Depth)
- Nguyên tắc bảo mật không chỉ dựa vào 1 lớp kiểm tra. Với chức năng Chủ phòng khóa người xem:
  - **Lớp 1 (UI)**: Khóa editor (`contenteditable="false"`), ẩn thanh công cụ, khóa tiêu đề, ẩn thay thế & khôi phục.
  - **Lớp 2 (Mạng)**: Kiểm tra lại cờ `lockedForViewers` ngay trong `doc.on('update')` trước khi mã hóa và đẩy gói lên `sharedArray`, ngăn người xem can thiệp qua DevTools gửi thay đổi trái phép.

---

## 2. Cộng tác thời gian thực, CRDT & Đồng bộ mạng

### 2.1. CRDT (Conflict-free Replicated Data Type) & Yjs
- **Khái niệm**: Kiểu dữ liệu phân tán đảm bảo tính **hội tụ mạnh (Strong Eventual Consistency)**: nhiều người có thể chỉnh sửa đồng thời trên bản sao cục bộ (kể cả khi mất mạng tạm thời) và khi trao đổi các bản cập nhật theo bất kỳ thứ tự nào, mọi máy đều hội tụ về **cùng một trạng thái giống hệt nhau** mà không cần khóa trung tâm hay máy chủ phân giải xung đột.
- **Các kiểu dữ liệu chia sẻ trong một `Y.Doc` của project**:
  - `Y.XmlFragment('default')`: Cây nội dung Rich Text gắn với TipTap/ProseMirror.
  - `Y.Text('title')`: Chuỗi tiêu đề tài liệu đồng bộ theo từng ký tự.
  - `Y.Map('docConfig')`: Bản đồ cấu hình (cờ `lockedForViewers`).
  - `Y.Array('room-chat')`: Danh sách tin nhắn chat phòng.
  - `Y.Array('edit-history')` & `Y.Map('edit-history-assets')`: Mảng lịch sử chỉnh sửa và bảng lưu ảnh chống trùng lặp.
- **Giao dịch, Update & Origin**:
  - `doc.transact(fn, origin)`: Gộp nhiều thao tác thành 1 gói `update` nguyên tử kèm nhãn `origin` (`'remote'`, `'chat-message'`, `'edit-history'`, `'doc-config'`) giúp các bộ lắng nghe nhận biết nguồn gốc thay đổi và tránh vòng lặp vô hạn.
  - `Y.encodeStateAsUpdate(doc)`: Xuất toàn bộ trạng thái hiện tại thành `Uint8Array`.
  - `Y.applyUpdate(doc, update, origin)`: Áp gói cập nhật nhị phân vào `Y.Doc`.
  - `Y.mergeUpdates(updates[])`: Hợp nhất nhiều gói cập nhật rời rạc thành 1 gói duy nhất.
  - `ArrayEvent.changes.delta`: Mô tả chính xác phần tử nào vừa được `insert`/`delete` trên `Y.Array` (dùng để đếm số tin nhắn chat chưa đọc và xử lý gói mã hóa mới đến).

### 2.2. Kiến trúc 2 tầng `Y.Doc` (Dual-Doc E2EE Tunneling)
- **Lý do ra đời**: Nếu nối trực tiếp `Y.Doc` chứa văn bản tới `WebsocketProvider`, máy chủ `y-websocket` và MongoDB sẽ lưu trực tiếp văn bản rõ.
- **Cách hoạt động**:
  1. **`doc` (tầng cục bộ — plaintext)**: Chỉ tồn tại trong RAM trình duyệt, gắn với TipTap, tiêu đề, chat, lịch sử.
  2. **`sharedDoc` (tầng mạng — ciphertext)**: Nối với `WebsocketProvider`, chỉ chứa `Y.Array('e2ee-updates')` (các bản mã AES-GCM) và `Y.Map('room-meta')` (trạng thái đóng/mở phòng).
- Nhờ vậy, mọi tính năng dựa trên `doc` (văn bản, tiêu đề, khóa người xem, chat, lịch sử) đều tự động thừa hưởng E2EE mà không cần viết lại tầng mã hóa riêng cho từng tính năng.

### 2.3. WebSocket & `y-websocket` (`WebsocketProvider`)
- **WebSocket (RFC 6455)**: Giao thức kết nối TCP song công toàn phần (full-duplex) lâu dài giữa client và server, cho phép đẩy dữ liệu hai chiều tức thì với chi phí header rất nhỏ.
- **`WebsocketProvider`**: Thư viện phía client của Yjs tự động thực hiện đồng bộ 2 bước (`sync step 1/2`), định tuyến phòng theo tên `roomId`, phát sự kiện `status` (`connected` / `disconnected`), `sync` và tự động kết nối lại khi mạng chập chờn.

### 2.4. Awareness Protocol & `CollaborationCursor`
- **Awareness Protocol**: Kênh đồng bộ trạng thái **tạm thời (ephemeral)** đi kèm `WebsocketProvider`, không lưu xuống cơ sở dữ liệu. Dùng để phát tán trạng thái trực tuyến (`name`, `color`) và tọa độ con trỏ/vùng bôi đen hiện tại của từng client. Khi tab đóng hoặc timeout, trạng thái của client đó tự biến mất.
- **Đồng bộ `clientID`**: Gán `sharedDoc.clientID = doc.clientID` để extension `@tiptap/extension-collaboration-cursor` liên kết chính xác dữ liệu con trỏ từ Awareness của `sharedDoc` lên khung soạn thảo đang gắn với `doc`.

### 2.5. Cơ chế Nén lịch sử cập nhật (History Compaction)
- **Vấn đề**: Mỗi thao tác gõ phím đẩy 1 gói mã hóa mới vào `Y.Array('e2ee-updates')`. Nếu mảng tăng tới hàng nghìn phần tử, người mới vào phòng phải tải và giải mã hàng nghìn gói riêng lẻ.
- **Cơ chế**: Khi `sharedArray.length >= 50`, client chụp toàn bộ trạng thái hiện tại bằng `Y.encodeStateAsUpdate(doc)`, mã hóa thành 1 gói AES-GCM duy nhất, rồi xóa toàn bộ mảng cũ và thay bằng đúng 1 phần tử snapshot đó trong 1 transaction. Cờ `isCompacting` ngăn nén chồng chéo.

---

## 3. Trình soạn thảo Rich Text (TipTap & ProseMirror)

### 3.1. Kiến trúc ProseMirror & TipTap 2
- **ProseMirror**: Lõi soạn thảo cấu trúc theo mô hình bất biến (**EditorState → Transaction → New EditorState**). Mọi thay đổi nội dung, vùng chọn hay siêu dữ liệu đều đi qua `state.tr` và kích hoạt qua `view.dispatch(tr)`.
- **TipTap 2**: Lớp bọc hiện đại trên ProseMirror, tích hợp React qua hook `useEditor` và component `<EditorContent />`, cho phép mở rộng tính năng theo kiến trúc plugin/extension sạch sẽ.

### 3.2. Schema: `Node`, `Mark`, `parseHTML` & `renderHTML`
- **Node**: Đơn vị cấu trúc khối hoặc nguyên tử trong cây tài liệu (`doc`, `paragraph`, `heading`, `blockquote`, `codeBlock`, `image`). Với `CustomImage`, đặt `atom: true` (coi ảnh là 1 khối không thể đặt con trỏ vào bên trong), `draggable: true`, `selectable: true`.
- **Mark**: Thuộc tính trang trí nội tuyến gắn lên đoạn chữ (`bold`, `italic`, `underline`, `strike`, `code`, `textColor`, `fontSize`, `fontFamily`).
- **`parseHTML` / `renderHTML`**: Định nghĩa cách chuyển từ HTML (khi dán/nạp nội dung) sang mô hình ProseMirror và ngược lại khi xuất HTML hoặc render DOM.

### 3.3. ProseMirror Plugin, `PluginKey`, `DecorationSet` & `Transaction Mapping`
- **`Plugin` & `PluginKey`**: Móc vào vòng đời `apply(tr, prevState)` để quản lý trạng thái phụ (VD: danh sách vị trí tìm kiếm khớp) tách rời hoàn toàn khỏi tài liệu chính.
- **`Decoration.inline(from, to, { class })` & `DecorationSet`**: Tô màu trực quan trực tiếp trên DOM mà **không chỉnh sửa nội dung tài liệu** và **không phát sinh update Yjs gửi qua mạng**.
- **`tr.mapping.map(pos)`**: Tự động dịch chuyển tọa độ highlight cũ tương ứng khi người dùng gõ thêm hoặc xóa chữ phía trước vị trí khớp.
- **`pmDoc.descendants(callback)`**: Duyệt toàn bộ cây ProseMirror theo thứ tự trước (pre-order) kèm vị trí tuyệt đối `blockPos` của từng node.

### 3.4. Keyboard Shortcuts, Drag & Drop và Clipboard Handlers
- **`addKeyboardShortcuts()`**: Đăng ký xử lý phím tắt ưu tiên (`Enter`, `Tab`, `Shift-Tab`, `Space`, `Backspace`, `Mod-u`); trả về `true` để chặn hành vi mặc định của trình duyệt/editor, trả về `false` để nhường cho bước xử lý mặc định.
- **`editorProps.handleDrop` / `handlePaste`**: Bắt file ảnh từ `event.dataTransfer.files` (kéo thả) hoặc `event.clipboardData.files` (dán `Ctrl+V`). Hàm `view.posAtCoords({ left, top })` quy đổi tọa độ pixel của chuột sang vị trí `pos` chính xác trong cây tài liệu.
- **Chuyển đổi số La Mã (`romanToInt` / `intToRoman`)**: Dùng bảng cặp giá trị giảm dần (`M=1000`, `CM=900`, ..., `IV=4`, `I=1`) theo thuật toán tham lam để cộng/chuyển số tự nhiên sang số La Mã khi nhấn `Enter` trong danh sách `I., II., III.`.

---

## 4. Thuật toán xử lý văn bản tiếng Việt, Diff & Lịch sử

### 4.1. Unicode Normalization (NFC / NFD) & Chuẩn hóa vị trí dấu thanh tiếng Việt
- **NFC vs NFD**:
  - **NFC (Composed)**: Chữ có dấu biểu diễn bằng 1 mã Unicode duy nhất (VD: `á` = `U+00E1`).
  - **NFD (Decomposed)**: Chữ có dấu tách thành chữ cái gốc + ký tự dấu tổ hợp (VD: `a` + `U+0301`).
  - Cần chuẩn hóa về `NFC` để tránh trường hợp hai chữ nhìn giống hệt nhau nhưng so sánh chuỗi bị lệch.
- **Lệch kiểu đặt dấu thanh tiếng Việt (kiểu cũ vs kiểu mới)**:
  - VD: `Hóa` vs `Hoá`, `Thủy` vs `Thuỷ`, `Hòa` vs `Hoà`.
  - **Thuật toán Canonicalization**: Lập bảng 24 nguyên âm (12 thường + 12 hoa) × 6 thanh điệu (`ngang, sắc, huyền, hỏi, ngã, nặng`). Khi quét thấy cụm ≥ 2 nguyên âm liền nhau mang đúng 1 dấu thanh, chuyển dấu thanh đó về nguyên âm đầu cụm. Nhờ vậy `Hóa` và `Hoá` đều quy về cùng dạng, nhưng `Hóa` (sắc) vẫn khác `Hòa` (huyền) và `a` vẫn khác `ă`, `â`.

### 4.2. Tokenization tiếng Việt bằng Unicode Property Escapes
- Biểu thức chính quy `/(\n|[ \t]+|[\p{L}\p{M}\p{N}_]+|[^\s\p{L}\p{M}\p{N}_]+)/gu`:
  - Cờ `u` bật chế độ Unicode.
  - `\p{L}` khớp toàn bộ chữ cái Unicode (bao gồm đầy đủ bảng chữ cái tiếng Việt có dấu).
  - `\p{M}` khớp dấu tổ hợp, ngăn tách rời dấu khỏi ký tự gốc.
  - `\p{N}` khớp chữ số.
- Nhờ đó văn bản được tách sạch thành các token riêng biệt: **từ**, **khoảng trắng**, **dấu câu**, **xuống dòng** và **mốc bắt đầu khối** (`block-start`, `image`, `hr`).

### 4.3. Thuật toán Myers O(ND) Diff
- **Khái niệm**: Thuật toán kinh điển của Eugene Myers (1986) tìm **Shortest Edit Script (SES)** — số phép xóa và chèn ít nhất để biến dãy `A` (độ dài $N$) thành dãy `B` (độ dài $M$).
- **Độ phức tạp**: $O((N + M) \cdot D)$ với $D$ là số lượng khác biệt thực tế. Khi sửa vài từ trong tài liệu dài, $D$ rất nhỏ nên thuật toán chạy gần như tức thì.
- **Tối ưu áp dụng trong project**:
  1. Cắt bỏ tiền tố chung và hậu tố chung trước khi đưa vào lõi Myers.
  2. Lưu mảng đường chéo `v` và vết `trace` bằng `Int32Array` (mảng kiểu nguyên 32-bit cấp phát phẳng, cực nhẹ RAM).
  3. Đặt trần an toàn `maxD = 1800` kèm nhánh fallback (xóa cũ + chèn mới) để tránh treo trình duyệt khi thay thế cùng lúc hàng chục nghìn từ.

### 4.4. Sequential Attribution Replay (Tái hiện tác giả từng token)
- **Bài toán**: Trong cùng một bản ghi 5 phút, An có thể viết câu 1, Bình sửa 1 từ giữa câu 1 và thêm câu 2, rồi An lại thêm câu 3. Nếu chỉ diff trạng thái đầu và trạng thái cuối thì không biết ai sửa đoạn nào.
- **Giải pháp**: Duy trì luồng `displayTokens` chứa cả token đang sống (`isDeleted: false`) lẫn token bị xóa (`isDeleted: true`) tại đúng vị trí gốc của nó. Với mỗi lượt chỉnh sửa nối tiếp, chỉ trích xuất các token đang sống để chạy `myersDiff` với trạng thái kế tiếp:
  - Token `equal`: giữ nguyên tác giả & màu cũ.
  - Token `insert`: gắn `status: 'added'` + tác giả & màu của lượt hiện tại.
  - Token `delete`: giữ lại tại vị trí cũ với `isDeleted: true` + `deletedBy` mang màu người xóa (trừ trường hợp chính tác giả đó tự xóa lỗi gõ mình vừa thêm trong cùng bản ghi).

### 4.5. Hash FNV-1a (Fingerprinting chống trùng lặp ảnh)
- **FNV-1a 32-bit**: Hàm băm không mật mã tốc độ cao (khởi tạo `2166136261`, mỗi bước XOR với mã ký tự rồi nhân `16777619` theo số nguyên 32-bit bằng `Math.imul`).
- Kết hợp lấy mẫu bước nhảy (tối đa ~2048 điểm) + độ dài chuỗi Data URL để tạo mã `img_<length>_<hash>` làm khóa lưu trong `Y.Map('edit-history-assets')`. Mỗi ảnh chỉ lưu đúng 1 bản gốc dù tài liệu có hàng trăm bản ghi lịch sử.

### 4.6. Gom nhóm theo cửa sổ thời gian trượt (Time-Gap Clustering)
- Sắp xếp các lượt chỉnh sửa theo thời gian bắt đầu `startedAt` tăng dần.
- Hai lượt liên tiếp thỏa `next.startedAt - prev.savedAt <= windowMs` (`5 phút = 300.000ms`) được gom vào cùng 1 bản ghi và kéo dài `savedAt` tới mốc lưu mới nhất. Khi khoảng cách vượt quá `windowMs`, hệ thống khép bản ghi cũ và mở bản ghi mới.

---

## 5. Web APIs của trình duyệt & Lưu trữ phía Client

### 5.1. `localStorage` & Sự kiện `storage` (Web Storage API)
- **`localStorage`**: Kho lưu trữ cặp key–value dạng chuỗi (~5MB/origin), **bền vững qua các lần reload, đóng/mở lại trình duyệt và dùng chung giữa mọi tab cùng domain**. Trong project dùng để lưu:
  - `e2ee_browser_user_v1`: Hồ sơ định danh cố định của trình duyệt (`id`, `name`, `color`).
  - `e2ee_host_docs_v1`, `e2ee_draft_state_<id>`, `e2ee_active_local_doc_id`: Danh sách và nội dung bản nháp của chủ phòng.
  - `e2ee_creator_<roomId>`, `e2ee_creator_key_<roomId>`: Cờ và khóa JWK tự khôi phục phòng của chủ phòng.
- **Sự kiện `window.addEventListener('storage', e)`**: Trình duyệt tự bắn sự kiện này sang tất cả các tab khác cùng origin khi một tab ghi thay đổi vào `localStorage`, giúp đồng bộ ngay tên hiển thị mới giữa các tab.

### 5.2. Base64 Chunk Encoding/Decoding
- `localStorage` chỉ lưu được chuỗi nên dữ liệu nhị phân `Uint8Array` của Yjs được mã hóa thành Base64 qua `btoa` / `atob`.
- Khi chuyển `Uint8Array` sang chuỗi nhị phân để gọi `btoa`, project cắt thành từng khối `0x8000` (32.768 byte) rồi gọi `String.fromCharCode.apply(null, chunk)` để tránh lỗi tràn ngăn xếp (`Maximum call stack size exceeded`) trên tài liệu lớn.

### 5.3. HTML5 Canvas API & `FileReader`
- **`FileReader.readAsDataURL(file)`**: Đọc đối tượng `File` từ `<input type="file">`, kéo thả hoặc clipboard thành chuỗi Data URL (`data:image/...;base64,...`).
- **`<canvas>` (`ctx.drawImage`, `canvas.toDataURL`)**: Tải ảnh vào đối tượng `Image`, tính lại tỷ lệ chiều rộng/chiều cao không vượt quá `1200px`, vẽ lên canvas và xuất lại Data URL nén (`image/jpeg` chất lượng `0.85` hoặc `image/png`) giúp giảm mạnh dung lượng gói E2EE.

### 5.4. `Blob`, `URL.createObjectURL`, `URL.revokeObjectURL` & Clipboard API
- **`Blob` + `URL.createObjectURL`**: Tạo đối tượng file trong bộ nhớ RAM trình duyệt và cấp một đường dẫn tạm `blob:...` gắn vào thẻ `<a download="ten-file">` để tải file (`.md`, `.html`, `.txt`) trực tiếp không cần server. Gọi `URL.revokeObjectURL(url)` ngay sau đó để tránh rò rỉ bộ nhớ.
- **`navigator.clipboard.writeText(...)`**: Ghi mã phòng hoặc link mời vào clipboard hệ thống.

### 5.5. History API & `URLSearchParams`
- **`new URLSearchParams(window.location.search)`**: Phân tích các tham số query (`room`, `join`, `role`, `mode`).
- **`window.history.pushState` / `replaceState`**: Thay đổi URL trên thanh địa chỉ tương ứng với phòng đang mở hoặc chế độ `mode=readonly` mà không gây tải lại trang.

### 5.6. Debounce & Sự kiện `beforeunload`
- **Debounce (`setTimeout` / `clearTimeout`)**: Hoãn thực thi một tác vụ tốn chi phí cho đến khi người dùng ngừng thao tác một khoảng thời gian (300ms cho lưu bản nháp, 1200ms cho ghi lịch sử chỉnh sửa), tránh ghi liên tục theo từng phím bấm.
- **`window.addEventListener('beforeunload', ...)`**: Kích hoạt ngay trước khi tab bị đóng hoặc reload để flush dữ liệu đang chờ trong timer debounce xuống `localStorage` / `Y.Doc`.

---

## 6. React, Kiến trúc Frontend & CSS

### 6.1. React 19 Hooks, Ref Pattern & Custom Hooks
- **`useState` / `useEffect` / `useCallback` / `useMemo`**: Quản lý state UI, đồng bộ vòng đời với hệ thống ngoài (Yjs, WebSocket, DOM listeners) và ghi nhớ kết quả tính toán nặng như `groupEntriesIntoRecords`, `computeRecordDiffView`.
- **Ref Pattern (`currentUserRef`, `editorRef`, `decryptErrorRef`, `isChatOpenRef`, `docRef`)**: Cho phép các callback đăng ký một lần (Yjs `observe`, WebSocket `on`, `setTimeout`) luôn đọc được giá trị state mới nhất mà không cần đưa state vào dependency array làm ngắt/kết nối lại WebSocket.
- **Custom Hooks (`useE2EESync`, `useEditHistory`)**: Tách trọn vẹn logic mạng E2EE và theo dõi lịch sử ra khỏi component hiển thị `Workspace` giúp code dễ đọc và dễ bảo trì.

### 6.2. Vite 8 & Biến môi trường (`import.meta.env`)
- Build tool ESM tốc độ cao phục vụ phát triển (`vite`) và đóng gói production (`vite build` → `client/dist`).
- Đọc cấu hình môi trường phía client qua tiền tố `VITE_` (`import.meta.env.VITE_WS_URL`), giúp dễ dàng trỏ từ `ws://localhost:1234` khi chạy local sang URL `wss://...` trên Render khi deploy.

### 6.3. Tailwind CSS Responsive & CSS Animations
- **Tailwind CSS (utility-first)** với hệ thống breakpoint (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`, `2xl: 1536px`) giúp thanh Header và các panel (Chat, Lịch sử, Ngăn kéo văn bản) tự co giãn gọn gàng trên nhiều kích thước màn hình.
- **CSS tùy biến (`App.css`, `index.css`)**: Định kiểu riêng cho vùng `.tiptap`/`.ProseMirror`, con trỏ cộng tác (`.collaboration-cursor__caret`), highlight tìm kiếm (`.search-match`), highlight lịch sử (`.history-diff-added`/`.history-diff-deleted`) và hiệu ứng trượt Toast (`@keyframes slideInUp`).

---

## 7. Backend Node.js, MongoDB, Kiểm thử & Triển khai

### 7.1. Node.js `http`, `ws` (`WebSocket.Server`), `maxPayload` & `unhandledRejection`
- Chạy đồng thời HTTP server (`GET /`, `GET /health` kèm header CORS) và WebSocket server trên cùng 1 cổng `PORT` — điều kiện bắt buộc khi triển khai lên các nền tảng PaaS như Render.
- **`maxPayload: 10 * 1024 * 1024` (10MB)**: Ngăn tấn công từ chối dịch vụ (DoS) làm tràn RAM server bằng gói tin khổng lồ.
- **`process.on('unhandledRejection')`**: Bắt các Promise bị reject ngoài dự kiến (VD: MongoDB Atlas mất mạng thoáng qua) để giữ tiến trình Node.js không bị crash.

### 7.2. `y-websocket/bin/utils` & `y-mongodb-provider` (`MongodbPersistence`)
- **`setupWSConnection(conn, req, { gc: true })`**: Quản lý vòng đời phòng Yjs trên RAM, tự phân phòng theo đường dẫn URL WebSocket, phát tán update + Awareness tới các client cùng phòng và bật dọn rác CRDT (`gc: true`).
- **`setPersistence({ bindState, writeState })` + `MongodbPersistence`**:
  - `bindState`: Khôi phục dữ liệu mã hóa của phòng từ collection `e2ee-documents` lên RAM khi phòng mở và lưu mọi update mới xuống DB.
  - `writeState`: Xả và gộp gọn dữ liệu phòng (`flushDocument`) xuống MongoDB khi người dùng cuối cùng rời phòng.
  - `flushSize: 100`: Tự động gộp các bản cập nhật nhỏ trong MongoDB sau mỗi 100 update để tối ưu dung lượng và tốc độ đọc.

### 7.3. `dotenv` & Biến môi trường
- Thư viện nạp cấu hình từ file `.env` cục bộ vào `process.env` (`MONGODB_URI`, `PORT`), tránh đưa thông tin nhạy cảm (mật khẩu DB) vào kho mã nguồn Git (file `.env` được liệt kê trong `.gitignore`, chỉ chia sẻ mẫu `.env.example`).

### 7.4. Kiểm thử tự động với `node:test` & `node:assert/strict`
- Framework kiểm thử gốc tích hợp sẵn từ Node.js 18+ (chạy trực tiếp bằng `node --test`, không cần thư viện ngoài). Kết hợp `assert/strict` (`equal`, `deepEqual`, `notDeepEqual`, `rejects`, `ok`) để tự động kiểm chứng mật mã học, hội tụ CRDT, compaction, xuất file và thuật toán lịch sử chỉnh sửa.

### 7.5. Mô hình triển khai Firebase Hosting + Render
- **Firebase Hosting** (`firebase.json`, `.firebaserc`): Phục vụ thư mục build tĩnh `client/dist` qua CDN toàn cầu với cấu hình SPA rewrite (`** → /index.html`) để các link chia sẻ dạng `https://group14-it4409.web.app/?room=...` luôn nạp đúng ứng dụng React.
- **Render**: Chạy tiến trình Node.js (`server/index.js`) lắng nghe trên `0.0.0.0:$PORT`, cung cấp kết nối WebSocket bảo mật (`wss://`) kết nối tới cụm cơ sở dữ liệu đám mây **MongoDB Atlas**.
