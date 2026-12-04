import type { AuthUser } from '@/features/auth';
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
  fileName: string;
  fileSize: number;
  percent: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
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
  onFolderResolved: (folderId: string) => Promise<void>;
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
  deleteMessage: (message: ChatMessage) => Promise<void>;
  clearError: () => void;
}

export interface ChatHeaderProps {
  userEmail: string;
  realtimeConnected: boolean;
  isSearchOpen: boolean;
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

