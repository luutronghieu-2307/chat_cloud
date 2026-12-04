# Hộp Đen 03 — Backend Google OAuth Refresh & Health (`google-auth`)

```mermaid
flowchart LR
    In["POST /api/google/refresh + Header 'Bearer JWT_Supabase'"] --> Box["Verify JWT + Check Email + Lấy refresh_token (RLS) + Đổi Google"]
    Box --> Out["200 { accessToken: 'ya29...', expiresIn: 3600 } | 401/403/404/500/502"]
```

## Input / Output Mẫu

| Endpoint / Hàm | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `POST /api/google/refresh` | Header `Authorization: Bearer eyJ...` | `200`: `{ accessToken, expiresIn: 3600, tokenType: "Bearer" }` *(kèm `Cache-Control: no-store`)* | Cấp access token mới khi hết 1 giờ |
| `GET /api/health` | *(Không cần)* | `200`: `{ status: "ok", service: "personal-cloud-chat" }` | Cho Docker kiểm tra app còn sống |
| `extractBearerToken(header)` | `"Bearer abc.xyz"` / `"Basic 123"` | `"abc.xyz"` / `null` | Tách chuỗi JWT từ header |
| `exchangeGoogleRefreshToken` | `refreshToken`, `clientId`, `clientSecret` | `{ accessToken: "ya29...", expiresIn: 3600, tokenType: "Bearer" }` | Gọi `oauth2.googleapis.com/token` đổi token |
| `refreshGoogleAccessToken` | `{ authHeader: "Bearer eyJ..." }` | `{ ok: true, status: 200, data }` hoặc `{ ok: false, status: 403, error }` | Khóa đúng email chủ & bảo vệ secret |

### Ví dụ mã trả về của `refreshGoogleAccessToken`:
```ts
200 // Thành công: trả accessToken mới cho trình duyệt
401 // Thiếu Header Bearer hoặc JWT Supabase hết hạn
403 // Email đăng nhập khác NEXT_PUBLIC_OWNER_EMAIL
404 // Bảng user_tokens chưa có google_refresh_token
500 // Thiếu GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trên server
502 // Google từ chối refresh_token hoặc lỗi mạng
```

**Phụ thuộc:** Chỉ dùng `@/config/env.config`, `@/config/supabase.config`. **Export:** `handleGoogleRefreshPost`, `handleHealthGet`.
