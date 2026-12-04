export const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
export const GOOGLE_OAUTH_GRANT_TYPE = 'refresh_token';
export const HEALTH_SERVICE_NAME = 'personal-cloud-chat';

export const GOOGLE_AUTH_ERRORS = {
  missingAuthHeader: 'Thiếu hoặc sai định dạng Authorization Bearer token.',
  invalidSession: 'Phiên đăng nhập Supabase không hợp lệ hoặc đã hết hạn.',
  forbiddenUser: 'Tài khoản không có quyền truy cập ứng dụng cá nhân này.',
  missingRefreshToken: 'Chưa có Google refresh token. Vui lòng đăng nhập lại Google.',
  missingServerConfig: 'Thiếu cấu hình GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trên server.',
  googleExchangeFailed: 'Không thể làm mới Google Access Token từ Google OAuth.',
} as const;

