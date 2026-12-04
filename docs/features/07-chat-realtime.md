# Hộp Đen 07 — Khung Chat Realtime & Đa Phương Tiện (`chat`)

```mermaid
flowchart LR
    In["Gõ chữ / Dán ảnh Ctrl+V / Kéo thả .zip / Bấm Xóa"] --> Box["ChatPage + useChatMessages + Realtime + Drive"]
    Box --> Out["PC & Điện thoại nhảy tin tức thì + Thanh % + Lightbox + Xóa cả Drive & DB"]
```

## Input / Output Mẫu

| Hàm / Hook / UI | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `fetchMessages(keyword?)` | `""` hoặc `"zip"` | `ChatMessage[]` xếp cũ → mới *(100 tin hoặc 50 kết quả tìm)* | Tải lịch sử tin nhắn từ Supabase |
| `insertMessage(payload)` | `{ user_id, content: "Alo", message_type: "text" }` | `{ id: "uuid", created_at: "...", ... }` | Lưu tin nhắn chữ hoặc metadata file |
| `deleteMessageRecord(id)` | `"msg-uuid-1"` | Xóa dòng trong `public.messages` | Xóa tin nhắn và báo Realtime |
| `subscribeToMessages` | `{ onInsert, onUpdate, onDelete, onStatusChange }` | Hàm `cleanup()` hủy kênh WebSocket | Nhận tin tức thì từ thiết bị khác |
| `useChatMessages` | `user`, `getValidGoogleToken`, `driveFolderId`, `remainingQuotaBytes`, `searchKeyword` | `{ messages, loading, uploads, realtimeConnected, sendTextMessage, sendFiles, cancelUpload, deleteMessage }` | Bộ não điều phối chat, hàng đợi upload `%`, hủy upload & xóa đồng bộ |
| `useChatUploadQueue` | `files[]`, `caption`, `driveFolderId`, `remainingQuotaBytes` | Pool **tối đa 3 luồng song song** + kiểm tra quota + `AbortController` từng file + `drive.cache` | Tải ngầm nhiều file không chặn UI, hỗ trợ hủy từng file |
| `<ChatHeader />` | `userEmail`, `realtimeConnected={true}`, `driveQuota`, `isSearchOpen` | Thanh trên cùng: `"Cloud của tôi"` + chấm xanh + dung lượng Drive + tìm kiếm + đăng xuất | Hiển thị trạng thái, dung lượng & điều hướng |
| `<ChatWindow />` | `messages`, `uploads: [{ fileName, percent: 65 }]`, `onCancelUpload`, `onDropFiles` | Danh sách tin cuộn cuối + nhãn ngày + khung kéo-thả + thẻ `%` có nút **Hủy** | Hiển thị luồng chat, tiến trình & nút hủy upload |
| `<MessageBubble />` | `message` *(chữ / link / ảnh / video / file `.zip`)* | Link bấm được / `<MessageMedia />` / Nút `Xóa?` 2 bước | Render khung tin nhắn & nút thao tác |
| `<MessageMedia />` | `message` *(ảnh / video / `.zip`)* | Ảnh hiện ngay / Video **lazy-load** (chỉ tải khi bấm **Phát video**, máy vừa gửi hiện luôn) / Thẻ `.zip` | Tối ưu hiển thị & tiết kiệm băng thông |
| `<ChatInput />` | Gõ `Enter` / Dán `Ctrl+V` ảnh / Chọn nhiều file | Đẩy file vào hàng đợi & **mở khóa ô nhập ngay** để tiếp tục gõ tin | Nhập liệu đa phương tiện dính đáy không bị khóa |
| `<MediaLightbox />` | `fileId="drv_img"`, `fileName="anh.png"` | Modal phóng to ảnh toàn màn hình + nút tải + `Esc` để đóng | Xem ảnh nét |
| `<ChatPage />` | *(Kết nối `useAuth` + `useSearchFilter` + `useChatMessages`)* | Giao diện `/` hoàn chỉnh *(tự chuyển `/login` nếu chưa đăng nhập)* | Màn hình chính của ứng dụng |
| `useActiveUploadGuards` | `hasActiveUploads={true/false}` | Bật/tắt Screen Wake Lock & cảnh báo `beforeunload` khi đóng tab | Chống tắt màn hình mobile & mất tiến trình upload |
| `<ResumableBanner />` | `sessions`, `onResumeFiles`, `onDismissSession` | Hiện danh sách file tải dở % + nút chọn lại file để tiếp tục hoặc xóa | Hỗ trợ nối lại file lớn sau khi reload/rớt mạng |

### Mẫu 1 tin nhắn (`ChatMessage`) & 1 tiến trình upload (`UploadProgressItem`):
```ts
// ChatMessage trong bảng public.messages
{ id: "m1", user_id: "u1", content: "File code", message_type: "file", drive_file_id: "drv_9", file_name: "app.zip", file_size: 2048, created_at: "2026-12-04T08:00Z" }

// UploadProgressItem khi đang gửi file lên Drive
{ tempId: "1733-0-app.zip", fileName: "app.zip", fileSize: 2048, percent: 65, status: "uploading" }
```

**Phụ thuộc:** `@/features/auth`, `@/features/drive-storage`, `@/features/search-filter`. **Export:** `ChatPage`, `ChatMessage`, `MessageType`.
