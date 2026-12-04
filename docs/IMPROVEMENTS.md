# Ghi Chú Cải Tiến Hệ Thống (Backlog & Tối Ưu)

Tài liệu ghi lại các vấn đề thực tế phát sinh khi sử dụng và phương án cải tiến kỹ thuật cho các phiên bản tiếp theo.

---

## 1. Tối Ưu Tốc Độ Gửi & Hiển Thị File Nặng (Ảnh, Video, `.zip`)

### Hiện trạng
- Trong [`MessageBubble.tsx`](../src/features/chat/MessageBubble.tsx), thuộc tính `isInlineMedia` đang bật cho cả `image` và `video`. Ngay khi upload xong một video (ví dụ 83 MB), `useDriveMedia` tự động tải ngược lại toàn bộ 83 MB từ Google Drive về RAM trình duyệt để hiển thị `<video>` (tổng lưu lượng mạng tăng gấp đôi: 83 MB lên + 83 MB về).
- Trong [`drive.api.ts`](../src/features/drive-storage/drive.api.ts), `uploadFileToDrive` gửi toàn bộ file qua một request `PUT` duy nhất (`xhr.send(file)`), đồng thời mỗi lần gửi đều tuần tự gọi kiểm tra token, thư mục Drive và xin `Location` URL trước khi truyền dữ liệu.

### Hướng cải tiến
1. **Không tự động tải video khi mở khung chat (Lazy Load Video):**
   - Với `message_type === 'video'`, hiển thị thẻ video kèm tên file, dung lượng và nút **Phát / Tải video**; chỉ gọi `useDriveMedia` khi người dùng bấm xem.
2. **Dùng Local Preview Cache cho máy vừa gửi (Optimistic Media Cache):**
   - Lưu tạm `URL.createObjectURL(file)` vào Map theo `drive_file_id` ngay sau khi upload xong trên trình duyệt hiện tại, giúp ảnh/video hiện lên ngay lập tức mà không cần tải ngược lại từ Google Drive.
3. **Tùy chọn nén ảnh phía client trước khi upload:**
   - Thêm tùy chọn nén nhẹ ảnh (Canvas / WebP) khi gửi nhanh, kèm nút giữ **Ảnh gốc** khi cần lưu chất lượng cao.
4. **Cache `driveFolderId` & kiểm tra token sớm:**
   - Lưu sẵn `drive_folder_id` ngay sau lần đăng nhập đầu tiên để bỏ qua bước query thư mục ở những lần gửi sau.

### Thư viện & API đề xuất
- **`browser-image-compression`** (`~19.2 kB` gzipped): Nén ảnh phía client trước khi upload (giảm kích thước về ~1 MB hoặc theo `maxWidthOrHeight`), mặc định chạy trong **Web Worker** (`useWebWorker: true`) nên không làm đơ UI khi nén nhiều ảnh.
- **Native Browser APIs** (`URL.createObjectURL`, `IntersectionObserver`): Không cần cài thêm thư viện cho Lazy Load Video hay Optimistic Media Cache; lưu `ObjectURL` vào `Map` trong RAM và `revokeObjectURL` khi unmount/clear để tránh rò rỉ bộ nhớ.

---

## 2. Chạy Song Song & Không Khóa Khung Nhập Khi Đang Gửi File

### Hiện trạng
- Trong [`ChatInput.tsx`](../src/features/chat/ChatInput.tsx), hàm `handleSubmit` giữ trạng thái `sending = true` và `await onSendFiles(...)` cho đến khi toàn bộ file upload xong mới mở khóa. Khi đó người dùng bị khóa cả nút gửi tin nhắn chữ lẫn nút chọn thêm file (`disabled={disabled || sending}`).
- Trong [`chat.hook.ts`](../src/features/chat/chat.hook.ts), vòng lặp `for (let i = 0; i < files.length; i += 1)` đang `await uploadSingleFile(...)` tuần tự từng file một, chưa tận dụng chạy song song.

### Hướng cải tiến
1. **Chuyển sang Background Upload Queue (Không chặn UI):**
   - `ChatInput` chỉ cần đẩy danh sách file vào hàng đợi và giải phóng `sending = false` ngay lập tức để người dùng tiếp tục nhắn chữ hoặc gửi thêm file khác trong lúc file nặng đang tải ngầm.
2. **Upload song song có giới hạn (Concurrency Pool):**
   - Dùng worker pool chạy tối đa **2–3 file cùng lúc** thay vì chờ lần lượt từng file.
3. **Hỗ trợ hủy từng file đang upload:**
   - Gắn `xhr.abort()` vào từng item trong `uploads` để người dùng có thể bấm **Hủy** nếu lỡ chọn nhầm file quá nặng.

