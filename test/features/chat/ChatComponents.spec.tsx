import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authFeature from '@/features/auth';
import { ChatHeader } from '@/features/chat/ChatHeader';
import { ChatInput } from '@/features/chat/ChatInput';
import { ChatPage } from '@/features/chat/ChatPage';
import { ChatWindow } from '@/features/chat/ChatWindow';
import { MediaLightbox } from '@/features/chat/MediaLightbox';
import { MessageBubble } from '@/features/chat/MessageBubble';
import * as chatHook from '@/features/chat/chat.hook';
import type { ChatMessage } from '@/features/chat/chat.model';
import * as driveStorage from '@/features/drive-storage';

const mockReplace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

const TEXT_MSG: ChatMessage = {
  id: 'm1',
  user_id: 'u1',
  content: 'Tài liệu ở https://example.com/docs nhé',
  message_type: 'text',
  drive_file_id: null,
  file_name: null,
  file_mime_type: null,
  file_size: null,
  created_at: new Date(2026, 11, 4, 14, 30).toISOString(),
};

const FILE_MSG: ChatMessage = {
  id: 'm2',
  user_id: 'u1',
  content: null,
  message_type: 'file',
  drive_file_id: 'drv-zip',
  file_name: 'project.zip',
  file_mime_type: 'application/zip',
  file_size: 2048,
  created_at: new Date(2026, 11, 4, 14, 35).toISOString(),
};

const IMAGE_MSG: ChatMessage = {
  id: 'm3',
  user_id: 'u1',
  content: 'Ảnh chụp',
  message_type: 'image',
  drive_file_id: 'drv-img',
  file_name: 'photo.png',
  file_mime_type: 'image/png',
  file_size: 1024,
  created_at: new Date(2026, 11, 4, 14, 40).toISOString(),
};

const VIDEO_MSG: ChatMessage = {
  id: 'm4',
  user_id: 'u1',
  content: null,
  message_type: 'video',
  drive_file_id: 'drv-vid',
  file_name: 'clip.mp4',
  file_mime_type: 'video/mp4',
  file_size: 4096,
  created_at: new Date(2026, 11, 4, 14, 45).toISOString(),
};

