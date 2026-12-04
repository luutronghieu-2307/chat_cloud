# Tài Liệu Khởi Tạo Dự Án: Personal Cloud Chat (PWA)

Ứng dụng web/PWA cá nhân (1 người dùng duy nhất) có giao diện tương tự khung chat **Zalo ("Cloud của tôi") / Messenger**: gửi tin nhắn chữ, ảnh, video, file `.zip` từ máy tính hoặc điện thoại, đồng bộ tức thì qua **Supabase Realtime**, tìm kiếm nhanh theo nội dung/tên file, và lưu toàn bộ file nặng trực tiếp vào **Google Drive cá nhân**.

---

## 1. Kiến Trúc Tổng Quan (0đ/tháng, không cần VPS)

```mermaid
flowchart LR
    Client["Trình duyệt / PWA (PC & Mobile)"]
    Vercel["Vercel Free (Next.js UI + API Refresh Token)"]
    Supabase["Supabase Free (PostgreSQL + Auth + Realtime)"]
    Drive["Google Drive 15 GB (Drive API v3)"]

    Client -->|"1. Tải giao diện & Refresh Token"| Vercel
    Client <-->|"2. Lưu tin nhắn, metadata & Realtime sync"| Supabase
    Client -->|"3. Direct Resumable Upload (ảnh, video, .zip)"| Drive
    Drive -->|"4. Tải / xem lại file bằng Access Token"| Client
```

> [!IMPORTANT]
> **Tại sao phải upload trực tiếp từ trình duyệt lên Google Drive?**
> Vercel Free giới hạn kích thước request gửi qua Serverless Function tối đa **4.5 MB** và thời gian chạy ngắn. Khi upload trực tiếp từ trình duyệt sang Google Drive API (`uploadType=resumable`), file video hoặc `.zip` vài trăm MB vẫn gửi lên bình thường, có thanh tiến trình `%`, và hoàn toàn không tốn băng thông của Vercel.

---

## 2. Tech Stack Đề Xuất

| Thành phần | Công nghệ | Lý do chọn |
| :--- | :--- | :--- |
| **Framework & UI** | **Next.js (App Router) + TypeScript + Tailwind CSS** | Deploy 1-click lên Vercel, hỗ trợ sẵn PWA manifest, API Route nhẹ để refresh Google token. |
| **Database & Realtime** | **Supabase (`@supabase/supabase-js`)** | 500 MB PostgreSQL (lưu chữ & metadata dùng rất lâu), Realtime đồng bộ PC ↔ điện thoại tức thì, có sẵn Auth Google + Row Level Security (RLS). |
| **Lưu trữ file** | **Google Drive API v3** | 15 GB miễn phí, dùng scope `drive.file` để app chỉ đụng vào thư mục riêng của nó, không đụng file khác trên Drive. |
| **Icon & UI** | **Lucide React** | Nhẹ, đẹp, đủ icon chat/upload/search/file. |

---

## 3. Cấu Trúc Thư Mục Dự Án

```text
personal-cloud-chat/
├── public/
│   ├── icon-192.png              # Icon PWA cho điện thoại
│   └── icon-512.png
├── src/
│   ├── app/
│   │   ├── layout.tsx            # Meta viewport cho mobile + font
│   │   ├── manifest.ts           # Cấu hình PWA ("Thêm vào màn hình chính")
│   │   ├── page.tsx              # Giao diện khung chat chính
│   │   ├── login/page.tsx        # Màn hình đăng nhập Google
│   │   └── api/
│   │       └── google/
│   │           └── refresh/route.ts  # API đổi refresh_token lấy access_token mới
│   ├── components/
│   │   ├── ChatWindow.tsx        # Danh sách tin nhắn + cuộn xuống cuối
│   │   ├── MessageBubble.tsx     # Hiển thị text / ảnh / video / thẻ file .zip
│   │   ├── ChatInput.tsx         # Ô nhập chữ, nút chọn file, kéo-thả & paste ảnh
│   │   └── SearchBar.tsx         # Thanh tìm kiếm tin nhắn & tên file
│   └── lib/
│       ├── supabase.ts           # Khởi tạo Supabase client
│       └── googleDrive.ts        # Hàm tạo folder, Resumable Upload, tải/xem file
├── .env.local                    # Biến môi trường (không commit lên Git)
└── package.json
```

---

## 4. Hướng Dẫn Cấu Hình Dịch Vụ (Trước Khi Code)

