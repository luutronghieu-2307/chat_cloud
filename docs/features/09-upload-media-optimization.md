# Hộp Đen 09 — Tối Ưu Upload Song Song, Lazy Video & Local Cache

```mermaid
flowchart LR
    In["Chọn nhiều file / video 83 MB + gõ tin nhắn tiếp"] --> Input["ChatInput (không khóa UI)"]
    Input --> Queue["useChatUploadQueue (tối đa 3 luồng + cache folderId)"]
    Queue -->|"Lưu ObjectURL ảnh/video vừa gửi"| Cache["drive.cache (Map tối đa 50 file)"]
    Queue -->|"Lưu metadata"| DB["Supabase + Realtime"]
    Cache -->|"Máy vừa gửi: 0 byte tải lại"| Media["MessageMedia (hiện ngay / video lazy-load trên máy khác)"]
    DB --> Media
```

## Input / Output Mẫu

| Hộp đen | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `cacheLocalMediaFile` | `"drv_vid_1"`, `File("clip.mp4")` | `"blob:http://localhost:3000/abc"` *(lưu Map tối đa 50 mục)* | Lưu tạm preview cục bộ ngay khi vừa upload xong |
| `getCachedMediaUrl` / `hasCachedMedia` | `"drv_vid_1"` | `"blob:..."` / `true` *(hoặc `null` / `false`)* | Kiểm tra nhanh xem máy hiện tại đã có sẵn file trong RAM chưa |
| `revokeCachedMediaUrl` / `clearLocalMediaCache` | `"drv_vid_1"` *(khi xóa tin)* / *(khi đăng xuất)* | Thu hồi `ObjectURL`, xóa khỏi Map | Giải phóng RAM trình duyệt, tránh rò rỉ bộ nhớ |
| `useChatUploadQueue` | `[f1, f2, f3, f4]` *(4 file)* + `driveFolderId` | Chạy song song **tối đa 3 file/lượt**, chỉ hỏi Drive `findOrCreateAppFolder` **1 lần** | Giảm thời gian chờ & bỏ request dư thừa mỗi lần gửi |
| `<ChatInput />` | Bấm Gửi file `83 MB` -> gõ tiếp `"Đang gửi nhé"` | Ô nhập **mở khóa tức thì**, tin chữ đi ngay trong lúc file vẫn tải ngầm | Không bị đơ/khóa khung chat khi gửi file nặng |
| `<MessageMedia />` | Video từ máy khác *(chưa có trong `drive.cache`)* | Hiện thẻ `clip.mp4 (83 MB)` + nút **Phát video** *(chỉ tải khi bấm)* | Tiết kiệm 100% băng thông tải video nếu chưa xem |

## Luồng So Sánh Trước / Sau (Ví Dụ Video `83 MB`)

| Kịch bản | Trước tối ưu | Sau tối ưu (Ưu tiên 1) |
| :--- | :--- | :--- |
| **Máy vừa gửi video `83 MB`** | Upload `83 MB` lên Drive -> `useDriveMedia` tự tải ngược `83 MB` về RAM (**tổng `166 MB`**) | Upload `83 MB` lên Drive -> `cacheLocalMediaFile` giữ `ObjectURL` sẵn trong RAM (**`0 MB` tải lại**) |
| **Máy khác mở khung chat** | Tự động tải hết toàn bộ video trong lịch sử về RAM cùng lúc | Chỉ hiện thẻ tên + dung lượng + nút **Phát video**; bấm mới gọi `useDriveMedia` |
| **Đang gửi 4 file cùng lúc** | Chạy tuần tự 1-1 + khóa `ChatInput` + hỏi lại folder Drive 4 lần | Chạy song song 3 luồng + gõ tin/gửi thêm bình thường + chỉ check folder 1 lần |

**Phụ thuộc:** `drive-storage` (`drive.cache.ts`, `drive.hook.ts`) & `chat` (`chat.upload.hook.ts`, `ChatInput.tsx`, `MessageMedia.tsx`).

