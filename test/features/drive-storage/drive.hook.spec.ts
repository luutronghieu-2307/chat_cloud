import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as driveApi from '@/features/drive-storage/drive.api';
import { useDriveMedia } from '@/features/drive-storage/drive.hook';
import { DriveHttpError } from '@/features/drive-storage/drive.model';

describe('useDriveMedia', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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
});
