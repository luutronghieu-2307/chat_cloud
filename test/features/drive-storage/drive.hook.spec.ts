import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as driveApi from '@/features/drive-storage/drive.api';
import {
  cacheLocalMediaFile,
  clearLocalMediaCache,
} from '@/features/drive-storage/drive.cache';
import { useDriveMedia, useDriveQuota } from '@/features/drive-storage/drive.hook';
import { DriveHttpError } from '@/features/drive-storage/drive.model';

describe('useDriveMedia', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearLocalMediaCache();
  });

  afterEach(() => {
    clearLocalMediaCache();
  });

  it('loads Blob URL and revokes it on unmount', async () => {
    const getValidToken = vi.fn().mockResolvedValue('tok-1');
    vi.spyOn(driveApi, 'fetchDriveFileBlobUrl').mockResolvedValue('blob:img-1');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const { result, unmount } = renderHook(() =>
      useDriveMedia('file-1', getValidToken, true)
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.blobUrl).toBe('blob:img-1');
    expect(result.current.error).toBeNull();

    unmount();
    expect(revokeSpy).toHaveBeenCalledWith('blob:img-1');
  });

  it('retries once with forceRefresh=true when Drive responds with 401', async () => {
    const getValidToken = vi
      .fn()
      .mockResolvedValueOnce('expired-tok')
      .mockResolvedValueOnce('fresh-tok');
    const fetchSpy = vi
      .spyOn(driveApi, 'fetchDriveFileBlobUrl')
      .mockRejectedValueOnce(new DriveHttpError('Expired', 401))
      .mockResolvedValueOnce('blob:refreshed');

    const { result } = renderHook(() =>
      useDriveMedia('file-2', getValidToken, true)
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(getValidToken).toHaveBeenNthCalledWith(1, false);
    expect(getValidToken).toHaveBeenNthCalledWith(2, true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.current.blobUrl).toBe('blob:refreshed');
  });

  it('skips fetching when disabled or fileId is null and surfaces non-401 errors', async () => {
    const getValidToken = vi.fn().mockResolvedValue('tok');
    const { result, rerender } = renderHook(
      ({ fileId, enabled }: { fileId: string | null; enabled: boolean }) =>
        useDriveMedia(fileId, getValidToken, enabled),
      { initialProps: { fileId: null as string | null, enabled: true } }
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.blobUrl).toBeNull();
    expect(getValidToken).not.toHaveBeenCalled();

    vi.spyOn(driveApi, 'fetchDriveFileBlobUrl').mockRejectedValue(
      new DriveHttpError('Forbidden', 403)
    );
    rerender({ fileId: 'file-3', enabled: true });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.error).toBe('Forbidden');
  });

  it('serves cached local ObjectURL immediately without fetching or revoking on unmount', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cached-local-vid');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    cacheLocalMediaFile('file-cached', new Blob(['video-bytes'], { type: 'video/mp4' }));

    const getValidToken = vi.fn().mockResolvedValue('tok');
    const fetchSpy = vi.spyOn(driveApi, 'fetchDriveFileBlobUrl');

    const { result, rerender, unmount } = renderHook(
      ({ enabled }: { enabled: boolean }) =>
        useDriveMedia('file-cached', getValidToken, enabled),
      { initialProps: { enabled: true } }
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.blobUrl).toBe('blob:cached-local-vid');
    expect(result.current.error).toBeNull();
    expect(getValidToken).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();

    rerender({ enabled: false });
    expect(result.current.blobUrl).toBeNull();
    expect(result.current.loading).toBe(false);

    unmount();
    expect(revokeSpy).not.toHaveBeenCalled();
  });
});

describe('useDriveQuota', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads quota when userId is set, retries on 401, and refreshes on demand', async () => {
    const getValidToken = vi
      .fn()
      .mockResolvedValueOnce('expired-tok')
      .mockResolvedValueOnce('fresh-tok')
      .mockResolvedValueOnce('fresh-tok');

    const quotaSpy = vi
      .spyOn(driveApi, 'fetchDriveStorageQuota')
      .mockRejectedValueOnce(new DriveHttpError('Unauthorized', 401))
      .mockResolvedValueOnce({
        limit: 1000,
        usage: 200,
        remaining: 800,
        usagePercent: 20,
      })
      .mockResolvedValueOnce({
        limit: 1000,
        usage: 350,
        remaining: 650,
        usagePercent: 35,
      });

    const { result, rerender } = renderHook(
      ({ userId }: { userId: string | null }) => useDriveQuota(userId, getValidToken),
      { initialProps: { userId: null as string | null } }
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.quota).toBeNull();
    expect(quotaSpy).not.toHaveBeenCalled();

    rerender({ userId: 'u1' });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.quota?.remaining).toBe(800);
    expect(getValidToken).toHaveBeenNthCalledWith(1, false);
    expect(getValidToken).toHaveBeenNthCalledWith(2, true);

    await act(async () => {
      await result.current.refreshQuota();
    });
    expect(result.current.quota?.remaining).toBe(650);
  });

  it('surfaces non-401 fetch errors', async () => {
    vi.spyOn(driveApi, 'fetchDriveStorageQuota').mockRejectedValue(
      new DriveHttpError('Forbidden', 403)
    );

    const { result } = renderHook(() =>
      useDriveQuota('u1', vi.fn().mockResolvedValue('tok'))
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Forbidden');
    expect(result.current.quota).toBeNull();
  });
});
