# Trạng Thái Dự Án — Personal Cloud Chat (PWA)

- **Giai đoạn hiện tại:** Gate 3 — Hoàn tất code, test, QA & Security local (chờ Human tự Push GitHub & Deploy Vercel)
- **Gate đã qua:** [x] Gate 1 (Requirements & GUIDE.md)  [x] Gate 2 (Architecture & Task Plan)  [x] Gate 3 Local QA & Security
- **Vai trò đang xử lý:** Security / Gate 3 Handover (AI đã hoàn thành phạm vi được phép)
- **Role 10 (Push GitHub & Deploy Vercel):** `HUMAN EXECUTE — AI KHÔNG ĐỘNG VÀO`

---

## Bảng Theo Dõi Task Chi Tiết

| Phase | ID | Tên Task | Trạng thái | Black-Box Doc |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `TASK-001` | Cập nhật `.gitignore` bảo vệ `.env`, `rule_code/` & artifacts | `[x]` DONE | [01-infrastructure-docker.md](./features/01-infrastructure-docker.md) |
| 1 | `TASK-002` | Cấu hình Vitest (`vitest.config.ts`, `test/setup.ts`, `package.json`) | `[x]` DONE | [01-infrastructure-docker.md](./features/01-infrastructure-docker.md) |
| 1 | `TASK-003` | Thiết lập Docker-First (`Dockerfile`, `docker-compose.yml`, `.dockerignore`) | `[x]` DONE | [01-infrastructure-docker.md](./features/01-infrastructure-docker.md) |
| 1 | `TASK-004` | Tạo script quản trị Docker kèm Terminal Menu (`scripts/setup_and_run.sh`, `./run.sh`) | `[x]` DONE | [01-infrastructure-docker.md](./features/01-infrastructure-docker.md) |
| 2 | `TASK-005` | Tạo `src/config/env.config.ts` & `src/config/supabase.config.ts` | `[x]` DONE | [02-shared-core.md](./features/02-shared-core.md) |
| 2 | `TASK-006` | Tạo `src/utils/ut_file.ts` (format size, classify media, extract links, sanitize keyword) | `[x]` DONE | [02-shared-core.md](./features/02-shared-core.md) |
| 2 | `TASK-007` | Tạo `src/utils/ut_date.ts` (format giờ, chia ngày hôm nay/hôm qua) | `[x]` DONE | [02-shared-core.md](./features/02-shared-core.md) |
| 2 | `TASK-008` | Tạo `src/components/LoadingSpinner.tsx` & `src/components/ErrorBanner.tsx` + Unit Tests | `[x]` DONE | [02-shared-core.md](./features/02-shared-core.md) |
| 3 | `TASK-009` | Tạo `google-auth` config & models (`cfg_google_oauth.ts`, `mdl_google_oauth.ts`) | `[x]` DONE | [03-google-auth-api.md](./features/03-google-auth-api.md) |
| 3 | `TASK-010` | Tạo `google-auth` service (`sv_google_oauth.ts`) đổi `refresh_token` an toàn qua RLS | `[x]` DONE | [03-google-auth-api.md](./features/03-google-auth-api.md) |
| 3 | `TASK-011` | Tạo routers & Next.js routes (`/api/google/refresh`, `/api/health`) + Unit Tests | `[x]` DONE | [03-google-auth-api.md](./features/03-google-auth-api.md) |
| 4 | `TASK-012` | Tạo `auth` config, model & API (`auth.config.ts`, `auth.model.ts`, `auth.api.ts`) | `[x]` DONE | [04-auth.md](./features/04-auth.md) |
| 4 | `TASK-013` | Tạo `useAuth` hook (Single-owner guard, lưu refresh token, auto-refresh cache) | `[x]` DONE | [04-auth.md](./features/04-auth.md) |
| 4 | `TASK-014` | Tạo `LoginPage.tsx` & `src/app/login/page.tsx` + Unit Tests | `[x]` DONE | [04-auth.md](./features/04-auth.md) |
| 5 | `TASK-015` | Tạo `drive-storage` config, model & API (Folder `PersonalCloudChat`, Resumable Upload, Blob, Delete) | `[x]` DONE | [05-drive-storage.md](./features/05-drive-storage.md) |
| 5 | `TASK-016` | Tạo `useDriveMedia` hook (tự refresh token khi 401 & revoke Blob URL) | `[x]` DONE | [05-drive-storage.md](./features/05-drive-storage.md) |
| 5 | `TASK-017` | Xóa code cũ thay thế (`src/lib/googleDrive.ts`, `src/lib/supabase.ts`) + Unit Tests | `[x]` DONE | [05-drive-storage.md](./features/05-drive-storage.md) |
| 6 | `TASK-018` | Tạo `search-filter` config, model & hook (`filterMessages`, debounce) | `[x]` DONE | [06-search-filter.md](./features/06-search-filter.md) |
| 6 | `TASK-019` | Tạo `SearchBar.tsx` & `FilterTabs.tsx` (`Tất cả / Ảnh & Video / File / Link`) + Unit Tests | `[x]` DONE | [06-search-filter.md](./features/06-search-filter.md) |
| 7 | `TASK-020` | Tạo `chat` config, model & API (fetch, insert, delete, Realtime `postgres_changes`) | `[x]` DONE | [07-chat-realtime.md](./features/07-chat-realtime.md) |
| 7 | `TASK-021` | Tạo `useChatMessages` hook (Realtime sync, Resumable upload %, delete sync Drive + DB) | `[x]` DONE | [07-chat-realtime.md](./features/07-chat-realtime.md) |
| 7 | `TASK-022` | Tạo UI Chat (`ChatHeader`, `MessageBubble`, `ChatWindow`, `ChatInput`, `MediaLightbox`, `ChatPage`) | `[x]` DONE | [07-chat-realtime.md](./features/07-chat-realtime.md) |
| 7 | `TASK-023` | Cập nhật `src/app/page.tsx` & viết đầy đủ Unit/Component Tests cho `chat` | `[x]` DONE | [07-chat-realtime.md](./features/07-chat-realtime.md) |
| 8 | `TASK-024` | Tạo PWA icons (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`), cập nhật `layout.tsx`, `manifest.ts`, `globals.css` | `[x]` DONE | [08-pwa-ui.md](./features/08-pwa-ui.md) |
| 8 | `TASK-025` | Tạo danh mục tài liệu hộp đen tổng hợp `docs/features/README.md` & cập nhật `README.md` | `[x]` DONE | [README.md](./features/README.md) |
| 8 | `TASK-026` | Verify toàn bộ Lint, Test Coverage ($\ge 90\%$), Production Build & Docker Build | `[x]` DONE | — |
| 8 | `TASK-027` | Security Review OWASP Top 10 & xuất báo cáo `docs/security.md` | `[x]` DONE | [security.md](./security.md) |
| 8 | `TASK-028` | Push GitHub & Deploy lên Vercel | `HUMAN EXECUTE` | — |
