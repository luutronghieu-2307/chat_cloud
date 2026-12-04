import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as chatApi from '@/features/chat/chat.api';
import { useChatMessages } from '@/features/chat/chat.hook';
import type { ChatMessage, RealtimeHandlers } from '@/features/chat/chat.model';
import * as driveStorage from '@/features/drive-storage';

const SAMPLE_MSG: ChatMessage = {
  id: 'm1',
  user_id: 'u1',
  content: 'Xin chào',
  message_type: 'text',
  drive_file_id: null,
  file_name: null,
  file_mime_type: null,
  file_size: null,
  created_at: '2026-12-04T10:00:00Z',
};

describe('useChatMessages', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    driveStorage.clearLocalMediaCache();
    driveStorage.clearResumableSessions();
  });

  it('loads messages, syncs realtime events without duplicates, and sends text', async () => {
    let handlers: RealtimeHandlers | undefined;
    vi.spyOn(chatApi, 'fetchMessages').mockResolvedValue([SAMPLE_MSG]);
    vi.spyOn(chatApi, 'subscribeToMessages').mockImplementation((h) => {
      handlers = h;
      return vi.fn();
    });
    vi.spyOn(chatApi, 'insertMessage').mockResolvedValue({
      ...SAMPLE_MSG,
      id: 'm2',
      content: 'Tin mới',
    });

    const { result } = renderHook(() =>
      useChatMessages({
        user: { id: 'u1', email: 'owner@gmail.com' },
        getValidGoogleToken: vi.fn().mockResolvedValue('tok'),
        driveFolderId: 'fld-1',
        onFolderResolved: vi.fn().mockResolvedValue(undefined),
        searchKeyword: '',
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.messages).toHaveLength(1);

    act(() => {
      handlers?.onStatusChange?.(true);
      handlers?.onInsert(SAMPLE_MSG); // duplicate ignored
      handlers?.onInsert({ ...SAMPLE_MSG, id: 'm3', content: 'Từ mobile' });
      handlers?.onUpdate({ ...SAMPLE_MSG, id: 'm3', content: 'Đã sửa' });
    });
    expect(result.current.realtimeConnected).toBe(true);
    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1].content).toBe('Đã sửa');

    await act(async () => {
      await result.current.sendTextMessage('  Tin mới  ');
    });
    expect(result.current.messages).toHaveLength(3);

    act(() => {
      handlers?.onDelete('m3');
    });
    expect(result.current.messages).toHaveLength(2);
  });

  it('uploads files to Drive (retrying once on 401), resolves folder, and deletes Drive + DB', async () => {
    vi.spyOn(chatApi, 'fetchMessages').mockResolvedValue([]);
    vi.spyOn(chatApi, 'subscribeToMessages').mockReturnValue(vi.fn());

    const getToken = vi
      .fn()
      .mockResolvedValueOnce('expired')
      .mockResolvedValueOnce('fresh')
      .mockResolvedValue('fresh');
    const onFolderResolved = vi.fn().mockResolvedValue(undefined);

    vi.spyOn(driveStorage, 'findOrCreateAppFolder')
      .mockRejectedValueOnce(new driveStorage.DriveHttpError('Unauthorized', 401))
      .mockResolvedValue('fld-new');
    vi.spyOn(driveStorage, 'uploadFileToDrive').mockImplementation(
      async (_file, _tok, _folder, onProgress) => {
        onProgress?.(100);
        return {
          id: 'drv-99',
          name: 'archive.zip',
          mimeType: 'application/zip',
          size: 2048,
        };
      }
    );

    const fileMsg: ChatMessage = {
      ...SAMPLE_MSG,
      id: 'm-file',
      content: 'Gửi zip',
      message_type: 'file',
      drive_file_id: 'drv-99',
      file_name: 'archive.zip',
      file_mime_type: 'application/zip',
      file_size: 2048,
    };
    vi.spyOn(chatApi, 'insertMessage').mockResolvedValue(fileMsg);
    const deleteDriveSpy = vi.spyOn(driveStorage, 'deleteDriveFile').mockResolvedValue();
    const deleteDbSpy = vi.spyOn(chatApi, 'deleteMessageRecord').mockResolvedValue();

    const { result } = renderHook(() =>
      useChatMessages({
        user: { id: 'u1', email: 'owner@gmail.com' },
        getValidGoogleToken: getToken,
        driveFolderId: null,
        onFolderResolved,
        searchKeyword: '',
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    const zip = new File(['abc'], 'archive.zip', { type: 'application/zip' });
    await act(async () => {
      await result.current.sendFiles([zip], 'Gửi zip');
    });

    expect(onFolderResolved).toHaveBeenCalledWith('fld-new');
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.uploads).toEqual([]);

    await act(async () => {
      await result.current.deleteMessage(fileMsg);
    });

    expect(deleteDriveSpy).toHaveBeenCalledWith('drv-99', 'fresh');
    expect(deleteDbSpy).toHaveBeenCalledWith('m-file');
    expect(result.current.messages).toHaveLength(0);
  });

  it('surfaces errors when loading or uploading fails', async () => {
    vi.spyOn(chatApi, 'fetchMessages').mockRejectedValue(new Error('Load failed'));
    vi.spyOn(chatApi, 'subscribeToMessages').mockReturnValue(vi.fn());

    const { result } = renderHook(() =>
      useChatMessages({
        user: { id: 'u1', email: 'owner@gmail.com' },
        getValidGoogleToken: vi.fn().mockRejectedValue(new Error('Token err')),
        driveFolderId: 'fld-1',
        onFolderResolved: vi.fn().mockResolvedValue(undefined),
        searchKeyword: '',
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Load failed');

    act(() => {
      result.current.clearError();
    });
    expect(result.current.error).toBeNull();

    const file = new File(['x'], 'bad.txt');
    await act(async () => {
      await result.current.sendFiles([file]);
    });
    expect(result.current.error).toBe('Token err');
    expect(result.current.uploads[0].status).toBe('error');
  });

  it('runs at most 3 concurrent uploads, caches folder ID across files, and manages local media cache', async () => {
    vi.spyOn(chatApi, 'fetchMessages').mockResolvedValue([]);
    vi.spyOn(chatApi, 'subscribeToMessages').mockReturnValue(vi.fn());
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:local-preview');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const getToken = vi.fn().mockResolvedValue('tok-parallel');
    const folderSpy = vi
      .spyOn(driveStorage, 'findOrCreateAppFolder')
      .mockResolvedValue('fld-cached');
    const onFolderResolved = vi.fn().mockResolvedValue(undefined);

    let activeUploads = 0;
    let peakActiveUploads = 0;
    const resolvers: Array<() => void> = [];

    vi.spyOn(driveStorage, 'uploadFileToDrive').mockImplementation(async (file) => {
      activeUploads += 1;
      peakActiveUploads = Math.max(peakActiveUploads, activeUploads);
      await new Promise<void>((resolve) => {
        resolvers.push(() => {
          activeUploads -= 1;
          resolve();
        });
      });
      return {
        id: `drv-${file.name}`,
        name: file.name,
        mimeType: file.type,
        size: file.size,
      };
    });

    vi.spyOn(chatApi, 'insertMessage').mockImplementation(async (payload) => ({
      id: `msg-${payload.drive_file_id}`,
      user_id: payload.user_id,
      content: payload.content,
      message_type: payload.message_type,
      drive_file_id: payload.drive_file_id ?? null,
      file_name: payload.file_name ?? null,
      file_mime_type: payload.file_mime_type ?? null,
      file_size: payload.file_size ?? null,
      created_at: '2026-12-04T11:00:00Z',
    }));
    vi.spyOn(driveStorage, 'deleteDriveFile').mockResolvedValue();
    vi.spyOn(chatApi, 'deleteMessageRecord').mockResolvedValue();

    const { result } = renderHook(() =>
      useChatMessages({
        user: { id: 'u1', email: 'owner@gmail.com' },
        getValidGoogleToken: getToken,
        driveFolderId: null,
        onFolderResolved,
        searchKeyword: '',
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    const files = [
      new File(['1'], 'pic.png', { type: 'image/png' }),
      new File(['2'], 'clip.mp4', { type: 'video/mp4' }),
      new File(['3'], 'doc.zip', { type: 'application/zip' }),
      new File(['4'], 'extra.png', { type: 'image/png' }),
    ];

    let sendPromise!: Promise<void>;
    act(() => {
      sendPromise = result.current.sendFiles(files, 'Batch');
    });

    await waitFor(() => expect(resolvers).toHaveLength(3));
    expect(peakActiveUploads).toBe(3);
    expect(result.current.uploads).toHaveLength(4);
    expect(folderSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvers[0]();
    });

    await waitFor(() => expect(resolvers).toHaveLength(4));
    expect(peakActiveUploads).toBe(3);

    await act(async () => {
      resolvers[1]();
      resolvers[2]();
      resolvers[3]();
      await sendPromise;
    });

    expect(folderSpy).toHaveBeenCalledTimes(1);
    expect(onFolderResolved).toHaveBeenCalledTimes(1);
    expect(driveStorage.hasCachedMedia('drv-pic.png')).toBe(true);
    expect(driveStorage.hasCachedMedia('drv-clip.mp4')).toBe(true);
    expect(driveStorage.hasCachedMedia('drv-doc.zip')).toBe(false);
    expect(driveStorage.hasCachedMedia('drv-extra.png')).toBe(true);

    const videoMsg = result.current.messages.find((m) => m.drive_file_id === 'drv-clip.mp4');
    expect(videoMsg).toBeDefined();

    await act(async () => {
      if (videoMsg) {
        await result.current.deleteMessage(videoMsg);
      }
    });

    expect(revokeSpy).toHaveBeenCalled();
    expect(driveStorage.hasCachedMedia('drv-clip.mp4')).toBe(false);
  });

  it('handles sendTextMessage errors and retries deleteDriveFile once on 401', async () => {
    vi.spyOn(chatApi, 'fetchMessages').mockResolvedValue([]);
    vi.spyOn(chatApi, 'subscribeToMessages').mockReturnValue(vi.fn());
    vi.spyOn(chatApi, 'insertMessage').mockRejectedValueOnce(new Error('Insert failed'));

    const getToken = vi
      .fn()
      .mockResolvedValueOnce('stale-tok')
      .mockResolvedValueOnce('fresh-tok');
    const deleteDriveSpy = vi
      .spyOn(driveStorage, 'deleteDriveFile')
      .mockRejectedValueOnce(new driveStorage.DriveHttpError('Expired', 401))
      .mockResolvedValueOnce();
    const deleteDbSpy = vi.spyOn(chatApi, 'deleteMessageRecord').mockResolvedValue();

    const { result } = renderHook(() =>
      useChatMessages({
        user: { id: 'u1', email: 'owner@gmail.com' },
        getValidGoogleToken: getToken,
        driveFolderId: 'fld-1',
        onFolderResolved: vi.fn().mockResolvedValue(undefined),
        searchKeyword: '',
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.sendTextMessage('Tin lỗi');
    });
    expect(result.current.error).toBe('Insert failed');

    await act(async () => {
      await result.current.deleteMessage({
        ...SAMPLE_MSG,
        id: 'm-retry-del',
        message_type: 'image',
        drive_file_id: 'drv-retry',
      });
    });

    expect(getToken).toHaveBeenNthCalledWith(1, false);
    expect(getToken).toHaveBeenNthCalledWith(2, true);
    expect(deleteDriveSpy).toHaveBeenCalledTimes(2);
    expect(deleteDbSpy).toHaveBeenCalledWith('m-retry-del');
  });

  it('cancels active and queued uploads via AbortSignal without surfacing error', async () => {
    vi.spyOn(chatApi, 'fetchMessages').mockResolvedValue([]);
    vi.spyOn(chatApi, 'subscribeToMessages').mockReturnValue(vi.fn());
    vi.spyOn(driveStorage, 'findOrCreateAppFolder').mockResolvedValue('fld-1');

    const signals: Array<{ name: string; signal?: AbortSignal; resolve: () => void }> = [];
    vi.spyOn(driveStorage, 'uploadFileToDrive').mockImplementation(
      async (file, _tok, _fld, _onProgress, options) => {
        await new Promise<void>((resolve, reject) => {
          signals.push({ name: file.name, signal: options?.signal, resolve });
          options?.signal?.addEventListener(
            'abort',
            () => reject(new driveStorage.DriveUploadAbortedError('Đã hủy')),
            { once: true }
          );
        });
        return {
          id: `drv-${file.name}`,
          name: file.name,
          mimeType: file.type,
          size: file.size,
        };
      }
    );
    vi.spyOn(chatApi, 'insertMessage').mockImplementation(async (payload) => ({
      id: `msg-${payload.drive_file_id}`,
      user_id: payload.user_id,
      content: payload.content,
      message_type: payload.message_type,
      drive_file_id: payload.drive_file_id ?? null,
      file_name: payload.file_name ?? null,
      file_mime_type: payload.file_mime_type ?? null,
      file_size: payload.file_size ?? null,
      created_at: '2026-12-04T11:00:00Z',
    }));

    const { result } = renderHook(() =>
      useChatMessages({
        user: { id: 'u1', email: 'owner@gmail.com' },
        getValidGoogleToken: vi.fn().mockResolvedValue('tok'),
        driveFolderId: 'fld-1',
        onFolderResolved: vi.fn().mockResolvedValue(undefined),
        searchKeyword: '',
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    const files = [
      new File(['1'], 'f1.bin'),
      new File(['2'], 'f2.bin'),
      new File(['3'], 'f3.bin'),
      new File(['4'], 'f4-queued.bin'),
    ];

    let sendPromise!: Promise<void>;
    act(() => {
      sendPromise = result.current.sendFiles(files);
    });

    await waitFor(() => expect(signals).toHaveLength(3));
    expect(result.current.uploads).toHaveLength(4);

    const activeUploadId = result.current.uploads[0].tempId;
    const queuedUploadId = result.current.uploads[3].tempId;

    const removeSessionSpy = vi.spyOn(driveStorage, 'removeResumableSession');
    act(() => {
      result.current.cancelUpload(queuedUploadId);
      result.current.cancelUpload(activeUploadId);
    });

    expect(signals[0].signal?.aborted).toBe(true);
    expect(removeSessionSpy).toHaveBeenCalledTimes(2);

    await act(async () => {
      signals[1].resolve();
      signals[2].resolve();
      await sendPromise;
    });

    expect(result.current.error).toBeNull();
    expect(result.current.uploads).toEqual([]);
    expect(signals.some((item) => item.name === 'f4-queued.bin')).toBe(false);
    expect(result.current.messages.map((m) => m.file_name)).toEqual(['f2.bin', 'f3.bin']);
  });

  it('blocks files exceeding remaining Drive quota and notifies storage changes on upload and delete', async () => {
    vi.spyOn(chatApi, 'fetchMessages').mockResolvedValue([]);
    vi.spyOn(chatApi, 'subscribeToMessages').mockReturnValue(vi.fn());
    vi.spyOn(driveStorage, 'findOrCreateAppFolder').mockResolvedValue('fld-1');
    const uploadSpy = vi.spyOn(driveStorage, 'uploadFileToDrive').mockResolvedValue({
      id: 'drv-small',
      name: 'small.txt',
      mimeType: 'text/plain',
      size: 5,
    });
    const insertedMsg: ChatMessage = {
      ...SAMPLE_MSG,
      id: 'm-small',
      message_type: 'file',
      drive_file_id: 'drv-small',
      file_name: 'small.txt',
      file_mime_type: 'text/plain',
      file_size: 5,
    };
    vi.spyOn(chatApi, 'insertMessage').mockResolvedValue(insertedMsg);
    vi.spyOn(driveStorage, 'deleteDriveFile').mockResolvedValue();
    vi.spyOn(chatApi, 'deleteMessageRecord').mockResolvedValue();
    const onStorageChanged = vi.fn();

    const { result } = renderHook(() =>
      useChatMessages({
        user: { id: 'u1', email: 'owner@gmail.com' },
        getValidGoogleToken: vi.fn().mockResolvedValue('tok'),
        driveFolderId: 'fld-1',
        remainingQuotaBytes: 10,
        onFolderResolved: vi.fn().mockResolvedValue(undefined),
        onStorageChanged,
        searchKeyword: '',
      })
    );

    await waitFor(() => expect(result.current.loading).toBe(false));

    const oversized = new File(['0123456789012345'], 'too-big.bin'); // 16 bytes > 10
    const fitting = new File(['hello'], 'small.txt', { type: 'text/plain' }); // 5 bytes <= 10

    await act(async () => {
      await result.current.sendFiles([oversized, fitting]);
    });

    expect(result.current.error).toContain('too-big.bin');
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(onStorageChanged).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.deleteMessage(insertedMsg);
    });

    expect(onStorageChanged).toHaveBeenCalledTimes(2);
  });
});

