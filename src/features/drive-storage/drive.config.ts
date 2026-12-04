export const DRIVE_UPLOAD_ENDPOINT =
  'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable';
export const DRIVE_FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files';
export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
export const APP_DRIVE_FOLDER_NAME = 'PersonalCloudChat';
export const DEFAULT_MIME_TYPE = 'application/octet-stream';

export const DRIVE_ERRORS = {
  initUpload: 'Không thể khởi tạo phiên upload lên Google Drive',
  missingUploadLocation: 'Thiếu Location header từ Google Drive',
  uploadFailed: 'Upload lên Google Drive thất bại',
  networkUpload: 'Lỗi mạng khi upload lên Google Drive',
  fetchMedia: 'Không thể tải file từ Google Drive',
  deleteFile: 'Không thể xóa file trên Google Drive',
  folderAccess: 'Không thể tạo hoặc truy cập thư mục PersonalCloudChat trên Google Drive',
} as const;

