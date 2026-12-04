export const CHAT_CHANNEL_NAME = 'personal-chat-room';
export const MESSAGES_TABLE = 'messages';
export const MESSAGES_PAGE_LIMIT = 100;
export const SEARCH_RESULTS_LIMIT = 50;

export const CHAT_LABELS = {
  title: 'Cloud của tôi',
  subtitle: 'Đồng bộ Google Drive & Realtime',
  onlineStatus: 'Realtime đang bật',
  emptyChat: 'Chưa có tin nhắn nào. Hãy gửi chữ, dán ảnh (Ctrl+V) hoặc kéo thả file vào đây!',
  emptyFilter: 'Không tìm thấy tin nhắn nào khớp bộ lọc hiện tại.',
  dropHint: 'Thả ảnh, video hoặc file .zip để tải lên Google Drive',
  inputPlaceholder: 'Nhập tin nhắn, dán ảnh (Ctrl+V) hoặc chọn file...',
  confirmDelete: 'Xóa?',
} as const;

export const CHAT_ERRORS = {
  loadMessages: 'Không thể tải danh sách tin nhắn.',
  sendMessage: 'Không thể gửi tin nhắn.',
  uploadFile: 'Tải file lên thất bại.',
  deleteMessage: 'Không thể xóa tin nhắn.',
} as const;

