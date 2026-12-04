import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DriveHttpError,
  DriveUploadAbortedError,
} from '@/features/drive-storage/drive.model';
import {
  buildUploadSessionFingerprint,
  clearResumableSessions,
  getResumableSession,
  saveResumableSession,
} from '@/features/drive-storage/drive.session';
import { uploadFileToDrive } from '@/features/drive-storage/drive.upload';

describe('drive.upload (chunked resumable + retry + abort)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearResumableSessions();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uploads small file in one chunk and reports progress', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ Location: 'https://upload.drive/session-1' }),
      })
    );

    const requestHeaders: Record<string, string> = {};
    class MockXHR {
      status = 200;
      responseText = JSON.stringify({ id: 'file-123' });
      upload: { onprogress?: (e: ProgressEvent) => void } = {};
      onload?: () => void;
      onerror?: () => void;
      onabort?: () => void;
      open = vi.fn();
      setRequestHeader = vi.fn((k: string, v: string) => {
        requestHeaders[k] = v;
      });
      getResponseHeader = vi.fn().mockReturnValue(null);
      abort = vi.fn();
      send = vi.fn(() => {
        this.upload.onprogress?.({
          lengthComputable: true,
          loaded: 3,
          total: 5,
        } as ProgressEvent);
        this.onload?.();
      });
    }

    vi.stubGlobal('XMLHttpRequest', MockXHR);

    const onProgress = vi.fn();
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    const res = await uploadFileToDrive(file, 'tok', 'fld-1', onProgress);

    expect(requestHeaders['Content-Range']).toBe('bytes 0-4/5');
    expect(onProgress).toHaveBeenCalledWith(60);
    expect(onProgress).toHaveBeenLastCalledWith(100);
    expect(res).toEqual({
      id: 'file-123',
      name: 'notes.txt',
      mimeType: 'text/plain',
      size: 5,
    });
  });

  it('splits large file into chunks with Content-Range and handles 308 Resume Incomplete', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ Location: 'https://upload.drive/chunked-1' }),
      })
    );

    const rangesSent: string[] = [];
    let chunkIndex = 0;

    class ChunkedXHR {
      status = 200;
      responseText = '';
      upload: { onprogress?: (e: ProgressEvent) => void } = {};
      onload?: () => void;
      onerror?: () => void;
      onabort?: () => void;
      private headers: Record<string, string> = {};
      open = vi.fn();
      setRequestHeader = vi.fn((k: string, v: string) => {
        this.headers[k] = v;
      });
      getResponseHeader = vi.fn((name: string) => {
        if (name === 'Range' && this.status === 308) {
          return chunkIndex === 1 ? 'bytes=0-3' : 'bytes=0-7';
        }
        return null;
      });
      abort = vi.fn();
      send = vi.fn(() => {
        chunkIndex += 1;
        rangesSent.push(this.headers['Content-Range']);
        if (chunkIndex < 3) {
          this.status = 308;
        } else {
          this.status = 200;
          this.responseText = JSON.stringify({ id: 'drv-chunked' });
        }
        this.onload?.();
      });
    }

    vi.stubGlobal('XMLHttpRequest', ChunkedXHR);

    const onProgress = vi.fn();
    const file = new File(['0123456789'], 'big.bin', { type: 'application/octet-stream' });
    const res = await uploadFileToDrive(file, 'tok', null, onProgress, {
      chunkSize: 4,
    });

    expect(rangesSent).toEqual(['bytes 0-3/10', 'bytes 4-7/10', 'bytes 8-9/10']);
    expect(onProgress).toHaveBeenCalledWith(40);
    expect(onProgress).toHaveBeenCalledWith(80);
    expect(onProgress).toHaveBeenLastCalledWith(100);
    expect(res.id).toBe('drv-chunked');
  });

  it('handles 0-byte file uploads cleanly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ Location: 'https://upload.drive/empty-1' }),
      })
    );

    class EmptyXHR {
      status = 201;
      responseText = JSON.stringify({ id: 'drv-empty' });
      upload = {};
      onload?: () => void;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => this.onload?.());
    }

    vi.stubGlobal('XMLHttpRequest', EmptyXHR);

    const onProgress = vi.fn();
    const emptyFile = new File([], 'empty.txt', { type: 'text/plain' });
    const res = await uploadFileToDrive(emptyFile, 'tok', null, onProgress);

    expect(res).toEqual({
      id: 'drv-empty',
      name: 'empty.txt',
      mimeType: 'text/plain',
      size: 0,
    });
    expect(onProgress).toHaveBeenCalledWith(100);
  });

  it('auto-retries network errors and 503 responses with exponential backoff', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ Location: 'https://upload.drive/retry-1' }),
      })
    );

    let attempt = 0;
    class FlakyXHR {
      status = 200;
      responseText = '';
      upload = {};
      onload?: () => void;
      onerror?: () => void;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => {
        attempt += 1;
        if (attempt === 1) {
          this.onerror?.();
          return;
        }
        if (attempt === 2) {
          this.status = 503;
          this.onload?.();
          return;
        }
        this.status = 200;
        this.responseText = JSON.stringify({ id: 'drv-recovered' });
        this.onload?.();
      });
    }

    vi.stubGlobal('XMLHttpRequest', FlakyXHR);

    const file = new File(['abc'], 'flaky.txt', { type: 'text/plain' });
    const res = await uploadFileToDrive(file, 'tok', null, undefined, {
      maxRetries: 3,
      retryBaseDelayMs: 1,
    });

    expect(attempt).toBe(3);
    expect(res.id).toBe('drv-recovered');
  });

  it('waits for browser online event before retrying when offline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ Location: 'https://upload.drive/offline-1' }),
      })
    );
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    let attempt = 0;
    class OfflineXHR {
      status = 200;
      responseText = '';
      upload = {};
      onload?: () => void;
      onerror?: () => void;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => {
        attempt += 1;
        if (attempt === 1) {
          this.onerror?.();
          setTimeout(() => {
            window.dispatchEvent(new Event('online'));
          }, 10);
          return;
        }
        this.status = 200;
        this.responseText = JSON.stringify({ id: 'drv-online-again' });
        this.onload?.();
      });
    }

    vi.stubGlobal('XMLHttpRequest', OfflineXHR);

    const file = new File(['abc'], 'offline.txt');
    const res = await uploadFileToDrive(file, 'tok', null, undefined, {
      maxRetries: 2,
      retryBaseDelayMs: 5,
    });

    expect(attempt).toBe(2);
    expect(res.id).toBe('drv-online-again');
  });

  it('throws DriveHttpError when retries are exhausted or on non-retryable status', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ Location: 'https://upload.drive/fail-1' }),
      })
    );

    let attempts500 = 0;
    class Always500XHR {
      status = 500;
      responseText = '';
      upload = {};
      onload?: () => void;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => {
        attempts500 += 1;
        this.onload?.();
      });
    }
    vi.stubGlobal('XMLHttpRequest', Always500XHR);

    const file = new File(['x'], 'x.bin');
    await expect(
      uploadFileToDrive(file, 'tok', null, undefined, {
        maxRetries: 2,
        retryBaseDelayMs: 1,
      })
    ).rejects.toMatchObject({ status: 500 });
    expect(attempts500).toBe(3);

    let attempts401 = 0;
    class Auth401XHR extends Always500XHR {
      status = 401;
      send = vi.fn(() => {
        attempts401 += 1;
        this.onload?.();
      });
    }
    vi.stubGlobal('XMLHttpRequest', Auth401XHR);

    await expect(
      uploadFileToDrive(file, 'tok', null, undefined, {
        maxRetries: 3,
        retryBaseDelayMs: 1,
      })
    ).rejects.toMatchObject({ status: 401 });
    expect(attempts401).toBe(1);
  });

  it('throws DriveUploadAbortedError when aborted before start, during XHR, or during backoff', async () => {
    const file = new File(['hello'], 'cancel.txt');

    const preAborted = new AbortController();
    preAborted.abort();
    await expect(
      uploadFileToDrive(file, 'tok', null, undefined, { signal: preAborted.signal })
    ).rejects.toBeInstanceOf(DriveUploadAbortedError);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ Location: 'https://upload.drive/abort-1' }),
      })
    );

    const activeController = new AbortController();
    let abortSpy = vi.fn();
    class AbortableXHR {
      status = 0;
      responseText = '';
      upload = {};
      onload?: () => void;
      onerror?: () => void;
      onabort?: () => void;
      open = vi.fn();
      setRequestHeader = vi.fn();
      abort = abortSpy = vi.fn(() => {
        this.onabort?.();
      });
      send = vi.fn(() => {
        activeController.abort();
      });
    }

    vi.stubGlobal('XMLHttpRequest', AbortableXHR);
    await expect(
      uploadFileToDrive(file, 'tok', null, undefined, { signal: activeController.signal })
    ).rejects.toBeInstanceOf(DriveUploadAbortedError);
    expect(abortSpy).toHaveBeenCalledTimes(1);

    const delayController = new AbortController();
    class RetryThenAbortXHR {
      status = 503;
      responseText = '';
      upload = {};
      onload?: () => void;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => {
        this.onload?.();
        delayController.abort();
      });
    }
    vi.stubGlobal('XMLHttpRequest', RetryThenAbortXHR);

    await expect(
      uploadFileToDrive(file, 'tok', null, undefined, {
        signal: delayController.signal,
        maxRetries: 2,
        retryBaseDelayMs: 500,
      })
    ).rejects.toBeInstanceOf(DriveUploadAbortedError);

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const offlineAbortController = new AbortController();
    class OfflineAbortXHR extends RetryThenAbortXHR {
      send = vi.fn(() => {
        this.onload?.();
        setTimeout(() => offlineAbortController.abort(), 5);
      });
    }
    vi.stubGlobal('XMLHttpRequest', OfflineAbortXHR);

    await expect(
      uploadFileToDrive(file, 'tok', null, undefined, {
        signal: offlineAbortController.signal,
        maxRetries: 2,
        retryBaseDelayMs: 500,
      })
    ).rejects.toBeInstanceOf(DriveUploadAbortedError);
  });

  it('throws DriveHttpError when session init fails or Location header is missing', async () => {
    const file = new File(['x'], 'x.bin');

    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false, status: 401 }));
    await expect(uploadFileToDrive(file, 'tok')).rejects.toBeInstanceOf(DriveHttpError);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, headers: new Headers() })
    );
    await expect(uploadFileToDrive(file, 'tok')).rejects.toThrow('Location');
  });

  it('resumes interrupted upload from confirmed 308 offset and deletes session upon completion', async () => {
    const file = new File(['0123456789'], 'resume.bin', {
      type: 'application/octet-stream',
      lastModified: 1000,
    });
    const fingerprint = buildUploadSessionFingerprint(file);
    saveResumableSession({
      fingerprint,
      fileName: file.name,
      fileSize: file.size,
      lastModified: file.lastModified,
      mimeType: file.type,
      uploadUrl: 'https://upload.drive/saved-sess',
      uploadedBytes: 4,
      updatedAt: Date.now(),
    });

    const fetchMock = vi.fn().mockResolvedValue({
      status: 308,
      headers: new Headers({ Range: 'bytes=0-3' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const rangesSent: string[] = [];
    let chunkIndex = 0;
    class ResumeXHR {
      status = 200;
      responseText = '';
      upload = {};
      onload?: () => void;
      private headers: Record<string, string> = {};
      open = vi.fn();
      setRequestHeader = vi.fn((k: string, v: string) => {
        this.headers[k] = v;
      });
      getResponseHeader = vi.fn((name: string) =>
        name === 'Range' && this.status === 308 ? 'bytes=0-7' : null
      );
      send = vi.fn(() => {
        chunkIndex += 1;
        rangesSent.push(this.headers['Content-Range']);
        if (chunkIndex === 1) {
          this.status = 308;
        } else {
          this.status = 200;
          this.responseText = JSON.stringify({ id: 'drv-resumed' });
        }
        this.onload?.();
      });
    }
    vi.stubGlobal('XMLHttpRequest', ResumeXHR);

    const onProgress = vi.fn();
    const res = await uploadFileToDrive(file, 'tok', null, onProgress, { chunkSize: 4 });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://upload.drive/saved-sess',
      expect.objectContaining({
        method: 'PUT',
        headers: { 'Content-Range': 'bytes */10' },
      })
    );
    expect(rangesSent).toEqual(['bytes 4-7/10', 'bytes 8-9/10']);
    expect(onProgress).toHaveBeenCalledWith(40);
    expect(onProgress).toHaveBeenLastCalledWith(100);
    expect(res.id).toBe('drv-resumed');
    expect(getResumableSession(fingerprint)).toBeNull();
  });

  it('completes immediately when offset probe returns 200 and recreates session on 404/410', async () => {
    const fileDone = new File(['abcde'], 'already.bin', { lastModified: 2000 });
    const fpDone = buildUploadSessionFingerprint(fileDone);
    saveResumableSession({
      fingerprint: fpDone,
      fileName: fileDone.name,
      fileSize: fileDone.size,
      lastModified: fileDone.lastModified,
      mimeType: 'application/octet-stream',
      uploadUrl: 'https://upload.drive/already-done',
      uploadedBytes: 3,
      updatedAt: Date.now(),
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        status: 200,
        json: async () => ({ id: 'drv-already' }),
      })
    );
    const onProgressDone = vi.fn();
    const resDone = await uploadFileToDrive(fileDone, 'tok', null, onProgressDone);
    expect(resDone.id).toBe('drv-already');
    expect(onProgressDone).toHaveBeenCalledWith(100);
    expect(getResumableSession(fpDone)).toBeNull();

    // Expired session on probe (404) falls back to fresh createResumableSession, and chunk 404 clears session
    const fileExpired = new File(['abcde'], 'expired.bin', { lastModified: 3000 });
    const fpExpired = buildUploadSessionFingerprint(fileExpired);
    saveResumableSession({
      fingerprint: fpExpired,
      fileName: fileExpired.name,
      fileSize: fileExpired.size,
      lastModified: fileExpired.lastModified,
      mimeType: 'application/octet-stream',
      uploadUrl: 'https://upload.drive/expired-sess',
      uploadedBytes: 2,
      updatedAt: Date.now(),
    });

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({ status: 404 })
        .mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ Location: 'https://upload.drive/fresh-sess' }),
        })
    );

    class GoneChunkXHR {
      status = 410;
      responseText = '';
      upload = {};
      onload?: () => void;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => this.onload?.());
    }
    vi.stubGlobal('XMLHttpRequest', GoneChunkXHR);

    await expect(uploadFileToDrive(fileExpired, 'tok')).rejects.toMatchObject({ status: 410 });
    expect(getResumableSession(fpExpired)).toBeNull();
  });
});
