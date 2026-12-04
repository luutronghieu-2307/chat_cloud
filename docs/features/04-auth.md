# Hộp Đen 04 — Frontend Auth & Session Guard (`auth`)

```mermaid
flowchart LR
    In["Bấm 'Đăng nhập Google' + Email: ban@gmail.com"] --> Box["OAuth (scope drive.file) + Khóa 1 chủ + Lưu refresh_token + Cache token"]
    Box --> Out["user: { id, email } + getValidGoogleToken() -> 'ya29...' + Vào trang /"]
```

## Input / Output Mẫu

| Hàm / Hook / UI | Input (Ví dụ) | Output (Ví dụ) | Tác dụng |
| :--- | :--- | :--- | :--- |
| `signInWithGoogle(origin)` | `"http://localhost:3000"` | Mở trang Google OAuth (`drive.file`, `offline`, `consent`) | Đăng nhập & ép Google cấp `refresh_token` |
| `signOutUser()` | *(Không có)* | Xóa phiên Supabase trên trình duyệt | Đăng xuất tài khoản |
| `saveUserRefreshToken` | `"u1"`, `"1//0g_refresh..."` | Lưu/cập nhật vào bảng `user_tokens` | Giữ `refresh_token` cho lần sau |
| `getUserTokenRecord(userId)` | `"u1"` | `{ user_id, google_refresh_token, drive_folder_id: "fld_1" }` | Lấy ID folder Drive đã lưu |
| `updateDriveFolderId` | `"u1"`, `"fld_2"` | Cập nhật cột `drive_folder_id` trong DB | Tránh tạo trùng thư mục Drive |
| `requestRefreshedGoogleToken` | `"eyJ_supabase_jwt"` | `{ accessToken: "ya29.new", expiresIn: 3600 }` | Gọi `/api/google/refresh` lấy token mới |
| `useAuth()` | *(Tự lắng nghe Session)* | Xem khối `UseAuthResult` bên dưới | Quản lý login, khóa chủ, cache token |
| `<LoginPage />` | *(Tự đọc `useAuth()`)* | Nút Google Login → tự chuyển `/` khi xong | Màn hình `/login` |

### Kết quả `useAuth()` trả ra cho Chat:
```ts
{
  user: { id: "u1", email: "ban@gmail.com" }, // null nếu chưa login hoặc sai email chủ
  loading: false,                             // true khi đang kiểm tra phiên lúc mới mở
  error: null,                                // "Tài khoản Google này không phải chủ sở hữu..."
  isConfigured: true,                         // false nếu thiếu .env.local
  driveFolderId: "1AbC_folderId",             // ID thư mục PersonalCloudChat trên Drive
  getValidGoogleToken: (force?) => "ya29...", // Tự refresh trước 5p; gọi trùng tự gộp làm 1
  login, logout, setDriveFolderId, clearError // Các hàm điều khiển trạng thái
}
```

**Phụ thuộc:** `@/config/*`, `@/components/*`. **Export:** `LoginPage`, `useAuth`, `AuthUser`, `UseAuthResult`.
