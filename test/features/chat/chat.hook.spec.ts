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
});