### Thư viện & API đề xuất
- **`p-queue`** (`~3.5 kB` gzipped) hoặc **`p-limit`** (`~1 kB` gzipped):
  - Chọn **`p-limit`** nếu chỉ cần giới hạn số file upload đồng thời (ví dụ `pLimit(3)` chạy tối đa 3 file cùng lúc), cực nhẹ và kết hợp trực tiếp với `AbortController` / `xhr.abort()`.
  - Chọn **`p-queue`** nếu muốn có thêm tính năng hàng đợi đầy đủ (tạm dừng/tiếp tục hàng đợi, ưu tiên tin nhắn/ảnh nhỏ lên trước file video lớn, theo dõi sự kiện `idle`/`active`).
- **Native `AbortController`**: Kết hợp với `XMLHttpRequest` / `fetch` để hủy từng file đang tải ngầm mà không ảnh hưởng tới các file khác trong hàng đợi.

---

## 3. Xử Lý Khi Thoát App / Khóa Màn Hình / Rớt Mạng Giữa Chừng

### Hiện trạng
- File đang được gửi qua một kết nối `XMLHttpRequest` duy nhất giữ nguyên file lớn. Khi người dùng trên điện thoại thoát ra ngoài app, khóa màn hình, chuyển tab hoặc mạng chập chờn, hệ điều hành/trình duyệt sẽ ngắt kết nối và toàn bộ phần đã upload trước đó bị hủy, báo lỗi gửi file.

### Hướng cải tiến
1. **Chia nhỏ Chunk Resumable Upload (`Content-Range`) + Lưu phiên vào `IndexedDB` / `localStorage`:**
   - Google Drive Resumable Upload giữ `uploadUrl` (`Location`) sống tới **7 ngày**.
   - Chia file nặng thành các chunk nhỏ (ví dụ **8 MB hoặc 16 MB/chunk**).
   - Lưu `{ tempId, fileName, fileSize, uploadUrl }` vào `localStorage`. Nếu bị ngắt mạng giữa chừng, app gửi request kiểm tra `Content-Range: bytes */<totalSize>` để lấy vị trí byte cuối cùng Drive đã nhận, sau đó **gửi tiếp từ chunk bị đứt** (khi người dùng chọn lại file hoặc mở lại tab trên PC) thay vì upload lại từ `0%`.
2. **Tự động thử lại (Auto-Retry với Exponential Backoff):**
   - Khi gặp lỗi mạng tạm thời (`status === 0` hoặc `5xx`) hoặc sự kiện `window` `online` kích hoạt trở lại, tự động retry chunk hiện tại tối đa 3–5 lần trước khi báo lỗi.
3. **Cảnh báo trước khi đóng tab (`beforeunload`):**
   - Hiển thị hộp thoại xác nhận trên trình duyệt nếu người dùng bấm đóng tab trong lúc vẫn còn file đang upload dở.
4. **Lưu ý giới hạn PWA trên di động:**
   - iOS Safari hiện hạn chế Service Worker Background Sync khi app bị thoát hẳn ra nền. Vì vậy, kết hợp **Chunked Resumable Upload (8–16 MB/chunk)** + **Auto-Retry** + **giữ màn hình sáng (Screen Wake Lock API khi đang upload file lớn)** là phương án ổn định nhất trên cả iOS, Android và PC.

### Thư viện & API đề xuất
- **`idb-keyval`** (`~573 bytes` full / `~295 bytes` cho `get`/`set`): Wrapper Promise siêu nhẹ cho `IndexedDB`, dùng để lưu phiên upload dở (`{ tempId, fileName, fileSize, uploadUrl, uploadedBytes }`) bền vững hơn `localStorage` và không chặn main thread.
- **`p-retry`** (`~1.5–2 kB` gzipped): Hỗ trợ retry từng chunk theo **Exponential Backoff** kèm `AbortSignal` (tương thích hủy upload giữa chừng). *(Hoặc có thể tự viết helper ~20 dòng nếu muốn 0 dependency).*
- **Native Browser APIs:**
  - `navigator.wakeLock.request('screen')` (**Screen Wake Lock API**) để giữ màn hình không tắt khi đang gửi video/file lớn trên điện thoại.
  - Sự kiện `window` `online` & `beforeunload` để tự động nối lại chunk khi có mạng và cảnh báo trước khi đóng tab.
- **Lưu ý không dùng `tus-js-client` / Uppy Tus:** Google Drive Resumable Upload dùng giao thức riêng (`PUT` kèm header `Content-Range` và mã phản hồi `308 Resume Incomplete`), không dùng chuẩn `tus`, nên viết wrapper chunk nhỏ trực tiếp trên `XMLHttpRequest`/`fetch` sẽ gọn và chuẩn xác hơn nhiều.

---

## 4. Hiển Thị Dung Lượng Google Drive Còn Lại

