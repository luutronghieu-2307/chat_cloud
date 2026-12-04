import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteDriveFile,
  downloadDriveFile,
  fetchDriveFileBlobUrl,
  fetchDriveStorageQuota,
  findOrCreateAppFolder,
} from '@/features/drive-storage/drive.api';

describe('drive.api', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('findOrCreateAppFolder', () => {
    it('reuses verified non-trashed existing folder ID', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ id: 'fld-existing', trashed: false }),
        })
      );

      await expect(findOrCreateAppFolder('tok', 'fld-existing')).resolves.toBe(
        'fld-existing'
      );
    });

    it('throws 401 DriveHttpError when verification returns 401', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: false,
          status: 401,
        })
      );

      await expect(findOrCreateAppFolder('tok', 'fld-existing')).rejects.toMatchObject({
        name: 'DriveHttpError',
        status: 401,
      });
    });

    it('finds existing folder by name or creates a new one when absent', async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ files: [{ id: 'fld-found' }] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ files: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ id: 'fld-created' }),
        });

      vi.stubGlobal('fetch', fetchMock);

      await expect(findOrCreateAppFolder('tok')).resolves.toBe('fld-found');
      await expect(findOrCreateAppFolder('tok')).resolves.toBe('fld-created');
    });
  });

  describe('fetchDriveStorageQuota', () => {
    it('parses standard Google Drive quota and unlimited accounts accurately', async () => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValueOnce({
            ok: true,
            json: async () => ({
              storageQuota: {
                limit: '16106127360',
                usage: '8053063680',
              },
            }),
          })
          .mockResolvedValueOnce({
            ok: true,
            json: async () => ({
              storageQuota: {
                usage: '1048576',
              },
            }),
          })
      );

      await expect(fetchDriveStorageQuota('tok')).resolves.toEqual({
        limit: 16106127360,
        usage: 8053063680,
        remaining: 8053063680,
        usagePercent: 50,
      });

      await expect(fetchDriveStorageQuota('tok')).resolves.toEqual({
        limit: null,
        usage: 1048576,
        remaining: null,
        usagePercent: null,
      });
    });

    it('throws DriveHttpError when about API returns non-ok status', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: false, status: 401 })
      );

      await expect(fetchDriveStorageQuota('tok')).rejects.toMatchObject({
        name: 'DriveHttpError',
        status: 401,
      });
    });
  });

  describe('fetchDriveFileBlobUrl, downloadDriveFile, deleteDriveFile', () => {
    it('fetches blob URL and triggers download cleanup', async () => {
      const createSpy = vi
        .spyOn(URL, 'createObjectURL')
        .mockReturnValue('blob:drive-1');
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
      const clickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => {});

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          blob: async () => new Blob(['data']),
        })
      );

      await expect(fetchDriveFileBlobUrl('f1', 'tok')).resolves.toBe('blob:drive-1');
      await downloadDriveFile('f1', 'report.zip', 'tok');

      expect(createSpy).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeSpy).toHaveBeenCalledWith('blob:drive-1');
    });

    it('deletes file ignoring 404 and throwing on other non-ok status', async () => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValueOnce({ ok: true, status: 204 })
          .mockResolvedValueOnce({ ok: false, status: 404 })
          .mockResolvedValueOnce({ ok: false, status: 403 })
      );

      await expect(deleteDriveFile('f1', 'tok')).resolves.toBeUndefined();
      await expect(deleteDriveFile('f2', 'tok')).resolves.toBeUndefined();
      await expect(deleteDriveFile('f3', 'tok')).rejects.toMatchObject({ status: 403 });
    });
  });
});

