# Hộp Đen 11 — Resume Upload Đa Phiên, Wake Lock & Cảnh Báo Đóng Tab

```mermaid
flowchart LR
    Upload["uploadFileToDrive (tạo session & lưu chunk vào localStorage)"] -->|"Đang tải"| Guards["useActiveUploadGuards (Wake Lock + beforeunload)"]
    Upload -->|"Rớt mạng / reload tab"| Saved["drive.session (TTL 6 ngày, tối đa 20 phiên)"]
    Saved -->|"useResumableSessions"| Banner["ResumableBanner (Chọn lại để tiếp tục / Xóa)"]
    Banner -->|"Chọn lại cùng file"| Probe["queryResumableUploadOffset (PUT Content-Range: bytes */total)"]
    Probe -->|"308 Range=0..X"| Upload
    Probe -->|"200 / 404"| Finish["Hoàn tất ngay hoặc tạo phiên mới"]
```

## Input / Output Mẫu

| Hộp đen | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `buildUploadSessionFingerprint` | `File("clip.mp4", 83MB, lastModified, "video/mp4")` | `"clip.mp4::87031808::1733000::video/mp4"` | Nhận diện đúng file cũ khi người dùng chọn lại để resume |
| `saveResumableSession` / `listResumableSessions` | `{ fingerprint, uploadUrl, uploadedBytes: 16MB, updatedAt }` | Lưu tối đa 20 phiên vào `localStorage`, tự dọn phiên quá 6 ngày | Giữ tiến độ `uploadUrl` Google Drive qua reload/rớt mạng |
| `queryResumableUploadOffset` | `"https://upload.drive/sess-1"`, `87031808` | `{ done: false, nextOffset: 16777216 }` *(hoặc `{ done: true, fileId }` / `null`)* | Hỏi Drive byte cuối cùng đã nhận (`bytes */total`) để nối tiếp |
| `useResumableSessions` | *(Hook không tham số)* | `DriveResumableSession[]` đồng bộ realtime giữa các tab | Cấp danh sách file tải dở cho UI (`useSyncExternalStore`) |
| `useActiveUploadGuards` | `hasActiveUploads={true}` | Bật `navigator.wakeLock.request('screen')` *(tự xin lại khi mở tab)* + chặn `beforeunload` | Giữ màn hình sáng trên điện thoại & cảnh báo khi đóng tab |
| `<ResumableBanner />` | `sessions: [{ fileName: "clip.mp4", uploadedBytes: 16MB }]` | Thẻ thông báo % đã gửi + nút **Chọn lại để tiếp tục** / nút **Xóa phiên** | Nhắc người dùng nối tiếp nhanh các file từng bị gián đoạn |
| `cancelUploadTask` | `tempId` + bấm nút **Hủy** trên UI | Hủy XHR & **xóa luôn phiên lưu tạm** trong `localStorage` | Không giữ lại banner resume nếu người dùng chủ động hủy |

**Phụ thuộc:** `drive-storage` (`drive.session.ts`, `drive.upload.ts`, `drive.hook.ts`) & `chat` (`chat.guards.hook.ts`, `chat.upload.utils.ts`, `chat.upload.hook.ts`, `ResumableBanner.tsx`, `ChatPage.tsx`). **Code cũ đã xóa:** Không có file bị thay thế hoàn toàn; logic hủy inline trong `chat.upload.hook.ts` được tách sang `cancelUploadTask` trong `chat.upload.utils.ts`.

