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
| `uploadFileToDrive` | `File("backup.zip")`, `"ya29..."`, `"fld_1"`, `p => setPct(p)` | `{ id: "drv_99", name: "backup.zip", mimeType: "application/zip", size: 52428800 }` | Upload thẳng lên Drive kèm `%`, vượt giới hạn 4.5 MB |
| `fetchDriveFileBlobUrl` | `"drv_99"`, `"ya29..."` | `"blob:http://localhost:3000/uuid"` | Tải ảnh/video riêng tư để xem (không cần public link) |
| `downloadDriveFile` | `"drv_99"`, `"backup.zip"`, `"ya29..."` | Trình duyệt tự tải file `"backup.zip"` về máy | Tải file về máy rồi tự giải phóng RAM |
| `deleteDriveFile` | `"drv_99"`, `"ya29..."` | Xóa file trên Drive *(đã mất / 404 vẫn coi là xong)* | Xóa file đồng bộ khi xóa tin nhắn |
| `useDriveMedia` | `"drv_99"`, `getValidToken`, `enabled=true` | `{ blobUrl: "blob:...", loading: false, error: null }` | Tải media tự retry 1 lần nếu `401` & tự hủy Blob khi đóng |

**Phụ thuộc:** Không import feature khác. **Đã xóa code cũ:** `src/lib/googleDrive.ts`, `src/lib/supabase.ts`. **Export:** Tất cả hàm trên + `DriveHttpError`.
