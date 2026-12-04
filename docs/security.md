# Security Review Report

## Ngày review: 2026-12-04
## Kết quả tổng thể: CLEARED

## Kiểm Tra OWASP Top 10 & Kiến Trúc Bảo Mật

| Hạng mục | Trạng thái | Ghi chú kiểm chứng |
| :--- | :---: | :--- |
| **A01 – Broken Access Control** | PASS | Khóa cứng 1 chủ sở hữu ở cả tầng DB (PostgreSQL RLS trên `messages` & `user_tokens` trong `supabase/schema.sql`), BE (`sv_google_oauth.ts` đối chiếu `NEXT_PUBLIC_OWNER_EMAIL` + dùng `createAuthenticatedSupabaseClient(jwt)`), và FE (`auth.hook.ts` tự `signOut` nếu sai email). |
| **A02 – Cryptographic Failures** | PASS | `GOOGLE_CLIENT_SECRET` chỉ đọc phía server qua `getGoogleServerEnv()`, không có tiền tố `NEXT_PUBLIC_`, không trả về client. Response `/api/google/refresh` đặt `Cache-Control: no-store`. |
| **A03 – Injection** | PASS | Từ khóa tìm kiếm đi qua `sanitizeSearchKeyword` (loại bỏ `,()*%\` và giới hạn 100 ký tự) trước khi đưa vào PostgREST `.or(...)`. Không dùng `dangerouslySetInnerHTML`, link ngoài gắn `rel="noopener noreferrer"`. |
| **A04 – Insecure Design** | PASS | File riêng tư trên Drive giữ ở chế độ private (scope tối thiểu `drive.file`), xem qua `Authorization: Bearer` + Blob URL tạm thời (`URL.revokeObjectURL` khi unmount). |
| **A05 – Security Misconfiguration** | PASS | Docker `runner` chạy bằng non-root user `appuser`. Không hardcode credentials. `.env*` và `rule_code/` được chặn trong `.gitignore` & `.dockerignore`. |
| **A06 – Vulnerable Components** | PASS | `npm install` báo `found 0 vulnerabilities`. |
| **A07 – Auth & Session Failures** | PASS | `/api/google/refresh` bắt buộc Bearer Supabase JWT và verify lại bằng `supabase.auth.getUser(bearerToken)`. |
| **A08 – Data Integrity Failures** | PASS | TypeScript `strict: true`, kiểm tra kiểu và status code cho mọi response Drive / Google OAuth / Supabase. |
| **A09 – Logging & Monitoring** | PASS | Không ghi log secret, `google_refresh_token` hoặc access token. |
| **A10 – SSRF** | PASS | Các URL gọi ngoài cố định tới `oauth2.googleapis.com` và `www.googleapis.com` với ID file đã được `encodeURIComponent`. |

## Tóm Tắt Phát Hiện

| Mức độ | Số lượng | Đã sửa |
| :--- | :---: | :---: |
| Critical | 0 | 0 |
| High | 0 | 0 |
| Medium | 0 | 0 |
| Low | 0 | 0 |

## Handoff

- Từ: Security Reviewer
- Đến: Human (Gate 3 — DevOps & Release)
- Đã hoàn thành: `docs/security.md`
- Critical/High cần sửa: 0 vấn đề
- Kết quả: **CLEARED** (sẵn sàng bàn giao mã nguồn local cho Human tự Push GitHub & Deploy Vercel).

