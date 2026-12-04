import type { AuthUser } from '@/features/auth';
import type { DriveResumableSession, DriveStorageQuota } from '@/features/drive-storage';
import type { MessageFilterTab } from '@/features/search-filter';

export type MessageType = 'text' | 'image' | 'video' | 'file';

export interface ChatMessage {
  id: string;
  user_id: string;
  content: string | null;
  message_type: MessageType;
  drive_file_id: string | null;
  file_name: string | null;
  file_mime_type: string | null;
  file_size: number | null;
  created_at: string;
}

export interface NewMessagePayload {
  user_id: string;
  content: string | null;
  message_type: MessageType;
  drive_file_id?: string | null;
  file_name?: string | null;
  file_mime_type?: string | null;
  file_size?: number | null;
}

export interface UploadProgressItem {
  tempId: string;
  fingerprint?: string;
  fileName: string;
  fileSize: number;
  percent: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

export interface QueuedUploadTask {
  tempId: string;
  fingerprint?: string;
  file: File;
  note: string | null;
  resolve: () => void;
}

export interface UseChatUploadQueueParams {
  userId: string | null;
  getValidGoogleToken: (forceRefresh?: boolean) => Promise<string>;
  driveFolderId: string | null;
  remainingQuotaBytes?: number | null;
  onFolderResolved: (folderId: string) => Promise<void>;
  onMessageSaved: (message: ChatMessage) => void;
  onUploadComplete?: () => void;
  onError: (message: string) => void;
  onClearError: () => void;
}

export interface UseChatUploadQueueResult {
  uploads: UploadProgressItem[];
  sendFiles: (files: File[], caption?: string) => Promise<void>;
  cancelUpload: (tempId: string) => void;
}

export interface MessageMediaProps {
  message: ChatMessage;
  getValidGoogleToken: (forceRefresh?: boolean) => Promise<string>;
  downloading: boolean;
  onPreviewImage: (fileId: string, fileName: string) => void;
  onDownload: () => Promise<void>;
}

export interface RealtimeHandlers {
  onInsert: (message: ChatMessage) => void;
  onUpdate: (message: ChatMessage) => void;
  onDelete: (messageId: string) => void;
  onStatusChange?: (connected: boolean) => void;
}

export interface UseChatMessagesParams {
  user: AuthUser | null;
  getValidGoogleToken: (forceRefresh?: boolean) => Promise<string>;
  driveFolderId: string | null;
  remainingQuotaBytes?: number | null;
  onFolderResolved: (folderId: string) => Promise<void>;
  onStorageChanged?: () => void;
  searchKeyword: string;
}

export interface UseChatMessagesResult {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
  realtimeConnected: boolean;
  uploads: UploadProgressItem[];
  sendTextMessage: (text: string) => Promise<void>;
  sendFiles: (files: File[], caption?: string) => Promise<void>;
  cancelUpload: (tempId: string) => void;
  deleteMessage: (message: ChatMessage) => Promise<void>;
  clearError: () => void;
}

export interface ChatHeaderProps {
  userEmail: string;
  realtimeConnected: boolean;
  isSearchOpen: boolean;
  driveQuota?: DriveStorageQuota | null;
  quotaLoading?: boolean;
  onToggleSearch: () => void;
  onLogout: () => void;
}

export interface MessageBubbleProps {
  message: ChatMessage;
  getValidGoogleToken: (forceRefresh?: boolean) => Promise<string>;
  onPreviewImage: (fileId: string, fileName: string) => void;
  onDelete: (message: ChatMessage) => Promise<void>;
}

export interface ChatWindowProps {
  messages: ChatMessage[];
  uploads: UploadProgressItem[];
  loading: boolean;
  hasActiveFilter: boolean;
  activeTab: MessageFilterTab;
  getValidGoogleToken: (forceRefresh?: boolean) => Promise<string>;
  onPreviewImage: (fileId: string, fileName: string) => void;
  onDeleteMessage: (message: ChatMessage) => Promise<void>;
  onCancelUpload: (tempId: string) => void;
  onDropFiles: (files: File[]) => void;
}

export interface ChatInputProps {
  disabled: boolean;
  onSendText: (text: string) => Promise<void>;
  onSendFiles: (files: File[], caption?: string) => Promise<void>;
}

export interface MediaLightboxProps {
  fileId: string | null;
  fileName: string;
  getValidGoogleToken: (forceRefresh?: boolean) => Promise<string>;
  onClose: () => void;
}

export interface WakeLockSentinelLike {
  readonly released?: boolean;
  release: () => Promise<void>;
}

export interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export interface ResumableBannerProps {
  sessions: DriveResumableSession[];
  onResumeFiles: (files: File[]) => void;
  onDismissSession: (fingerprint: string) => void;
}

