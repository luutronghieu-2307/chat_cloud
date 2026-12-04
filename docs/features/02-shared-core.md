# Hộp Đen 02 — Shared Core (`config`, `utils`, `components`)

```mermaid
flowchart LR
    In["1572864 bytes | '2026-12-04T08:05Z' | 'xem https://a.com,'"] --> Box["Shared Core (env + supabase + ut_file + ut_date + UI)"]
    Box --> Out["'1.5 MB' | 'Hôm nay 15:05' | ['https://a.com']"]
```

## Input / Output Mẫu

| Hộp đen | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `getPublicEnv()` | `.env.local` | `{ supabaseUrl, supabaseAnonKey, ownerEmail: "ban@gmail.com" }` | Đọc cấu hình public, ép lowercase |
| `isSupabaseConfigured()` | `"https://your-project-ref..."` | `false` *(thay bằng URL thật → `true`)* | Báo chưa điền `.env.local` |
| `getGoogleServerEnv()` | `process.env.GOOGLE_*` | `{ clientId, clientSecret }` | Đọc secret Google chỉ ở server |
| `createAuthenticatedSupabaseClient` | `"eyJhbG..."` *(JWT của user)* | `SupabaseClient` gắn Bearer JWT | Query `user_tokens` đúng chủ qua RLS |
| `formatFileSize(bytes)` | `1536` / `2097152` / `null` | `"1.5 KB"` / `"2 MB"` / `"0 B"` | Đổi byte sang đơn vị dễ đọc |
| `classifyMessageType(mime, name)` | `"image/png"`, `"a.bin"` hoặc `""`, `"b.mov"` | `'image'` / `'video'` / `'file'` | Phân loại tin nhắn để render UI |
| `extractLinks(text)` | `"Link https://a.com/x, ok!"` | `["https://a.com/x"]` | Tách URL sạch bỏ dấu câu cuối |
| `hasLinks(text)` | `"Xem https://a.com"` / `"hello"` | `true` / `false` | Kiểm tra tin có chứa link |
| `sanitizeSearchKeyword(raw)` | `"  zip, (2026)%* "` | `"zip 2026"` *(tối đa 100 ký tự)* | Chặn ký tự phá filter `.or(...)` |
| `formatMessageTime(iso)` | `"2026-12-04T08:05:00Z"` | `"15:05"` *(giờ địa phương)* | Hiển thị giờ dưới bong bóng chat |
| `formatDateDivider(iso)` | Hôm nay / Hôm qua / `"2026-01-09..."` | `"Hôm nay"` / `"Hôm qua"` / `"09/01/2026"` | Nhãn chia nhóm ngày trong chat |
| `isSameCalendarDay(a, b)` | `"2026-12-04T01:00"`, `"2026-12-04T23:00"` | `true` *(khác ngày → `false`)* | Gộp tin nhắn cùng 1 ngày |
| `<LoadingSpinner />` | `label="Đang tải..." size="sm"` | Icon xoay + chữ `"Đang tải..."` | Hiện trạng thái đang xử lý |
| `<ErrorBanner />` | `message="Lỗi mạng" onDismiss={fn}` | Khung đỏ + nút `X` tắt lỗi | Báo lỗi chung có thể đóng |

**Phụ thuộc:** Không import từ `src/features/*`. Được mọi feature sử dụng.