### Bước 1: Cấu hình Google Cloud & Google Drive API
1. Vào [Google Cloud Console](https://console.cloud.google.com/) → Tạo Project mới (ví dụ: `personal-cloud-chat`).
2. Vào **APIs & Services → Library** → Tìm **Google Drive API** → Bấm **Enable**.
3. Vào **OAuth consent screen**:
   - Chọn **External**, điền tên app và email của bạn.
   - Ở mục **Scopes**, thêm scope: `https://www.googleapis.com/auth/drive.file` (chỉ cấp quyền truy cập file/thư mục do chính app tạo ra).
   - Ở mục **Test users**, thêm **chính Gmail của bạn** (giữ app ở trạng thái *Testing* để không cần duyệt public, chỉ mình bạn đăng nhập được).
4. Vào **Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**:
     - `http://localhost:3000`
     - `https://<ten-app-cua-ban>.vercel.app`
   - **Authorized redirect URIs**:
     - `https://<project-ref>.supabase.co/auth/v1/callback` (lấy từ Supabase Dashboard ở Bước 2).
5. Lưu lại **Client ID** và **Client Secret**.

> [!WARNING]
> **Lưu ý quan trọng về Google Access Token (hết hạn sau 1 giờ):**
> Supabase Auth trả về `provider_token` (access token của Google) và `provider_refresh_token` ngay khi đăng nhập với `access_type: 'offline'`, nhưng Supabase **không tự động gia hạn** `provider_token` sau 1 giờ.
> **Giải pháp:** Lưu `provider_refresh_token` vào bảng `user_tokens` (bảo vệ bằng RLS) trên Supabase ngay lần login đầu tiên, rồi tạo 1 Route Handler nhỏ `/api/google/refresh` trên Vercel để đổi lấy `access_token` mới mỗi khi hết hạn.

---

### Bước 2: Cấu hình Supabase (Auth, Database, RLS & Realtime)

1. Tạo project mới trên [Supabase](https://supabase.com/).
2. Vào **Authentication → Providers → Google**:
   - Bật **Enable Sign in with Google**.
   - Dán **Client ID** và **Client Secret** từ Google Cloud vào.
3. Vào **SQL Editor**, chạy đoạn SQL sau (nhớ thay `your-email@gmail.com` bằng email thật của bạn):

```sql
-- 1. Bảng lưu tin nhắn & metadata file
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text,                          -- Nội dung chữ hoặc chú thích kèm file
  message_type text not null default 'text'
    check (message_type in ('text', 'image', 'video', 'file')),
  drive_file_id text,                    -- ID file trên Google Drive
  file_name text,                        -- Tên file gốc (vd: tailieu.zip)
  file_mime_type text,                   -- vd: image/png, video/mp4, application/zip
  file_size bigint,                      -- Dung lượng (bytes)
  created_at timestamptz not null default now()
);

-- 2. Bảng lưu Google Refresh Token (chỉ riêng bạn đọc/ghi được)
create table public.user_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  google_refresh_token text not null,
  drive_folder_id text,                  -- ID thư mục gốc trên Drive để gom file gọn gàng
  updated_at timestamptz not null default now()
);

-- 3. Index hỗ trợ tìm kiếm nhanh & sắp xếp theo thời gian
create extension if not exists pg_trgm;
create index messages_created_at_idx on public.messages (created_at desc);
create index messages_content_trgm_idx on public.messages using gin (content gin_trgm_ops);
create index messages_file_name_trgm_idx on public.messages using gin (file_name gin_trgm_ops);

-- 4. Bật Row Level Security (RLS) - Khóa cứng chỉ cho 1 email duy nhất của bạn
alter table public.messages enable row level security;
alter table public.user_tokens enable row level security;

create policy "Owner only - messages"
on public.messages
for all
using (auth.uid() = user_id and auth.jwt() ->> 'email' = 'your-email@gmail.com')
with check (auth.uid() = user_id and auth.jwt() ->> 'email' = 'your-email@gmail.com');

create policy "Owner only - user_tokens"
on public.user_tokens
for all
using (auth.uid() = user_id and auth.jwt() ->> 'email' = 'your-email@gmail.com')
with check (auth.uid() = user_id and auth.jwt() ->> 'email' = 'your-email@gmail.com');

-- 5. Bật Realtime cho bảng messages
alter publication supabase_realtime add table public.messages;
```

---

### Bước 3: Biến môi trường (`.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>
NEXT_PUBLIC_OWNER_EMAIL=your-email@gmail.com

# Chỉ dùng phía server (API Route refresh token), KHÔNG có tiền tố NEXT_PUBLIC_
GOOGLE_CLIENT_ID=<google-oauth-client-id>
GOOGLE_CLIENT_SECRET=<google-oauth-client-secret>
```

---

## 5. Các Luồng Code Cốt Lõi

### 5.1. Khởi tạo dự án Next.js

```bash
npx create-next-app@latest personal-cloud-chat --typescript --tailwind --eslint --app --src-dir
cd personal-cloud-chat
npm install @supabase/supabase-js lucide-react
```

### 5.2. Đăng nhập Google kèm quyền Drive (`drive.file`)

```ts
await supabase.auth.signInWithOAuth({
  provider: 'google',
  options: {
    scopes: 'https://www.googleapis.com/auth/drive.file',
    queryParams: {
      access_type: 'offline',
      prompt: 'consent', // Đảm bảo Google trả về refresh_token
    },
    redirectTo: `${window.location.origin}/`,
  },
});
```

### 5.3. Upload file trực tiếp lên Google Drive (Resumable Upload + Progress Bar)

```ts
// src/lib/googleDrive.ts
export async function uploadFileToDrive(
  file: File,
  accessToken: string,
  folderId?: string,
  onProgress?: (percent: number) => void
): Promise<{ id: string; name: string; mimeType: string; size: number }> {
  // Bước 1: Khởi tạo phiên Resumable Upload
  const metadata: Record<string, unknown> = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
  };
  if (folderId) metadata.parents = [folderId];

  const initRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': file.type || 'application/octet-stream',
        'X-Upload-Content-Length': String(file.size),
      },
      body: JSON.stringify(metadata),
    }
  );

  if (!initRes.ok) throw new Error('Không thể khởi tạo phiên upload Drive');
  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) throw new Error('Thiếu Location header từ Google Drive');

  // Bước 2: Gửi binary trực tiếp bằng XMLHttpRequest để lấy % tiến trình
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const data = JSON.parse(xhr.responseText);
        resolve({
          id: data.id,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
        });
      } else {
        reject(new Error(`Upload thất bại: ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error('Lỗi mạng khi upload lên Google Drive'));
    xhr.send(file);
  });
}
```

### 5.4. Xem ảnh/video và tải file bảo mật (không cần public link Drive)

Vì file trên Drive ở chế độ riêng tư, dùng `fetch` kèm `Authorization: Bearer <accessToken>` để tạo `Blob URL` hiển thị ảnh/video hoặc tải về:

```ts
export async function fetchDriveFileBlobUrl(fileId: string, accessToken: string) {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) throw new Error('Không thể tải file từ Google Drive');
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
```

### 5.5. Đồng bộ tức thì (Supabase Realtime) & Tìm kiếm

```ts
// Lắng nghe tin nhắn mới (PC gửi -> điện thoại tự hiện)
const channel = supabase
  .channel('personal-chat-room')
  .on(
    'postgres_changes',
    { event: '*', schema: 'public', table: 'messages' },
    (payload) => {
      // Cập nhật state messages khi có INSERT / DELETE
    }
  )
  .subscribe();

// Tìm kiếm tin nhắn chữ hoặc tên file (không phân biệt hoa thường)
const { data } = await supabase
  .from('messages')
  .select('*')
  .or(`content.ilike.%${keyword}%,file_name.ilike.%${keyword}%`)
  .order('created_at', { ascending: false })
  .limit(50);
```

### 5.6. Cấu hình PWA để cài lên điện thoại (`src/app/manifest.ts`)

```ts
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Personal Cloud Chat',
    short_name: 'MyCloud',
    description: 'Khung chat lưu trữ cá nhân đồng bộ Google Drive',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: '#2563eb',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
```

---

## 6. Lộ Trình Code Từng Giai Đoạn

1. **Giai đoạn 1 — Khung Chat Chữ + Realtime (MVP):**
   - Khởi tạo Next.js, cấu hình Supabase Auth Google + RLS 1 người dùng.
   - Làm khung chat gửi/nhận tin nhắn chữ, test mở song song PC & điện thoại thấy tự nhảy tin nhắn.
2. **Giai đoạn 2 — Gửi Ảnh, Video, File `.zip` lên Google Drive:**
   - Thêm API `/api/google/refresh` để tự động làm mới `access_token`.
   - Tích hợp `uploadFileToDrive`, thanh tiến trình `%`, hỗ trợ dán ảnh (`Ctrl+V`) và kéo-thả file.
   - Hiển thị thumbnail ảnh/video và nút tải file `.zip` ngay trong bong bóng chat.
3. **Giai đoạn 3 — Tìm Kiếm & Bộ Lọc:**
   - Thanh tìm kiếm theo từ khóa chữ hoặc tên file (`ilike` + `pg_trgm`).
   - Thêm tab lọc nhanh: **Tất cả / Ảnh & Video / File / Link**.
   - Nút xóa tin nhắn (xóa đồng thời record ở Supabase và file trên Google Drive).
4. **Giai đoạn 4 — Hoàn Thiện PWA & Deploy Vercel:**
   - Thêm `manifest.ts`, icon, tối ưu giao diện mobile (bàn phím không che ô nhập).
   - Push lên GitHub → Import vào Vercel → Điền biến môi trường → Mở trên Safari/Chrome điện thoại và chọn **"Thêm vào màn hình chính"**.
