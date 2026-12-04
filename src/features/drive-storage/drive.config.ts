export const DRIVE_UPLOAD_ENDPOINT =
  'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable';
export const DRIVE_FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files';
export const DRIVE_ABOUT_ENDPOINT =
  'https://www.googleapis.com/drive/v3/about?fields=storageQuota';
export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
export const APP_DRIVE_FOLDER_NAME = 'PersonalCloudChat';
export const DEFAULT_MIME_TYPE = 'application/octet-stream';
export const MAX_LOCAL_MEDIA_CACHE_SIZE = 50;
export const DRIVE_UPLOAD_CHUNK_SIZE = 8 * 1024 * 1024;
export const MAX_CHUNK_RETRIES = 4;
export const RETRY_BASE_DELAY_MS = 1000;
export const DRIVE_QUOTA_WARNING_PERCENT = 85;
export const DRIVE_QUOTA_CRITICAL_PERCENT = 95;
export const DRIVE_RESUMABLE_SESSIONS_KEY = 'pcc_resumable_uploads_v1';
export const DRIVE_RESUMABLE_SESSION_TTL_MS = 6 * 24 * 60 * 60 * 1000;
export const MAX_SAVED_UPLOAD_SESSIONS = 20;

export const DRIVE_ERRORS = {
  initUpload: 'Không thể khởi tạo phiên upload lên Google Drive',
  missingUploadLocation: 'Thiếu Location header từ Google Drive',
  uploadFailed: 'Upload lên Google Drive thất bại',
  uploadAborted: 'Đã hủy tải file lên Google Drive',
  networkUpload: 'Lỗi mạng khi upload lên Google Drive',
  fetchMedia: 'Không thể tải file từ Google Drive',
  deleteFile: 'Không thể xóa file trên Google Drive',
  folderAccess: 'Không thể tạo hoặc truy cập thư mục PersonalCloudChat trên Google Drive',
  fetchQuota: 'Không thể lấy thông tin dung lượng Google Drive',
  quotaExceeded: 'Dung lượng Google Drive còn lại không đủ để tải file này',
} as const;

