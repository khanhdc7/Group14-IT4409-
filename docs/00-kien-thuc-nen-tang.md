# Từ Điển Kiến Thức Nền Tảng (Shared Knowledge Base)

Tài liệu này tổng hợp và giải thích chi tiết **toàn bộ các kiến thức, giao thức, thuật toán, API trình duyệt và thư viện** được sử dụng trong project **E2EE Collaborative Docs (Group 14 - IT4409)**. Các file mô tả từng chức năng trong thư mục `docs/` sẽ chỉ nêu tên và ý chính các kiến thức rồi dẫn chiếu về tài liệu này.

---

## Mục lục

1. [Mật mã học & Bảo mật (Cryptography & Security)](#1-mật-mã-học--bảo-mật-cryptography--security)
2. [Cộng tác thời gian thực & Đồng bộ dữ liệu (CRDT, Yjs, WebSocket)](#2-cộng-tác-thời-gian-thực--đồng-bộ-dữ-liệu-crdt-yjs-websocket)
3. [Trình soạn thảo Rich Text (TipTap & ProseMirror)](#3-trình-soạn-thảo-rich-text-tiptap--prosemirror)
4. [Thuật toán xử lý văn bản & Diff](#4-thuật-toán-xử-lý-văn-bản--diff)
5. [Web APIs của trình duyệt](#5-web-apis-của-trình-duyệt)
6. [React, Vite & Kiến trúc Frontend](#6-react-vite--kiến-trúc-frontend)
7. [Backend Node.js, MongoDB & Kiểm thử](#7-backend-nodejs-mongodb--kiểm-thử)

---

## 1. Mật mã học & Bảo mật (Cryptography & Security)

### 1.1. Zero-Knowledge End-to-End Encryption (E2EE)
- **Khái niệm**: Mô hình mã hóa đầu cuối trong đó dữ liệu được mã hóa ngay trên thiết bị gửi và chỉ được giải mã trên thiết bị nhận. Máy chủ trung gian (server) không bao giờ nắm giữ mật khẩu, khóa giải mã hay nội dung bản rõ (Zero-Knowledge).
- **Ý nghĩa**: Kể cả khi máy chủ hoặc cơ sở dữ liệu bị lộ/xâm nhập, kẻ tấn công chỉ thu được các khối bản mã nhị phân không thể đọc.

### 1.2. Web Crypto API (`crypto.subtle` & `crypto.getRandomValues`)
- **Khái niệm**: Bộ API mật mã chuẩn tích hợp sẵn trong trình duyệt và Node.js (W3C Web Cryptography API), chạy bằng mã native (C++/Rust) giúp thực hiện phép toán mật mã nhanh và an toàn hơn JS thuần.
- **Các hàm dùng trong project**:
  - `crypto.subtle.importKey` / `deriveKey`: Nạp mật khẩu thô và dẫn xuất khóa AES.
  - `crypto.subtle.encrypt` / `decrypt`: Mã hóa và giải mã nhị phân (`Uint8Array`).
  - `crypto.subtle.exportKey('jwk', key)`: Xuất khóa sang định dạng JSON Web Key (JWK) khi được đánh dấu `extractable: true`.
  - `crypto.getRandomValues(new Uint8Array(12))`: Sinh số ngẫu nhiên an toàn mật mã (CSPRNG) cho IV.
  - `crypto.randomUUID()`: Sinh mã định danh duy nhất UUID v4 (dùng cho `roomId`, `docId`, `messageId`, `authorId`).

### 1.3. PBKDF2 (Password-Based Key Derivation Function 2)
- **Khái niệm**: Thuật toán dẫn xuất khóa mật mã có độ dài cố định (256-bit) từ mật khẩu người dùng nhập vào bằng cách băm lặp đi lặp lại (SHA-256) kết hợp với **Salt** trong **100.000 vòng lặp (iterations)**.
- **Vai trò của Salt & Iterations**:
  - **Salt** (`it4409-room-salt-<roomId>`): Ngăn tấn công bảng cầu vồng (Rainbow Table) và đảm bảo cùng một mật khẩu ở hai phòng khác nhau sinh ra hai khóa hoàn toàn khác nhau.
  - **Iterations (100.000 vòng)**: Làm chậm đáng kể tốc độ thử sai khi kẻ tấn công brute-force mật khẩu.

### 1.4. AES-GCM 256-bit (Authenticated Encryption) & IV (Initialization Vector)
- **AES-256-GCM**: Thuật toán mã hóa đối xứng chuẩn quốc tế ở chế độ Galois/Counter Mode (AEAD — Authenticated Encryption with Associated Data). Ngoài việc bảo mật nội dung, GCM tự động đính kèm **Authentication Tag 128-bit** để xác thực toàn vẹn dữ liệu.
- **Phát hiện sai mật khẩu & chống chỉnh sửa gói tin (Anti-Tampering)**: Nếu nhập sai mật khẩu hoặc bản mã bị sửa đổi dù chỉ 1 bit trên đường truyền/database, `crypto.subtle.decrypt` sẽ lập tức ném lỗi xác thực GCM.
- **IV 12 byte (96-bit)**: Vector khởi tạo ngẫu nhiên tạo mới cho **mỗi gói tin mã hóa**. Nhờ IV ngẫu nhiên, cùng một đoạn văn bản mã hóa 2 lần sẽ cho ra 2 bản mã hoàn toàn khác nhau, chống phân tích mẫu dữ liệu. Gói truyền đi được đóng gói dạng `[12-byte IV | Ciphertext + GCM Tag]`.

### 1.5. JWK (JSON Web Key) & Cờ `extractable`
- **JWK**: Định dạng JSON chuẩn mô tả khóa mật mã (gồm `kty`, `k`, `alg`, `ext`...) giúp lưu trữ khóa AES vào `localStorage` để khôi phục phiên chủ phòng sau khi tải lại trang.
- **Cờ `extractable`**: Trong Web Crypto, chỉ chủ phòng (`extractable = true`) mới được phép xuất khóa ra JWK; người tham gia (`extractable = false`) giữ khóa không thể trích xuất trong bộ nhớ.

---

## 2. Cộng tác thời gian thực & Đồng bộ dữ liệu (CRDT, Yjs, WebSocket)

### 2.1. CRDT (Conflict-free Replicated Data Type) & Yjs
- **Khái niệm**: Cấu trúc dữ liệu phân tán cho phép nhiều người dùng chỉnh sửa đồng thời (kể cả khi mất mạng tạm thời) và khi đồng bộ lại sẽ **tự động hội tụ về cùng một trạng thái giống hệt nhau** mà không cần máy chủ phân giải xung đột trung tâm.
- **Yjs**: Thư viện CRDT hiệu năng cao cho JavaScript. Một tài liệu `Y.Doc` có thể chứa nhiều kiểu dữ liệu chia sẻ đồng thời:
  - `Y.XmlFragment('default')`: Cây cấu trúc nội dung Rich Text gắn với TipTap/ProseMirror.
  - `Y.Text('title')`: Chuỗi tiêu đề tài liệu đồng bộ theo từng ký tự.
  - `Y.Map('docConfig')`: Bảng key-value cấu hình tài liệu (như cờ khóa chỉ đọc).
  - `Y.Array('room-chat')`: Danh sách tin nhắn chat phòng.
  - `Y.Array('edit-history')` & `Y.Map('edit-history-assets')`: Lịch sử chỉnh sửa và kho ảnh chống trùng lặp.
- **Yjs Updates & Transactions**:
  - `Y.encodeStateAsUpdate(doc)`: Nén toàn bộ trạng thái hiện tại của `Y.Doc` thành một mảng byte nhị phân `Uint8Array`.
  - `Y.applyUpdate(doc, update, origin)`: Áp dụng bản cập nhật nhị phân vào `Y.Doc` kèm nhãn nguồn `origin` (VD: `'remote'`, `'chat-message'`, `'edit-history'`, `'doc-config'`) để phân biệt và tránh vòng lặp sự kiện.
  - `Y.mergeUpdates(updates[])`: Gộp nhiều mảng cập nhật rời rạc thành 1 bản cập nhật duy nhất.

### 2.2. Kiến trúc 2 tầng Y.Doc (Dual-Doc E2EE Tunneling)
- **Vấn đề**: Nếu đồng bộ trực tiếp `Y.Doc` chứa nội dung văn bản lên server qua `y-websocket`, server sẽ đọc được nội dung rõ.
- **Giải pháp trong project**: Tách thành 2 `Y.Doc`:
  1. `doc` (cục bộ, plaintext): Gắn trực tiếp với TipTap Editor, tiêu đề, chat, lịch sử. Không bao giờ kết nối trực tiếp ra mạng.
  2. `sharedDoc` (mạng, ciphertext): Kết nối `WebsocketProvider`, chỉ chứa `Y.Array('e2ee-updates')` gồm các bản mã AES-GCM và `Y.Map('room-meta')` chứa trạng thái đóng/mở phòng.
- Mọi thay đổi cục bộ trên `doc` được mã hóa AES-GCM rồi đẩy vào `sharedArray`; ngược lại, gói mới từ `sharedArray` được giải mã rồi áp vào `doc`.

### 2.3. WebSocket & `y-websocket` (`WebsocketProvider`)
- **WebSocket (RFC 6455)**: Giao thức kết nối song công toàn phần (full-duplex) lâu dài giữa trình duyệt và máy chủ qua một kết nối TCP duy nhất, cho độ trễ cực thấp so với HTTP polling.
- **`WebsocketProvider`**: Cầu nối giữa `Y.Doc` phía client và `y-websocket` server theo tên phòng (`roomId`), tự động xử lý giao thức bắt tay đồng bộ (sync step 1 & 2), tự kết nối lại khi rớt mạng và truyền tin Awareness.

### 2.4. Awareness Protocol (Trạng thái hiện diện tạm thời)
- **Khái niệm**: Kênh đồng bộ trạng thái **tạm thời (ephemeral, không lưu xuống DB)** đi kèm `WebsocketProvider`, dùng để truyền thông tin người dùng đang online (`name`, `color`) và vị trí con trỏ/vùng bôi đen theo thời gian thực. Khi một tab đóng hoặc ngắt kết nối, trạng thái Awareness của client đó tự động bị xóa khỏi các máy khác.
- **Đồng bộ `clientID`**: Gán `sharedDoc.clientID = doc.clientID` để extension `CollaborationCursor` khớp đúng con trỏ từ Awareness với tài liệu `doc`.

### 2.5. Lịch sử cập nhật & Cơ chế Nén (History Compaction)
- **Vấn đề**: Do mỗi lần gõ phím tạo 1 phần tử bản mã đẩy vào `Y.Array('e2ee-updates')`, mảng này sẽ dài dần theo thời gian, làm chậm tốc độ tải và giải mã khi người mới vào phòng.
- **Cơ chế Compaction**: Khi `sharedArray.length >= 50`, client chụp toàn bộ trạng thái hiện tại của `doc` bằng `Y.encodeStateAsUpdate(doc)`, mã hóa thành 1 khối AES-GCM duy nhất, rồi xóa toàn bộ mảng cũ và thay bằng đúng 1 snapshot đó trong một `sharedDoc.transact(...)`.

---

## 3. Trình soạn thảo Rich Text (TipTap & ProseMirror)

### 3.1. ProseMirror & TipTap Architecture
- **ProseMirror**: Thư viện xây dựng trình soạn thảo văn bản có cấu trúc (structured rich-text editor) dựa trên mô hình dữ liệu bất biến (**Document State → Transaction → New State**). Mọi thay đổi đều đi qua `Transaction` (`state.tr`) và được áp dụng qua `view.dispatch(tr)`.
- **TipTap 2**: Lớp bọc thân thiện trên ProseMirror tích hợp tốt với React (`useEditor`, `EditorContent`), cho phép mở rộng tính năng theo mô hình Extension (`Node`, `Mark`, `Extension`).

### 3.2. Schema: Node, Mark và Attributes
- **Node**: Phần tử cấu trúc khối hoặc nguyên tử trong cây tài liệu (VD: `doc`, `paragraph`, `heading`, `blockquote`, `codeBlock`, `image` với `atom: true, draggable: true`).
- **Mark**: Thuộc tính trang trí gắn lên đoạn văn bản nội tuyến (inline) mà không phá vỡ cấu trúc khối (VD: `bold`, `italic`, `underline`, `strike`, `code`, `textColor`, `fontSize`, `fontFamily`).
- **`parseHTML` & `renderHTML`**: Quy tắc chuyển đổi hai chiều giữa DOM/HTML (khi dán hoặc nạp nội dung) và mô hình JSON/ProseMirror bên trong editor.

### 3.3. ProseMirror Plugin, PluginKey & DecorationSet
- **Plugin & `PluginKey`**: Cơ chế móc nối vào vòng đời `Transaction` của ProseMirror để lưu trạng thái phụ (ví dụ danh sách vị trí tìm kiếm khớp) tách biệt hoàn toàn với nội dung tài liệu thật.
- **`Decoration.inline(from, to, attrs)` & `DecorationSet`**: Tô màu/gắn class CSS trực quan lên văn bản trên giao diện **mà không làm thay đổi nội dung tài liệu** và **không phát sinh bản cập nhật Yjs gửi qua mạng** (dùng cho tính năng highlight kết quả tìm kiếm).
- **`tr.mapping.map(pos)`**: Tự động ánh xạ lại vị trí highlight cũ khi người dùng gõ thêm/xóa chữ ở phía trước.

### 3.4. Keyboard Shortcuts & Editor Event Handlers
- **`addKeyboardShortcuts()`**: Đăng ký xử lý phím tắt ưu tiên trong ProseMirror (`Enter`, `Tab`, `Shift-Tab`, `Space`, `Backspace`, `Mod-u`) để xây dựng gạch đầu dòng thông minh và phím tắt định dạng.
- **`editorProps.handleDrop` & `handlePaste`**: Bắt sự kiện kéo thả file và dán clipboard trực tiếp trên ProseMirror View, chuyển tọa độ chuột sang vị trí văn bản bằng `view.posAtCoords({ left, top })`.

---

## 4. Thuật toán xử lý văn bản & Diff

### 4.1. Unicode Normalization (NFC / NFD) & Chuẩn hóa dấu thanh tiếng Việt
- **NFC vs NFD**: Trong Unicode, một chữ cái tiếng Việt có dấu (VD: `á`) có thể biểu diễn bằng 1 mã dựng sẵn (**NFC**: `U+00E1`) hoặc 2 mã tổ hợp (**NFD**: `a` + dấu sắc tổ hợp `U+0301`). Nếu không chuẩn hóa về NFC, phép so sánh chuỗi sẽ báo không khớp.
- **Lệch vị trí đặt dấu tiếng Việt (Quy tắc cũ vs mới)**: Cùng một âm tiết có thể được gõ theo 2 kiểu đặt dấu (VD: `Hóa` vs `Hoá`, `Thủy` vs `Thuỷ`, `Hòa` vs `Hoà`).
- **Thuật toán Canonicalization trong project**: Dùng bảng ánh xạ 24 nguyên âm (thường & hoa) × 6 thanh điệu. Khi gặp cụm từ 2 nguyên âm liền nhau mang đúng 1 dấu thanh, chuyển dấu thanh về nguyên âm đầu cụm để so khớp, nhưng vẫn **giữ nguyên bản chất nguyên âm** (`a ≠ ă ≠ â`, `o ≠ ô ≠ ơ`) và **giữ nguyên thanh điệu** (sắc ≠ huyền). Đồng thời lưu mảng ánh xạ `charSpans` để tìm lại đúng vị trí `[from, to]` trong ProseMirror.

### 4.2. Tokenization hỗ trợ tiếng Việt bằng Unicode Property Escapes
- Biểu thức chính quy `/(\n|[ \t]+|[\p{L}\p{M}\p{N}_]+|[^\s\p{L}\p{M}\p{N}_]+)/gu` kết hợp cờ `u` (Unicode mode):
  - `\p{L}`: Mọi chữ cái Unicode (bao gồm đầy đủ chữ cái có dấu tiếng Việt).
  - `\p{M}`: Ký tự dấu tổ hợp (combining marks), đảm bảo không tách rời dấu khỏi chữ.
  - `\p{N}`: Chữ số.
- Giúp tách văn bản thành từng từ, khoảng trắng, dấu câu và dấu xuống dòng chính xác để phục vụ thuật toán Diff.

### 4.3. Thuật toán Myers O(ND) Diff
- **Khái niệm**: Thuật toán tìm **chuỗi chỉnh sửa ngắn nhất (Shortest Edit Script — SES)** giữa hai dãy token `A` (độ dài `N`) và `B` (độ dài `M`) của Eugene Myers (1986), độ phức tạp $O((N+M) \cdot D)$ với $D$ là số điểm khác biệt.
- **Tối ưu thực tế trong project**:
  1. Cắt bỏ tiền tố chung (common prefix) và hậu tố chung (common suffix) trước khi chạy Myers.
  2. Dùng `Int32Array` cho mảng biên `v` và lưu vết `trace` theo từng bước `d` giúp tiêu tốn ít bộ nhớ và chạy cực nhanh.
  3. Đặt ngưỡng an toàn `maxD = 1800` kèm fallback thay thế toàn khối để giao diện không bao giờ bị treo nếu người dùng dán/thay thế hàng chục nghìn từ cùng lúc.

### 4.4. Sequential Attribution Replay (Tái hiện tác giả từng token)
- **Khái niệm**: Khi nhiều người dùng cùng chỉnh sửa trong một bản ghi (cửa sổ 5 phút) hoặc xuyên suốt nhiều bản ghi, hệ thống duy trì luồng token có gắn siêu dữ liệu tác giả (`authorId`, `authorName`, `authorColor`, `timestamp`, `status`, `deletedBy`).
- Mỗi lượt chỉnh sửa được áp tuần tự qua Myers Diff lên luồng token đang sống (bỏ qua token đã xóa nhưng vẫn giữ nguyên vị trí hiển thị của token bị xóa), từ đó xác định chính xác từng từ bị ai thêm/xóa và tô đúng màu của người đó.

### 4.5. Hash FNV-1a (Fingerprinting chống trùng lặp ảnh)
- **Khái niệm**: Hàm băm không mật mã tốc độ cao (Fowler–Noll–Vo 1a, 32-bit) kết hợp lấy mẫu bước nhảy và độ dài chuỗi để tạo mã định danh ngắn `img_<length>_<hash>` cho mỗi ảnh base64.
- **Mục đích**: Khi lưu lịch sử chỉnh sửa, ảnh chỉ lưu **1 lần duy nhất** trong `Y.Map('edit-history-assets')`; các bản ghi lịch sử chỉ lưu tham chiếu `assetRef`, tránh phình dung lượng `localStorage` và gói tin WebSocket.

### 4.6. Thuật toán gom nhóm theo cửa sổ thời gian trượt (Time-Gap Clustering)
- Sắp xếp các lượt chỉnh sửa theo thời gian tăng dần; hai lượt chỉnh sửa liên tiếp có khoảng cách `next.startedAt - prev.savedAt <= 5 phút (300.000ms)` được gom chung vào 1 bản ghi, cập nhật `savedAt` thành mốc lưu mới nhất. Nếu khoảng cách `> 5 phút`, mở bản ghi mới.

---

## 5. Web APIs của trình duyệt

### 5.1. `localStorage` & `sessionStorage` (Web Storage API)
- **`localStorage`** (bền vững qua các phiên & dùng chung giữa các tab cùng origin): Lưu danh sách văn bản chủ phòng (`e2ee_host_docs_v1`), trạng thái nhị phân Base64 của bản nháp (`e2ee_draft_state_<id>`), và khóa JWK tự khôi phục phòng của chủ phòng (`e2ee_creator_key_<roomId>`).
- **`sessionStorage`** (tách biệt theo từng tab trình duyệt, giữ nguyên khi reload tab): Lưu hồ sơ người dùng của tab (`e2ee_tab_user_v1`: `id`, `name`, `color`) để reload vẫn giữ danh tính nhưng mở 2 tab cùng máy vẫn là 2 người dùng riêng biệt với màu khác nhau.

### 5.2. Base64 Encoding/Decoding (`btoa` / `atob` theo chunk)
- Chuyển đổi mảng nhị phân `Uint8Array` (từ `Y.encodeStateAsUpdate`) sang chuỗi Base64 để lưu được vào `localStorage` (chỉ hỗ trợ string). Chia khối `0x8000` (32KB) khi gọi `String.fromCharCode.apply` để tránh lỗi tràn ngăn xếp (`Maximum call stack size exceeded`) với tài liệu lớn có ảnh.

### 5.3. HTML5 Canvas API & `FileReader`
- **`FileReader.readAsDataURL(file)`**: Đọc file ảnh người dùng chọn/kéo thả/dán thành chuỗi Data URL (`data:image/...;base64,...`).
- **`<canvas>` (`drawImage`, `toDataURL`)**: Tự động thu nhỏ ảnh vượt quá `1200px` hoặc `> 500KB` (trừ GIF/SVG) và nén chất lượng JPEG `0.85` trước khi chèn vào tài liệu, giúp giảm băng thông đồng bộ E2EE và tiết kiệm bộ nhớ.

### 5.4. `Blob`, `URL.createObjectURL` & `Clipboard API`
- **`Blob` + `URL.createObjectURL` + thẻ `<a download>`**: Tạo file tài liệu (`.md`, `.html`, `.txt`) ngay phía trình duyệt và kích hoạt tải xuống mà không cần gửi nội dung qua máy chủ (bảo toàn Zero-Knowledge). Sau khi tải gọi `URL.revokeObjectURL` để giải phóng RAM.
- **`navigator.clipboard.writeText`**: Sao chép nhanh mã phòng và đường dẫn mời (`?room=...&join=1`).

### 5.5. History API & `URLSearchParams`
- **`URLSearchParams(window.location.search)`**: Đọc tham số URL lúc khởi động (`room`, `join`, `role`, `mode=readonly`).
- **`window.history.pushState` / `replaceState`**: Cập nhật thanh địa chỉ URL khi chuyển văn bản, bật chia sẻ hoặc bật/tắt chế độ chỉ đọc mà không làm tải lại trang (SPA routing nhẹ).

### 5.6. Sự kiện vòng đời `beforeunload` & Debounce
- **Debounce (`setTimeout` / `clearTimeout`)**: Gom nhiều thao tác gõ phím liên tiếp thành 1 lần lưu duy nhất sau khi người dùng ngừng gõ (300ms cho lưu bản nháp, 1200ms cho ghi lịch sử chỉnh sửa).
- **`beforeunload`**: Bắt thời điểm người dùng sắp đóng hoặc tải lại tab để flush ngay bản nháp và bản ghi lịch sử đang chờ, tránh mất dữ liệu vừa gõ.

---

## 6. React, Vite & Kiến trúc Frontend

### 6.1. React 19 Hooks & Custom Hooks
- **`useState` / `useEffect` / `useCallback` / `useMemo`**: Quản lý trạng thái giao diện, đồng bộ vòng đời kết nối mạng, tối ưu tính toán lại danh sách bản ghi lịch sử và diff (`useMemo`).
- **`useRef` cho giá trị mới nhất trong callback bất đồng bộ**: Lưu tham chiếu `docRef`, `currentUserRef`, `decryptErrorRef`, `editorRef`, `isChatOpenRef` để các listener của Yjs/WebSocket luôn đọc được giá trị mới nhất mà không phải hủy và tạo lại kết nối WebSocket.
- **Custom Hooks (`useE2EESync`, `useEditHistory`)**: Tách biệt logic đồng bộ mạng E2EE và theo dõi lịch sử chỉnh sửa khỏi component giao diện `Workspace`.

### 6.2. Vite 8 & Biến môi trường (`import.meta.env`)
- Công cụ đóng gói và dev server tốc độ cao cho React ESM. Đọc địa chỉ WebSocket server qua biến môi trường `import.meta.env.VITE_WS_URL` (mặc định `ws://localhost:1234`).

### 6.3. Tailwind CSS & Lucide React
- **Tailwind CSS**: Hệ thống utility-first CSS (nạp qua CDN trong `client/index.html`) giúp dựng giao diện responsive (breakpoint `sm`, `md`, `lg`, `xl`, `2xl`) nhanh gọn kết hợp CSS tùy biến cho ProseMirror/Diff trong `App.css` và `index.css`.
- **Lucide React**: Bộ icon vector SVG nhẹ, nhất quán.

---

## 7. Backend Node.js, MongoDB & Kiểm thử

### 7.1. Node.js `http` & thư viện `ws` (`WebSocket.Server`)
- Kết hợp HTTP server (phục vụ Health Check `GET /`, `GET /health` kèm header CORS) và WebSocket server trên cùng một cổng `PORT`.
- **Chống DoS bằng `maxPayload`**: Giới hạn kích thước mỗi gói WebSocket tối đa `10MB` (`10 * 1024 * 1024` byte).
- **`process.on('unhandledRejection')`**: Bắt lỗi bất đồng bộ toàn cục để server không bị sập khi kết nối MongoDB Atlas chập chờn.

### 7.2. `y-websocket/bin/utils` & `y-mongodb-provider` (`MongodbPersistence`)
- **`setupWSConnection(conn, req, { gc: true })`**: Xử lý giao thức đồng bộ Yjs đa phòng, bật thu gom rác CRDT (`gc: true`).
- **`setPersistence({ bindState, writeState })`**: Gắn lớp lưu trữ bền vững MongoDB vào vòng đời tài liệu trên RAM:
  - `bindState`: Khi phòng được mở, nạp trạng thái đã lưu từ MongoDB (`mdb.getYDoc`), đồng bộ hai chiều với RAM và lắng nghe `ydoc.on('update')` để ghi nối tiếp xuống collection `e2ee-documents`.
  - `writeState`: Khi người cuối cùng rời phòng, gọi `mdb.flushDocument(docName)` để gộp và xả dữ liệu gọn xuống MongoDB.

### 7.3. `node:test` & `node:assert/strict` (Kiểm thử tự động tích hợp sẵn)
- Test runner chuẩn có sẵn trong Node.js (không cần cài Jest/Mocha), dùng để kiểm thử tự động mật mã học AES-GCM/PBKDF2, hội tụ CRDT, compaction, xuất Markdown, chat E2EE và thuật toán lịch sử chỉnh sửa 5 phút.

### 7.4. Firebase Hosting (SPA Rewrite)
- Cấu hình triển khai frontend tĩnh từ thư mục `client/dist` với quy tắc rewrite mọi đường dẫn `** → /index.html` để hỗ trợ URL chia sẻ phòng `?room=...`.
