import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authFeature from '@/features/auth';
import { ChatHeader } from '@/features/chat/ChatHeader';
import { ChatInput } from '@/features/chat/ChatInput';
import { ChatPage } from '@/features/chat/ChatPage';
import { ChatWindow } from '@/features/chat/ChatWindow';
import { MediaLightbox } from '@/features/chat/MediaLightbox';
import { MessageBubble } from '@/features/chat/MessageBubble';
import { ResumableBanner } from '@/features/chat/ResumableBanner';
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
    driveStorage.clearLocalMediaCache();
    driveStorage.clearResumableSessions();
    Element.prototype.scrollIntoView = vi.fn();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('renders ChatHeader with Drive quota states and handles search toggle and logout', () => {
    const onToggleSearch = vi.fn();
    const onLogout = vi.fn();
    const { rerender } = render(
      <ChatHeader
        userEmail="owner@gmail.com"
        realtimeConnected
        isSearchOpen={false}
        quotaLoading
        onToggleSearch={onToggleSearch}
        onLogout={onLogout}
      />
    );
    expect(screen.getByLabelText('Đang tải dung lượng Drive')).toBeInTheDocument();

    rerender(
      <ChatHeader
        userEmail="owner@gmail.com"
        realtimeConnected
        isSearchOpen={false}
        driveQuota={{
          limit: 1024 ** 3 * 15,
          usage: 1024 ** 3 * 5,
          remaining: 1024 ** 3 * 10,
          usagePercent: 33,
        }}
        onToggleSearch={onToggleSearch}
        onLogout={onLogout}
      />
    );

    expect(screen.getByText('Cloud của tôi')).toBeInTheDocument();
    expect(screen.getByText('owner@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('Còn 10 GB')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '33');

    rerender(
      <ChatHeader
        userEmail="owner@gmail.com"
        realtimeConnected
        isSearchOpen={false}
        driveQuota={{
          limit: 1000,
          usage: 880,
          remaining: 120,
          usagePercent: 88,
        }}
        onToggleSearch={onToggleSearch}
        onLogout={onLogout}
      />
    );
    expect(screen.getByRole('progressbar')).toHaveClass('bg-amber-500');

    rerender(
      <ChatHeader
        userEmail="owner@gmail.com"
        realtimeConnected
        isSearchOpen={false}
        driveQuota={{
          limit: 1000,
          usage: 970,
          remaining: 30,
          usagePercent: 97,
        }}
        onToggleSearch={onToggleSearch}
        onLogout={onLogout}
      />
    );
    expect(screen.getByRole('progressbar')).toHaveClass('bg-red-500');

    rerender(
      <ChatHeader
        userEmail="owner@gmail.com"
        realtimeConnected
        isSearchOpen={false}
        driveQuota={{
          limit: null,
          usage: 2048,
          remaining: null,
          usagePercent: null,
        }}
        onToggleSearch={onToggleSearch}
        onLogout={onLogout}
      />
    );
    expect(screen.getByText('Đã dùng 2 KB')).toBeInTheDocument();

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

  it('keeps ChatInput unlocked while background file uploads are pending', async () => {
    let resolveUpload: () => void = () => undefined;
    const pendingUpload = new Promise<void>((resolve) => {
      resolveUpload = resolve;
    });
    const onSendText = vi.fn().mockResolvedValue(undefined);
    const onSendFiles = vi.fn().mockReturnValueOnce(pendingUpload).mockResolvedValue(undefined);

    render(<ChatInput disabled={false} onSendText={onSendText} onSendFiles={onSendFiles} />);

    const file1 = new File(['vid'], 'heavy.mp4', { type: 'video/mp4' });
    fireEvent.change(screen.getByLabelText('Chọn file đính kèm'), {
      target: { files: [file1] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));

    expect(onSendFiles).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('heavy.mp4')).not.toBeInTheDocument();

    const textarea = screen.getByLabelText('Ô nhập tin nhắn');
    fireEvent.change(textarea, { target: { value: 'Nhắn tiếp khi đang up' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(onSendText).toHaveBeenCalledWith('Nhắn tiếp khi đang up');
    });

    const attachBtn = screen.getByRole('button', { name: 'Đính kèm ảnh, video hoặc file' });
    expect(attachBtn).not.toBeDisabled();

    const file2 = new File(['img'], 'second.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Chọn file đính kèm'), {
      target: { files: [file2] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));
    expect(onSendFiles).toHaveBeenCalledTimes(2);

    resolveUpload();
  });

  it('renders text/links, images, lazy videos, files, copy, download, and two-step delete in MessageBubble', async () => {
    const useMediaSpy = vi.spyOn(driveStorage, 'useDriveMedia').mockImplementation(
      (_fileId, _getToken, enabled) =>
        enabled
          ? { blobUrl: 'blob:media-1', loading: false, error: null }
          : { blobUrl: null, loading: false, error: null }
    );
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

    // Video is lazy-loaded: disabled initially until user clicks Play
    expect(useMediaSpy).toHaveBeenCalledWith('drv-vid', getToken, false);
    expect(screen.getByText('clip.mp4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tải clip.mp4' }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith('drv-vid', 'clip.mp4', 'tok');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Phát video clip.mp4' }));
    expect(useMediaSpy).toHaveBeenCalledWith('drv-vid', getToken, true);
    expect(document.querySelector('video')).toHaveAttribute('src', 'blob:media-1');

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

  it('auto-displays cached local video immediately and renders video loading/error states', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local-vid');
    driveStorage.cacheLocalMediaFile('drv-vid', new Blob(['mp4'], { type: 'video/mp4' }));
    const useMediaSpy = vi.spyOn(driveStorage, 'useDriveMedia').mockReturnValue({
      blobUrl: 'blob:local-vid',
      loading: false,
      error: null,
    });

    const { rerender } = render(
      <MessageBubble
        message={VIDEO_MSG}
        getValidGoogleToken={vi.fn()}
        onPreviewImage={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(useMediaSpy).toHaveBeenCalledWith('drv-vid', expect.any(Function), true);
    expect(document.querySelector('video')).toHaveAttribute('src', 'blob:local-vid');

    useMediaSpy.mockReturnValue({ blobUrl: null, loading: true, error: null });
    rerender(
      <MessageBubble
        message={{ ...VIDEO_MSG, id: 'm4-load' }}
        getValidGoogleToken={vi.fn()}
        onPreviewImage={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByText('Đang tải video từ Drive...')).toBeInTheDocument();

    useMediaSpy.mockReturnValue({ blobUrl: null, loading: false, error: 'Lỗi tải video' });
    rerender(
      <MessageBubble
        message={{ ...VIDEO_MSG, id: 'm4-err' }}
        getValidGoogleToken={vi.fn()}
        onPreviewImage={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByText('Lỗi tải video')).toBeInTheDocument();
  });

  it('renders ChatWindow empty state, messages, progress bars, cancel upload button, and drag-drop files', () => {
    const onDropFiles = vi.fn();
    const onCancelUpload = vi.fn();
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
        onCancelUpload={onCancelUpload}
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
          {
            tempId: 'up2',
            fileName: 'broken.zip',
            fileSize: 512,
            percent: 10,
            status: 'error',
            error: 'Lỗi mạng',
          },
        ]}
        loading={false}
        hasActiveFilter={false}
        activeTab="all"
        getValidGoogleToken={vi.fn()}
        onPreviewImage={vi.fn()}
        onDeleteMessage={vi.fn()}
        onCancelUpload={onCancelUpload}
        onDropFiles={onDropFiles}
      />
    );

    expect(screen.getByText('video.mp4')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hủy tải lên video.mp4' }));
    expect(onCancelUpload).toHaveBeenCalledWith('up1');

    fireEvent.click(screen.getByRole('button', { name: 'Hủy tải lên broken.zip' }));
    expect(onCancelUpload).toHaveBeenCalledWith('up2');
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
    vi.spyOn(driveStorage, 'useDriveQuota').mockReturnValue({
      quota: null,
      loading: false,
      error: null,
      refreshQuota: vi.fn(),
    });
    vi.spyOn(driveStorage, 'useResumableSessions').mockReturnValue([]);
    vi.spyOn(chatHook, 'useChatMessages').mockReturnValue({
      messages: [],
      loading: false,
      error: null,
      realtimeConnected: false,
      uploads: [],
      sendTextMessage: vi.fn(),
      sendFiles: vi.fn(),
      cancelUpload: vi.fn(),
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
    const refreshQuotaMock = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(driveStorage, 'useDriveQuota').mockReturnValue({
      quota: {
        limit: 1024 ** 3 * 15,
        usage: 1024 ** 3 * 2,
        remaining: 1024 ** 3 * 13,
        usagePercent: 13,
      },
      loading: false,
      error: null,
      refreshQuota: refreshQuotaMock,
    });
    const sendFilesMock = vi.fn().mockResolvedValue(undefined);
    const useChatSpy = vi.spyOn(chatHook, 'useChatMessages').mockReturnValue({
      messages: [TEXT_MSG, IMAGE_MSG],
      loading: false,
      error: 'Lỗi thử nghiệm',
      realtimeConnected: true,
      uploads: [],
      sendTextMessage: vi.fn(),
      sendFiles: sendFilesMock,
      cancelUpload: vi.fn(),
      deleteMessage: vi.fn(),
      clearError: clearChatError,
    });

    vi.spyOn(driveStorage, 'useResumableSessions').mockReturnValue([
      {
        fingerprint: 'interrupted.mp4::2048::1::video/mp4',
        fileName: 'interrupted.mp4',
        fileSize: 2048,
        lastModified: 1,
        mimeType: 'video/mp4',
        uploadUrl: 'https://upload.drive/interrupted',
        uploadedBytes: 1024,
        updatedAt: Date.now(),
      },
    ]);

    rerender(<ChatPage />);
    expect(screen.getByText('Cloud của tôi')).toBeInTheDocument();
    expect(screen.getByText('Còn 13 GB')).toBeInTheDocument();
    expect(screen.getByText('interrupted.mp4')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Lỗi thử nghiệm');

    const resumeFile = new File(['part2'], 'interrupted.mp4', { type: 'video/mp4' });
    fireEvent.change(screen.getByLabelText('Chọn lại file để tiếp tục tải lên'), {
      target: { files: [resumeFile] },
    });
    expect(sendFilesMock).toHaveBeenCalledWith([resumeFile]);

    const lastHookArgs = useChatSpy.mock.calls.at(-1)?.[0];
    lastHookArgs?.onStorageChanged?.();
    expect(refreshQuotaMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo lỗi' }));
    expect(clearChatError).toHaveBeenCalledTimes(1);
    expect(clearAuthError).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Mở tìm kiếm' }));
    expect(screen.getByLabelText('Tìm kiếm tin nhắn và file')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xem ảnh photo.png' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const clearCacheSpy = vi.spyOn(driveStorage, 'clearLocalMediaCache');
    const clearSessionsSpy = vi.spyOn(driveStorage, 'clearResumableSessions');
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));
    expect(clearCacheSpy).toHaveBeenCalledTimes(1);
    expect(clearSessionsSpy).toHaveBeenCalledTimes(1);
    expect(logoutMock).toHaveBeenCalledTimes(1);
  });

  it('renders ResumableBanner for interrupted sessions, triggers resume file selection and dismiss', () => {
    const onResumeFiles = vi.fn();
    const onDismissSession = vi.fn();
    const sessions: driveStorage.DriveResumableSession[] = [
      {
        fingerprint: 'video.mp4::2048::1::video/mp4',
        fileName: 'video.mp4',
        fileSize: 2048,
        lastModified: 1,
        mimeType: 'video/mp4',
        uploadUrl: 'https://upload.drive/1',
        uploadedBytes: 1024,
        updatedAt: Date.now(),
      },
    ];

    const { rerender } = render(
      <ResumableBanner
        sessions={[]}
        onResumeFiles={onResumeFiles}
        onDismissSession={onDismissSession}
      />
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    rerender(
      <ResumableBanner
        sessions={sessions}
        onResumeFiles={onResumeFiles}
        onDismissSession={onDismissSession}
      />
    );

    expect(screen.getByText('video.mp4')).toBeInTheDocument();
    expect(screen.getByText(/50%/)).toBeInTheDocument();

    const file = new File(['data'], 'video.mp4', { type: 'video/mp4' });
    fireEvent.change(screen.getByLabelText('Chọn lại file để tiếp tục tải lên'), {
      target: { files: [file] },
    });
    expect(onResumeFiles).toHaveBeenCalledWith([file]);

    fireEvent.click(screen.getByRole('button', { name: 'Chọn lại để tiếp tục' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xóa phiên tải dở video.mp4' }));
    expect(onDismissSession).toHaveBeenCalledWith('video.mp4::2048::1::video/mp4');
  });
});