describe('Chat UI components', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('renders ChatHeader and handles search toggle and logout', () => {
    const onToggleSearch = vi.fn();
    const onLogout = vi.fn();
    render(
      <ChatHeader
        userEmail="owner@gmail.com"
        realtimeConnected
        isSearchOpen={false}
        onToggleSearch={onToggleSearch}
        onLogout={onLogout}
      />
    );

    expect(screen.getByText('Cloud của tôi')).toBeInTheDocument();
    expect(screen.getByText('owner@gmail.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mở tìm kiếm' }));
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect(onToggleSearch).toHaveBeenCalledTimes(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('handles text submission, file selection, queued file removal, and paste in ChatInput', async () => {
    const onSendText = vi.fn().mockResolvedValue(undefined);
    const onSendFiles = vi.fn().mockResolvedValue(undefined);

    render(<ChatInput disabled={false} onSendText={onSendText} onSendFiles={onSendFiles} />);

    const textarea = screen.getByLabelText('Ô nhập tin nhắn');
    fireEvent.change(textarea, { target: { value: 'Hello Cloud' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(onSendText).toHaveBeenCalledWith('Hello Cloud');
    });

    const selectedFile = new File(['zip'], 'attach.zip', { type: 'application/zip' });
    fireEvent.change(screen.getByLabelText('Chọn file đính kèm'), {
      target: { files: [selectedFile] },
    });
    expect(screen.getByText('attach.zip')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ file attach.zip' }));
    expect(screen.queryByText('attach.zip')).not.toBeInTheDocument();

    const pastedFile = new File(['png-bytes'], 'pasted.png', { type: 'image/png' });
    fireEvent.paste(textarea, {
      clipboardData: {
        items: [{ kind: 'file', getAsFile: () => pastedFile }],
      },
    });

    expect(screen.getByText('pasted.png')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));

    await waitFor(() => {
      expect(onSendFiles).toHaveBeenCalledWith([pastedFile], undefined);
    });
  });

  it('renders text/links, images, videos, files, copy, download, and two-step delete in MessageBubble', async () => {
    vi.spyOn(driveStorage, 'useDriveMedia').mockReturnValue({
      blobUrl: 'blob:media-1',
      loading: false,
      error: null,
    });
    const downloadSpy = vi.spyOn(driveStorage, 'downloadDriveFile').mockResolvedValue();
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const onPreviewImage = vi.fn();
    const getToken = vi.fn().mockResolvedValue('tok');

    render(
      <>
        <MessageBubble
          message={TEXT_MSG}
          getValidGoogleToken={getToken}
          onPreviewImage={onPreviewImage}
          onDelete={onDelete}
        />
        <MessageBubble
          message={FILE_MSG}
          getValidGoogleToken={getToken}
          onPreviewImage={onPreviewImage}
          onDelete={onDelete}
        />
        <MessageBubble
          message={IMAGE_MSG}
          getValidGoogleToken={getToken}
          onPreviewImage={onPreviewImage}
          onDelete={onDelete}
        />
        <MessageBubble
          message={VIDEO_MSG}
          getValidGoogleToken={getToken}
          onPreviewImage={onPreviewImage}
          onDelete={onDelete}
        />
      </>
    );

    const link = screen.getByRole('link', { name: 'https://example.com/docs' });
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');

    fireEvent.click(screen.getAllByRole('button', { name: 'Sao chép nội dung' })[0]);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(TEXT_MSG.content);

    fireEvent.click(screen.getByRole('button', { name: 'Xem ảnh photo.png' }));
    expect(onPreviewImage).toHaveBeenCalledWith('drv-img', 'photo.png');

    fireEvent.click(screen.getByRole('button', { name: 'Tải project.zip' }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith('drv-zip', 'project.zip', 'tok');
    });

    const deleteButtons = screen.getAllByRole('button', { name: 'Xóa tin nhắn' });
    fireEvent.click(deleteButtons[0]);
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận xóa tin nhắn' }));
    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledWith(TEXT_MSG);
    });
  });

  it('renders ChatWindow empty state, messages, progress bars, and drag-drop files', () => {
    const onDropFiles = vi.fn();
    const dropped = new File(['123'], 'drop.zip', { type: 'application/zip' });

    const { rerender, container } = render(
      <ChatWindow
        messages={[]}
        uploads={[]}
        loading={false}
        hasActiveFilter={false}
        activeTab="all"
        getValidGoogleToken={vi.fn()}
        onPreviewImage={vi.fn()}
        onDeleteMessage={vi.fn()}
        onDropFiles={onDropFiles}
      />
    );

    expect(screen.getByText(/Chưa có tin nhắn nào/i)).toBeInTheDocument();

    const dropZone = container.firstElementChild as HTMLElement;
    fireEvent.dragOver(dropZone);
    expect(screen.getByText(/Thả ảnh, video hoặc file .zip/i)).toBeInTheDocument();
    fireEvent.drop(dropZone, { dataTransfer: { files: [dropped] } });
    expect(onDropFiles).toHaveBeenCalledWith([dropped]);

    rerender(
      <ChatWindow
        messages={[TEXT_MSG]}
        uploads={[
          {
            tempId: 'up1',
            fileName: 'video.mp4',
            fileSize: 1024,
            percent: 65,
            status: 'uploading',
          },
        ]}
        loading={false}
        hasActiveFilter={false}
        activeTab="all"
        getValidGoogleToken={vi.fn()}
        onPreviewImage={vi.fn()}
        onDeleteMessage={vi.fn()}
        onDropFiles={onDropFiles}
      />
    );

    expect(screen.getByText('video.mp4')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
  });

  it('renders MediaLightbox, downloads image, and closes on Escape', async () => {
    vi.spyOn(driveStorage, 'useDriveMedia').mockReturnValue({
      blobUrl: 'blob:preview-img',
      loading: false,
      error: null,
    });
    const downloadSpy = vi.spyOn(driveStorage, 'downloadDriveFile').mockResolvedValue();
    const getToken = vi.fn().mockResolvedValue('tok');
    const onClose = vi.fn();

    render(
      <MediaLightbox
        fileId="img-1"
        fileName="photo.png"
        getValidGoogleToken={getToken}
        onClose={onClose}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByAltText('photo.png')).toHaveAttribute('src', 'blob:preview-img');

    fireEvent.click(screen.getByRole('button', { name: 'Tải ảnh xuống' }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith('img-1', 'photo.png', 'tok');
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders ChatPage for authenticated owner, opens search/error/lightbox, and redirects unauthenticated user', () => {
    const logoutMock = vi.fn().mockResolvedValue(undefined);
    const clearChatError = vi.fn();
    const clearAuthError = vi.fn();

    vi.spyOn(authFeature, 'useAuth').mockReturnValue({
      user: null,
      loading: false,
      error: null,
      isConfigured: true,
      driveFolderId: null,
      login: vi.fn(),
      logout: logoutMock,
      getValidGoogleToken: vi.fn(),
      setDriveFolderId: vi.fn(),
      clearError: clearAuthError,
    });
    vi.spyOn(chatHook, 'useChatMessages').mockReturnValue({
      messages: [],
      loading: false,
      error: null,
      realtimeConnected: false,
      uploads: [],
      sendTextMessage: vi.fn(),
      sendFiles: vi.fn(),
      deleteMessage: vi.fn(),
      clearError: clearChatError,
    });

    const { rerender } = render(<ChatPage />);
    expect(mockReplace).toHaveBeenCalledWith('/login');

    vi.spyOn(driveStorage, 'useDriveMedia').mockReturnValue({
      blobUrl: 'blob:preview',
      loading: false,
      error: null,
    });
    vi.spyOn(authFeature, 'useAuth').mockReturnValue({
      user: { id: 'u1', email: 'owner@gmail.com' },
      loading: false,
      error: null,
      isConfigured: true,
      driveFolderId: 'fld-1',
      login: vi.fn(),
      logout: logoutMock,
      getValidGoogleToken: vi.fn().mockResolvedValue('tok'),
      setDriveFolderId: vi.fn(),
      clearError: clearAuthError,
    });
    vi.spyOn(chatHook, 'useChatMessages').mockReturnValue({
      messages: [TEXT_MSG, IMAGE_MSG],
      loading: false,
      error: 'Lỗi thử nghiệm',
      realtimeConnected: true,
      uploads: [],
      sendTextMessage: vi.fn(),
      sendFiles: vi.fn(),
      deleteMessage: vi.fn(),
      clearError: clearChatError,
    });

    rerender(<ChatPage />);
    expect(screen.getByText('Cloud của tôi')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Lỗi thử nghiệm');

    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo lỗi' }));
    expect(clearChatError).toHaveBeenCalledTimes(1);
    expect(clearAuthError).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Mở tìm kiếm' }));
    expect(screen.getByLabelText('Tìm kiếm tin nhắn và file')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xem ảnh photo.png' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect(logoutMock).toHaveBeenCalledTimes(1);
  });
});
