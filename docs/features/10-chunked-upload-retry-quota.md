# Hộp Đen 10 — Upload Chia Chunk, Auto-Retry, Hủy Upload & Dung Lượng Drive

```mermaid
flowchart LR
    Header["ChatHeader (useDriveQuota -> GET /about?fields=storageQuota)"] -->|"remainingQuotaBytes"| Guard["partitionFilesByQuota (chặn file vượt chỗ trống)"]
    Guard -->|"File hợp lệ + AbortController"| Upload["uploadFileToDrive (chia chunk 8 MB, Content-Range + 308)"]
    Upload -->|"Lỗi mạng / 5xx / mất mạng"| Retry["runChunkWithRetry (Exponential Backoff 4 lần + chờ 'online')"]
    Retry --> Upload
    UI["Nút Hủy trên ChatWindow"] -->|"cancelUpload(tempId)"| Upload
    Upload -->|"Hoàn tất / Xóa file"| Refresh["refreshQuota() cập nhật lại thanh dung lượng"]
```

## Input / Output Mẫu

| Hộp đen | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `fetchDriveStorageQuota` | `"ya29..."` | `{ limit: 16106127360, usage: 3221225472, remaining: 12884901888, usagePercent: 20 }` | Đọc tổng & phần đã dùng trên Google Drive |
| `useDriveQuota` | `userId="u1"`, `getValidToken` | `{ quota, loading, error, refreshQuota }` | Tự tải dung lượng + retry `401` + làm mới khi upload/xóa |
| `uploadFileToDrive` | `File("clip.mp4", 20 MB)`, `token`, `folderId`, `onProgress`, `{ signal }` | Chia 3 chunk (`8+8+4 MB`) gửi `Content-Range`, nhận `308`, cuối cùng trả `{ id, name, mimeType, size }` | Upload file lớn ổn định trên mạng yếu & hỗ trợ hủy |
| `runChunkWithRetry` | Chunk lỗi `status: 0` hoặc `503` *(hoặc offline)* | Chờ `1s -> 2s -> 4s -> 8s` *(hoặc sự kiện `online`)* rồi thử lại chunk hiện tại | Tự phục hồi rớt mạng tạm thời mà không gửi lại từ đầu |
| `cancelUpload` | `"1733-1-heavy.zip"` *(đang chạy hoặc chờ hàng đợi)* | Gọi `controller.abort()` -> `xhr.abort()`, xóa thẻ khỏi `uploads`, **không báo lỗi đỏ** | Hủy từng file nhầm/nặng mà không ảnh hưởng file khác |
| `partitionFilesByQuota` | `[video 5 GB, note.txt]`, `remaining = 1 GB` | `acceptedFiles: [note.txt]`, `quotaErrorMessage: "Dung lượng ... không đủ cho video"` | Cảnh báo sớm trước khi tốn băng thông upload |
| `<ChatHeader />` | `driveQuota` *(`usagePercent`: 20% / 88% / 97%)* | Badge `Còn X / Y` kèm thanh màu xanh / vàng (`>= 85%`) / đỏ (`>= 95%`) | Theo dõi dung lượng Drive trực quan ngay trên thanh chat |

**Phụ thuộc:** `drive-storage` (`drive.api.ts`, `drive.upload.ts`, `drive.retry.ts`, `drive.hook.ts`) & `chat` (`chat.upload.hook.ts`, `chat.upload.utils.ts`, `ChatHeader.tsx`, `ChatWindow.tsx`, `ChatPage.tsx`). **Đã xóa code cũ:** Hàm `uploadFileToDrive` dạng single-`PUT` trong `src/features/drive-storage/drive.api.ts` *(đã tách và nâng cấp sang `drive.upload.ts`)*.

