# Danh Mục Hộp Đen Tính Năng (`docs/features/`)

Mỗi file bên dưới tóm tắt 1 tính năng bằng **sơ đồ luồng ví dụ thực tế** + **bảng Input/Output mẫu ngắn gọn** (không giải thích dài dòng).

| STT | Tính năng | Tài liệu | Nội dung chính |
| :---: | :--- | :--- | :--- |
| 01 | Hạ tầng & Docker | [01-infrastructure-docker.md](./01-infrastructure-docker.md) | `.gitignore`, Vitest $\ge 90\%$, Docker, `./run.sh` |
| 02 | Shared Core | [02-shared-core.md](./02-shared-core.md) | Env, Supabase, format size/ngày, tách link, UI chung |
| 03 | Backend OAuth Refresh | [03-google-auth-api.md](./03-google-auth-api.md) | `/api/google/refresh`, `/api/health` |
| 04 | Frontend Auth | [04-auth.md](./04-auth.md) | Login Google, khóa 1 email, auto-refresh token |
| 05 | Lưu Trữ Google Drive | [05-drive-storage.md](./05-drive-storage.md) | Folder riêng, Resumable Upload `%`, Blob URL, xóa file |
| 06 | Tìm Kiếm & Lọc Nhanh | [06-search-filter.md](./06-search-filter.md) | `SearchBar` (debounce 300ms), `FilterTabs` |
| 07 | Khung Chat Realtime | [07-chat-realtime.md](./07-chat-realtime.md) | Realtime sync, `Ctrl+V`, kéo thả, Lightbox, xóa đồng bộ |
| 08 | PWA & Mobile UI | [08-pwa-ui.md](./08-pwa-ui.md) | `manifest.ts`, icon cài điện thoại, bàn phím không che ô nhập |
| 09 | Tối Ưu Upload & Media | [09-upload-media-optimization.md](./09-upload-media-optimization.md) | Mở khóa `ChatInput`, pool 3 upload song song, lazy video, local `ObjectURL` cache |
| 10 | Chunked Upload, Retry & Quota | [10-chunked-upload-retry-quota.md](./10-chunked-upload-retry-quota.md) | Thanh dung lượng Drive + chặn file vượt quota + chunk 8 MB (`308`) + auto-retry + nút Hủy upload |
| 11 | Resume Đa Phiên, Wake Lock & Guard | [11-resume-wakelock-guard.md](./11-resume-wakelock-guard.md) | Lưu `uploadUrl` vào `localStorage` để Resume (`bytes */total`) + Wake Lock + cảnh báo `beforeunload` |