### Hiện trạng
- Ứng dụng chưa lấy và hiển thị thông tin dung lượng đã dùng / còn trống của tài khoản Google Drive (15 GB Free), nên người dùng không biết còn bao nhiêu chỗ trống trước khi gửi file nặng (video, `.zip`).

### Hướng cải tiến
1. **Gọi Google Drive `about` API lấy `storageQuota`:**
   - Gọi `GET https://www.googleapis.com/drive/v3/about?fields=storageQuota` bằng `accessToken` hiện tại để lấy `limit` (tổng dung lượng) và `usage` (đã sử dụng). *(Khi triển khai cần kiểm tra lại phạm vi scope hiện tại `drive.file` có đọc được `storageQuota` hay cần bổ sung scope `drive.metadata.readonly`)*
2. **Hiển thị thanh dung lượng trên [`ChatHeader.tsx`](../src/features/chat/ChatHeader.tsx):**
   - Hiển thị gọn dạng badge hoặc thanh progress nhỏ (ví dụ: `Còn 12.4 GB / 15 GB`), tự cập nhật lại sau khi upload hoặc xóa file.
   - Đổi màu cảnh báo (vàng/đỏ) khi dung lượng sử dụng vượt ngưỡng (ví dụ `> 85%`).
3. **Kiểm tra dung lượng trước khi gửi file:**
   - So sánh `file.size` với dung lượng còn lại để cảnh báo sớm nếu file vượt quá chỗ trống trên Drive.

### Thư viện & API đề xuất
- **Không cần cài thêm thư viện** — gọi trực tiếp Google Drive API v3 `GET https://www.googleapis.com/drive/v3/about?fields=storageQuota` bằng `fetch` với `accessToken` hiện tại.
- **Lưu ý về OAuth Scope:** Scope hiện tại `https://www.googleapis.com/auth/drive.file` **được Google Drive API v3 hỗ trợ hợp lệ cho phương thức `about.get`** để đọc `storageQuota` của tài khoản, nên chưa cần xin thêm scope nhạy cảm như `drive.readonly` hay `drive.metadata.readonly` (khi triển khai thực tế vẫn nên test xác nhận lại với tài khoản Google thường).

---

## Bảng Tổng Hợp Thư Viện & API Đề Xuất

| Hạng mục | Gói / API đề xuất | Kích thước (gzipped) | Vai trò chính |
| :--- | :--- | :--- | :--- |
| Nén ảnh client | `browser-image-compression` | ~19.2 kB | Nén & resize ảnh qua Web Worker, không đơ UI |
| Hàng đợi & song song | `p-limit` (hoặc `p-queue`) | ~1 kB (`~3.5 kB`) | Giới hạn 2–3 upload chạy song song, hỗ trợ queue/pause |
| Lưu phiên upload dở | `idb-keyval` | ~0.3–0.6 kB | Lưu `uploadUrl` & tiến độ chunk vào `IndexedDB` |
| Auto-retry chunk | `p-retry` | ~1.5–2 kB | Retry chunk lỗi mạng theo Exponential Backoff + `AbortSignal` |
| Giữ sáng & cache tạm | Native Web APIs | 0 kB | `URL.createObjectURL`, `AbortController`, `WakeLock`, `online`/`beforeunload` |
| Dung lượng Drive | Google Drive `about.get` | 0 kB | Gọi trực tiếp `GET /drive/v3/about?fields=storageQuota` |

> **Tổng dung lượng bundle tăng thêm (nếu cài đủ cả 4 gói):** chỉ khoảng **~22–25 kB gzipped**, toàn bộ là pure ESM / tree-shakeable, tương thích tốt với Next.js App Router (Client Components).

---

## Thứ Tự Ưu Tiên Thực Hiện

1. **`[x]` Đã hoàn thành — Ưu tiên 1 (Nhanh, hiệu quả ngay):** Mở khóa `ChatInput` để gửi tin nhắn song song (hàng đợi tối đa 3 file + cache `driveFolderId` theo phiên) + tắt auto-download cho `video` trong `MessageBubble` (`MessageMedia`) + dùng local preview cache (`drive.cache.ts`) cho ảnh/video vừa gửi.
2. **`[x]` Đã hoàn thành — Ưu tiên 2:** Hiển thị dung lượng Google Drive còn lại trên `ChatHeader` (kèm kiểm tra quota trước khi gửi & tự cập nhật sau upload/xóa) + chia chunk 8 MB (`Content-Range` + `308`) cho `uploadFileToDrive` + Auto-retry Exponential Backoff / chờ `online` khi rớt mạng + nút Hủy upload (`AbortController`).
3. **`[x]` Đã hoàn thành — Ưu tiên 3:** Lưu phiên upload dở vào `localStorage` để Resume (`queryResumableUploadOffset` + `<ResumableBanner />`) + Screen Wake Lock (`useActiveUploadGuards`) + cảnh báo `beforeunload`.
