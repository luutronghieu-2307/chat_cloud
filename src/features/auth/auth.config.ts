export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export const GOOGLE_OAUTH_QUERY_PARAMS = {
  access_type: 'offline',
  prompt: 'consent',
} as const;

export const TOKEN_REFRESH_BUFFER_MS = 300_000;
export const DEFAULT_TOKEN_TTL_SECONDS = 3600;

export const AUTH_ROUTES = {
  login: '/login',
  home: '/',
} as const;

export const AUTH_ERRORS = {
  notConfigured: 'Chưa cấu hình Supabase URL và Anon Key trong .env.local.',
  unauthorizedEmail: 'Tài khoản Google này không phải chủ sở hữu được cấp phép.',
  notAuthenticated: 'Bạn cần đăng nhập Google để thực hiện thao tác này.',
  refreshFailed: 'Không thể làm mới Google Drive token. Vui lòng đăng nhập lại.',
  loginFailed: 'Đăng nhập Google thất bại. Vui lòng thử lại.',
} as const;

