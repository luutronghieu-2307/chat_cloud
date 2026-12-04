# Personal Cloud Chat (PWA)

Ứng dụng chat cá nhân (1 người dùng) theo phong cách Zalo **"Cloud của tôi"**: gửi chữ, link, ảnh, video và file `.zip` đồng bộ tức thì giữa PC và điện thoại qua **Supabase Realtime**, lưu trữ file trực tiếp lên **Google Drive cá nhân (15 GB Free)**.

## Tài liệu dự án & Quản lý Hộp đen

- [`docs/GUIDE.md`](./docs/GUIDE.md) — Hướng dẫn cấu hình Google Cloud, Supabase SQL/RLS
- [`docs/STATUS.md`](./docs/STATUS.md) — Bảng theo dõi trạng thái toàn bộ các task
- [`docs/features/README.md`](./docs/features/README.md) — Danh mục tài liệu hộp đen (Input / Output / Tác dụng) từng tính năng
- [`docs/security.md`](./docs/security.md) — Báo cáo rà soát bảo mật OWASP Top 10
- [`supabase/schema.sql`](./supabase/schema.sql) — SQL khởi tạo bảng, index `pg_trgm`, RLS và Realtime
- [`.env.example`](./.env.example) — Mẫu biến môi trường

## Khởi chạy nhanh với Docker (Khuyến nghị)

```bash
./run.sh
# Hoặc:
docker compose up --build
```

## Chạy local & Kiểm thử

```bash
cp .env.example .env.local
# Điền thông tin Supabase & Google OAuth vào .env.local
npm install
npm run dev
npm run lint
npm run test:coverage
npm run build
```
