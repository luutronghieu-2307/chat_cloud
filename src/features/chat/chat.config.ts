export const CHAT_CHANNEL_NAME = 'personal-chat-room';
export const MESSAGES_TABLE = 'messages';
export const MESSAGES_PAGE_LIMIT = 100;
export const SEARCH_RESULTS_LIMIT = 50;
export const MAX_CONCURRENT_UPLOADS = 3;

export const CHAT_LABELS = {
  title: 'Cloud của tôi',
  subtitle: 'Đồng bộ Google Drive & Realtime',
  onlineStatus: 'Realtime đang bật',
  emptyChat: 'Chưa có tin nhắn nào. Hãy gửi chữ, dán ảnh (Ctrl+V) hoặc kéo thả file vào đây!',
  emptyFilter: 'Không tìm thấy tin nhắn nào khớp bộ lọc hiện tại.',
  dropHint: 'Thả ảnh, video hoặc file .zip để tải lên Google Drive',
  inputPlaceholder: 'Nhập tin nhắn, dán ảnh (Ctrl+V) hoặc chọn file...',
  confirmDelete: 'Xóa?',
  playVideo: 'Phát video',
  loadingVideo: 'Đang tải video từ Drive...',
  videoReadyHint: 'Bấm để tải và phát video',
  cancelUpload: 'Hủy',
  dismissUploadError: 'Đóng',
  quotaRemainingPrefix: 'Còn',
  quotaUsedPrefix: 'Đã dùng',
} as const;

export const CHAT_ERRORS = {
  loadMessages: 'Không thể tải danh sách tin nhắn.',
  sendMessage: 'Không thể gửi tin nhắn.',
  uploadFile: 'Tải file lên thất bại.',
  deleteMessage: 'Không thể xóa tin nhắn.',
  quotaExceeded: 'Dung lượng Google Drive còn lại không đủ',
} as const;

