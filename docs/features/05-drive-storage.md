# Hộp Đen 05 — Lưu Trữ Google Drive (`drive-storage`)

```mermaid
flowchart LR
    In["File: tailieu.zip (50 MB) | driveFileId: 'drv_123' + Token 'ya29...'"] --> Box["Resumable Upload + Folder PersonalCloudChat + Blob Viewer + Delete"]
    Box --> Out["onProgress(0..100%) + { id: 'drv_123' } | 'blob:http://...' | Xóa file"]
```

## Input / Output Mẫu

| Hàm / Hook | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `findOrCreateAppFolder` | `"ya29..."`, `"fld_old"` *(hoặc `null`)* | `"1AbC_PersonalCloudChat_Id"` | Kiểm tra / tìm / tạo thư mục `PersonalCloudChat` |
| `uploadFileToDrive` | `File("backup.zip")`, `"ya29..."`, `"fld_1"`, `p => setPct(p)`, `{ signal }` | Chia chunk 8 MB (`Content-Range` + `308`), tự lưu/dò offset để resume qua phiên, auto-retry & hỗ trợ hủy |
| `queryResumableUploadOffset` / `listResumableSessions` | `"https://upload.drive/..."` *(hoặc `fingerprint`)* | `{ done: false, nextOffset }` / `DriveResumableSession[]` *(TTL 6 ngày)* | Lưu phiên upload dở vào `localStorage` & dò byte cuối cùng trên Drive |
| `useResumableSessions` | *(Không tham số)* | `DriveResumableSession[]` đồng bộ đa tab (`useSyncExternalStore`) | Cung cấp danh sách file bị gián đoạn cho giao diện |
| `fetchDriveStorageQuota` | `"ya29..."` | `{ limit, usage, remaining, usagePercent }` | Lấy dung lượng Google Drive qua `about.get` |
| `useDriveQuota` | `"u1"`, `getValidToken` | `{ quota, loading, error, refreshQuota }` | Hook đọc & làm mới dung lượng Drive *(tự retry `401`)* |
| `fetchDriveFileBlobUrl` | `"drv_99"`, `"ya29..."` | `"blob:http://localhost:3000/uuid"` | Tải ảnh/video riêng tư để xem (không cần public link) |
| `downloadDriveFile` | `"drv_99"`, `"backup.zip"`, `"ya29..."` | Trình duyệt tự tải file `"backup.zip"` về máy | Tải file về máy rồi tự giải phóng RAM |
| `deleteDriveFile` | `"drv_99"`, `"ya29..."` | Xóa file trên Drive *(đã mất / 404 vẫn coi là xong)* | Xóa file đồng bộ khi xóa tin nhắn |
| `useDriveMedia` | `"drv_99"`, `getValidToken`, `enabled=true` | `{ blobUrl: "blob:...", loading: false, error: null }` | Ưu tiên lấy `drive.cache` (0 request); nếu chưa có mới tải Drive & tự retry `401` |
| `cacheLocalMediaFile` / `getCachedMediaUrl` / `hasCachedMedia` | `"drv_99"`, `File` / `Blob` | `"blob:http://..."` *(LRU tối đa 50 mục)* | Cache preview cục bộ sau upload để không tải lại từ Drive |
| `revokeCachedMediaUrl` / `clearLocalMediaCache` | `"drv_99"` / *(logout)* | Thu hồi `ObjectURL` và xóa cache | Giải phóng RAM khi xóa tin nhắn hoặc đăng xuất |

**Phụ thuộc:** Không import feature khác. **Đã xóa code cũ:** `src/lib/googleDrive.ts`, `src/lib/supabase.ts`, hàm `uploadFileToDrive` cũ trong `drive.api.ts` *(đã chuyển sang `drive.upload.ts` + `drive.retry.ts`)*. **Export:** Tất cả hàm/hook trên + `DriveHttpError`, `DriveUploadAbortedError`.
