import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteDriveFile,
  downloadDriveFile,
  fetchDriveFileBlobUrl,
  findOrCreateAppFolder,
  uploadFileToDrive,
} from '@/features/drive-storage/drive.api';
import { DriveHttpError } from '@/features/drive-storage/drive.model';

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

  describe('uploadFileToDrive', () => {
    it('uploads file via resumable session and reports progress', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          headers: new Headers({ Location: 'https://upload.drive/session-1' }),
        })
      );

      class MockXHR {
        status = 200;
        responseText = JSON.stringify({ id: 'file-123' });
        upload: { onprogress?: (e: ProgressEvent) => void } = {};
        onload?: () => void;
        onerror?: () => void;
        open = vi.fn();
        setRequestHeader = vi.fn();
        send = vi.fn(() => {
          this.upload.onprogress?.({
            lengthComputable: true,
            loaded: 50,
            total: 100,
          } as ProgressEvent);
          this.onload?.();
        });
      }

      vi.stubGlobal('XMLHttpRequest', MockXHR);

      const onProgress = vi.fn();
      const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });
      const res = await uploadFileToDrive(file, 'tok', 'fld-1', onProgress);

      expect(onProgress).toHaveBeenCalledWith(50);
      expect(res).toEqual({
        id: 'file-123',
        name: 'notes.txt',
        mimeType: 'text/plain',
        size: 5,
      });
    });

    it('throws DriveHttpError on init failure, missing location, XHR error, or non-2xx XHR status', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce({ ok: false, status: 401 })
      );
      const file = new File(['x'], 'x.bin');
      await expect(uploadFileToDrive(file, 'tok')).rejects.toBeInstanceOf(DriveHttpError);

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, headers: new Headers() })
      );
      await expect(uploadFileToDrive(file, 'tok')).rejects.toThrow('Location');

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: true,
          headers: new Headers({ Location: 'https://upload.drive/s2' }),
        })
      );

      class FailStatusXHR {
        status = 500;
        responseText = '';
        upload = {};
        onload?: () => void;
        onerror?: () => void;
        open = vi.fn();
        setRequestHeader = vi.fn();
        send = vi.fn(() => this.onload?.());
      }
      vi.stubGlobal('XMLHttpRequest', FailStatusXHR);
      await expect(uploadFileToDrive(file, 'tok')).rejects.toMatchObject({ status: 500 });

      class NetworkErrorXHR extends FailStatusXHR {
        send = vi.fn(() => this.onerror?.());
      }
      vi.stubGlobal('XMLHttpRequest', NetworkErrorXHR);
      await expect(uploadFileToDrive(file, 'tok')).rejects.toThrow('Lỗi mạng');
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

