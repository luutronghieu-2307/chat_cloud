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
| `useChatMessages` | `user`, `getValidGoogleToken`, `driveFolderId`, `searchKeyword` | `{ messages, loading, uploads, realtimeConnected, sendTextMessage, sendFiles, deleteMessage }` | Bộ não điều phối chat, upload `%` & xóa đồng bộ |
| `<ChatHeader />` | `userEmail`, `realtimeConnected={true}`, `isSearchOpen` | Thanh trên cùng: `"Cloud của tôi"` + chấm xanh + tìm kiếm + đăng xuất | Hiển thị trạng thái & điều hướng |
| `<ChatWindow />` | `messages`, `uploads: [{ fileName, percent: 65 }]`, `onDropFiles` | Danh sách tin cuộn cuối + nhãn ngày + khung kéo-thả + thẻ `%` | Hiển thị luồng chat & tiến trình |
| `<MessageBubble />` | `message` *(chữ / link / ảnh / video / file `.zip`)* | Link bấm được / Ảnh / Video / Thẻ tải `.zip` / Nút `Xóa?` 2 bước | Render đúng từng loại tin nhắn |
| `<ChatInput />` | Gõ `Enter` / Dán `Ctrl+V` ảnh / Chọn nhiều file | Gửi chữ ngay hoặc hiện pill file chờ gửi kèm nút `X` | Nhập liệu đa phương tiện dính đáy |
| `<MediaLightbox />` | `fileId="drv_img"`, `fileName="anh.png"` | Modal phóng to ảnh toàn màn hình + nút tải + `Esc` để đóng | Xem ảnh nét |
| `<ChatPage />` | *(Kết nối `useAuth` + `useSearchFilter` + `useChatMessages`)* | Giao diện `/` hoàn chỉnh *(tự chuyển `/login` nếu chưa đăng nhập)* | Màn hình chính của ứng dụng |

### Mẫu 1 tin nhắn (`ChatMessage`) & 1 tiến trình upload (`UploadProgressItem`):
```ts
// ChatMessage trong bảng public.messages
{ id: "m1", user_id: "u1", content: "File code", message_type: "file", drive_file_id: "drv_9", file_name: "app.zip", file_size: 2048, created_at: "2026-12-04T08:00Z" }

// UploadProgressItem khi đang gửi file lên Drive
{ tempId: "1733-0-app.zip", fileName: "app.zip", fileSize: 2048, percent: 65, status: "uploading" }
```

**Phụ thuộc:** `@/features/auth`, `@/features/drive-storage`, `@/features/search-filter`. **Export:** `ChatPage`, `ChatMessage`, `MessageType`.
