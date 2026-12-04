# Personal Cloud Chat (PWA)

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth_%7C_DB_%7C_Realtime-3FCF8E?logo=supabase&logoColor=white)
![Google Drive API](https://img.shields.io/badge/Google_Drive-API_v3-4285F4?logo=googledrive&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-Tested-6E9F18?logo=vitest&logoColor=white)

Ứng dụng Web/PWA lưu trữ cá nhân theo phong cách khung chat **Zalo ("Cloud của tôi") / Messenger** dành riêng cho **1 người dùng duy nhất**. Hỗ trợ gửi tin nhắn chữ, link, ảnh, video và file `.zip` đồng bộ tức thì giữa máy tính và điện thoại qua **Supabase Realtime**, đồng thời lưu trữ toàn bộ file trực tiếp lên **Google Drive cá nhân (15 GB miễn phí)** mà không cần thuê VPS.

---

## Tính Năng Nổi Bật

- **Đồng bộ tức thì PC ↔ Điện thoại:** Sử dụng Supabase Realtime (`postgres_changes`), gửi tin nhắn/file từ máy tính là điện thoại tự cập nhật ngay lập tức.
- **Upload trực tiếp lên Google Drive (vượt giới hạn 4.5 MB của Vercel):** Sử dụng Google Drive **Resumable Upload** trực tiếp từ trình duyệt kèm thanh tiến trình `%`, tự động gom file vào thư mục `PersonalCloudChat` riêng biệt (scope `drive.file`).
- **Tự động gia hạn Google Access Token:** Route `/api/google/refresh` kết hợp `user_tokens` (bảo vệ bằng RLS) tự động làm mới token khi hết hạn 1 giờ, không cần đăng nhập lại liên tục.
- **Khóa bảo mật 1 người dùng (Single-Owner Vault):** Kiểm tra chặt chẽ ở cả tầng UI và PostgreSQL **Row Level Security (RLS)** chỉ cho phép duy nhất 1 Gmail chủ sở hữu truy cập.
- **Trải nghiệm khung chat tiện lợi:** Hỗ trợ dán ảnh trực tiếp (`Ctrl+V`), kéo-thả file, xem ảnh/video bằng Lightbox, tải file riêng tư qua Blob URL và xóa đồng bộ cả Database lẫn Google Drive.
- **Tìm kiếm & Lọc nhanh:** Tìm kiếm tin nhắn và tên file (index `pg_trgm`, debounce 300ms) kèm bộ lọc **Tất cả / Ảnh & Video / File / Link**.
- **Cài đặt như App trên điện thoại (PWA):** Hỗ trợ `manifest.ts`, icon chuẩn iOS/Android và bố cục tối ưu cho bàn phím di động.

---

## Kiến Trúc Hệ Thống (0đ/tháng)

```mermaid
flowchart LR
    Client["Trình duyệt / PWA (PC & Mobile)"]
    Vercel["Vercel Free (Next.js UI + /api/google/refresh)"]
    Supabase["Supabase Free (Auth + PostgreSQL RLS + Realtime)"]
    Drive["Google Drive 15 GB (Drive API v3)"]

    Client -->|"1. Giao diện & làm mới Google Token"| Vercel
    Client <-->|"2. Tin nhắn, metadata & Realtime sync"| Supabase
    Client -->|"3. Direct Resumable Upload (ảnh, video, .zip)"| Drive
    Drive -->|"4. Xem / tải file riêng tư qua Bearer Token"| Client
```

---

## Cấu Trúc Thư Mục

```text
personal-cloud-chat/
├── src/
│   ├── app/                  # Next.js App Router (page, login, manifest, /api/google/refresh, /api/health)
│   ├── features/             # Các module tính năng độc lập
│   │   ├── auth/             # Đăng nhập Google, Single-Owner guard, auto-refresh token
│   │   ├── chat/             # Khung chat, Realtime sync, Lightbox, kéo-thả & paste ảnh
│   │   ├── drive-storage/    # Resumable Upload %, Blob URL, xóa file trên Google Drive
│   │   ├── google-auth/      # Service & Router phía server đổi refresh_token
│   │   └── search-filter/    # SearchBar (debounce) & FilterTabs
│   ├── components/           # Shared UI components
│   ├── config/               # Cấu hình biến môi trường & Supabase client
│   └── utils/                # Xử lý định dạng dung lượng, ngày giờ, tách link
├── supabase/
│   └── schema.sql            # SQL tạo bảng, index pg_trgm, RLS và bật Realtime
├── scripts/
│   └── setup_and_run.sh      # Script quản trị Docker kèm Terminal Menu
├── docs/                     # Tài liệu hướng dẫn, kiến trúc hộp đen & báo cáo bảo mật
├── Dockerfile                # Multi-stage Docker build (dev / production)
├── docker-compose.yml        # Cấu hình chạy container + healthcheck
└── run.sh                    # Điểm khởi chạy nhanh Docker menu
```

---

## Chuẩn Bị Trước Khi Chạy

1. **Cấu hình Supabase:**
   - Tạo project trên [Supabase](https://supabase.com/).
   - Mở [`supabase/schema.sql`](./supabase/schema.sql), thay `'your-email@gmail.com'` bằng Gmail Google Drive của bạn rồi chạy trong **Supabase → SQL Editor**.
   - Vào **Authentication → Sign In / Providers → Google**, bật đăng nhập Google và lấy **Callback URL**.
2. **Cấu hình Google Cloud Console:**
   - Bật **Google Drive API**.
   - Cấu hình **OAuth consent screen** (External), thêm scope `https://www.googleapis.com/auth/drive.file` và thêm Gmail của bạn vào **Test users**.
   - Tạo **OAuth 2.0 Client ID (Web application)**, thêm `http://localhost:3000` vào *Authorized JavaScript origins* và dán Callback URL của Supabase vào *Authorized redirect URIs*.
   - Dán `Client ID` và `Client Secret` ngược lại vào Supabase Google Provider.
3. **Tạo file biến môi trường:**
   ```bash
   cp .env.example .env
   ```
   Điền đủ 5 giá trị vào `.env`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-or-publishable-key>
   NEXT_PUBLIC_OWNER_EMAIL=<your-google-drive-email@gmail.com>
   GOOGLE_CLIENT_ID=<google-oauth-client-id>
   GOOGLE_CLIENT_SECRET=<google-oauth-client-secret>
   ```

> Xem hướng dẫn cấu hình chi tiết từng bước tại [`docs/GUIDE.md`](./docs/GUIDE.md).

---

## Cách Chạy Bằng Docker (Khuyến Nghị)

Dự án đã cấu hình sẵn `Dockerfile`, `docker-compose.yml` (tự đọc `.env` / `.env.local`, có hot-reload và healthcheck tại `/api/health`).

### Cách 1: Dùng script quản lý có Menu tương tác
```bash
chmod +x run.sh
./run.sh
```
Menu hỗ trợ sẵn các thao tác:
- `1` / `2`: Xem log realtime
- `3`: Chạy toàn bộ Unit Test + Coverage trong container
- `4` / `6`: Khởi động lại hoặc rebuild image
- `5`: Mở shell (`sh`) bên trong container để debug
- `7`: Dừng toàn bộ service an toàn (`docker compose down`)

### Cách 2: Chạy trực tiếp bằng Docker Compose
```bash
# Build và chạy ở chế độ nền
docker compose up --build -d

# Xem log
docker compose logs -f

# Dừng container
docker compose down
```

Mở trình duyệt tại: **http://localhost:3000**

---

## Cách Chạy Local (Không Dùng Docker) & Kiểm Thử

Yêu cầu **Node.js >= 20**.

```bash
npm install
npm run dev            # Chạy development server tại http://localhost:3000
npm run lint           # Kiểm tra ESLint
npm run test:coverage  # Chạy bộ test Vitest & xem coverage
npm run build          # Build bản production
```

---

## Hướng Dẫn Deploy Lên Vercel (Production)

1. **Push mã nguồn lên GitHub** *(file `.env` đã nằm trong `.gitignore`, không bị đẩy lên)*.
2. **Import vào Vercel:**
   - Truy cập [Vercel](https://vercel.com/) → **Add New Project** → chọn repository GitHub này.
   - Mở mục **Environment Variables**, thêm đủ **5 biến** giống trong `.env`:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `NEXT_PUBLIC_OWNER_EMAIL`
     - `GOOGLE_CLIENT_ID`
     - `GOOGLE_CLIENT_SECRET`
   - Bấm **Deploy** để nhận domain dạng `https://<ten-app>.vercel.app`.
3. **Cập nhật domain Vercel cho Google Cloud & Supabase (Bắt buộc):**
   - **Google Cloud Console → OAuth Client ID → Authorized JavaScript origins:** thêm `https://<ten-app>.vercel.app` *(không có dấu `/` ở cuối)*.
   - **Supabase → Authentication → URL Configuration:**
     - **Site URL:** đặt thành `https://<ten-app>.vercel.app`
     - **Redirect URLs:** thêm `https://<ten-app>.vercel.app/**`
4. **Cài lên điện thoại (PWA):**
   - Mở link `https://<ten-app>.vercel.app` bằng **Chrome** (Android) hoặc **Safari** (iOS).
   - Chọn **Thêm vào màn hình chính (Add to Home Screen)** để sử dụng như ứng dụng native.

---

## Tài Liệu Kỹ Thuật & Bảo Mật

- [`docs/GUIDE.md`](./docs/GUIDE.md) — Tài liệu kiến trúc & hướng dẫn cấu hình chi tiết
- [`docs/features/README.md`](./docs/features/README.md) — Tài liệu hộp đen (Input / Output / Luồng xử lý) của từng tính năng
- [`docs/security.md`](./docs/security.md) — Báo cáo rà soát bảo mật theo OWASP Top 10
- [`docs/STATUS.md`](./docs/STATUS.md) — Bảng theo dõi tiến độ toàn bộ task
