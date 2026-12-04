-- 1. Bảng lưu tin nhắn & metadata file
create table if not exists public.messages (
    id uuid primary key default gen_random_uuid (),
    user_id uuid not null references auth.users (id) on delete cascade,
    content text,
    message_type text not null default 'text' check (
        message_type in (
            'text',
            'image',
            'video',
            'file'
        )
    ),
    drive_file_id text,
    file_name text,
    file_mime_type text,
    file_size bigint,
    created_at timestamptz not null default now()
);

-- 2. Bảng lưu Google Refresh Token (chỉ riêng bạn đọc/ghi được)
create table if not exists public.user_tokens (
    user_id uuid primary key references auth.users (id) on delete cascade,
    google_refresh_token text not null,
    drive_folder_id text,
    updated_at timestamptz not null default now()
);

-- 3. Index hỗ trợ tìm kiếm nhanh & sắp xếp theo thời gian
create extension if not exists pg_trgm;

create index if not exists messages_created_at_idx on public.messages (created_at desc);

create index if not exists messages_content_trgm_idx on public.messages using gin (content gin_trgm_ops);

create index if not exists messages_file_name_trgm_idx on public.messages using gin (file_name gin_trgm_ops);

-- 4. Bật Row Level Security (RLS) - Khóa cứng chỉ cho 1 email duy nhất của bạn
alter table public.messages enable row level security;

alter table public.user_tokens enable row level security;

create policy "Owner only - messages" on public.messages for all using (
    auth.uid () = user_id
    and auth.jwt () ->> 'email' = 'your-email@gmail.com'
)
with
    check (
        auth.uid () = user_id
        and auth.jwt () ->> 'email' = 'your-email@gmail.com'
    );

create policy "Owner only - user_tokens" on public.user_tokens for all using (
    auth.uid () = user_id
    and auth.jwt () ->> 'email' = 'your-email@gmail.com'
)
with
    check (
        auth.uid () = user_id
        and auth.jwt () ->> 'email' = 'your-email@gmail.com'
    );

-- 5. Bật Realtime cho bảng messages
alter publication supabase_realtime add table public.messages;