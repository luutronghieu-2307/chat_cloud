import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DRIVE_RESUMABLE_SESSION_TTL_MS,
  DRIVE_RESUMABLE_SESSIONS_KEY,
  MAX_SAVED_UPLOAD_SESSIONS,
} from '@/features/drive-storage/drive.config';
import { useResumableSessions } from '@/features/drive-storage/drive.hook';
import {
  DriveHttpError,
  DriveUploadAbortedError,
  type DriveResumableSession,
} from '@/features/drive-storage/drive.model';
import {
  buildUploadSessionFingerprint,
  clearResumableSessions,
  getEmptyResumableSessionsSnapshot,
  getResumableSession,
  getResumableSessionsSnapshot,
  listResumableSessions,
  queryResumableUploadOffset,
  removeResumableSession,
  saveFileResumableProgress,
  saveResumableSession,
  subscribeResumableSessions,
} from '@/features/drive-storage/drive.session';

function makeSession(overrides: Partial<DriveResumableSession> = {}): DriveResumableSession {
  return {
    fingerprint: 'video.mp4::1000::123::video/mp4',
    fileName: 'video.mp4',
    fileSize: 1000,
    lastModified: 123,
    mimeType: 'video/mp4',
    uploadUrl: 'https://upload.drive/sess-1',
    uploadedBytes: 256,
    updatedAt: Date.now(),
    ...overrides,
  };
}

describe('drive.session (resumable session persistence & offset probe)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearResumableSessions();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds deterministic fingerprints with mimeType fallback', () => {
    const f1 = new File(['a'], 'clip.mp4', { type: 'video/mp4', lastModified: 555 });
    const f2 = new File(['a'], 'raw.bin', { type: '', lastModified: 777 });

    expect(buildUploadSessionFingerprint(f1)).toBe('clip.mp4::1::555::video/mp4');
    expect(buildUploadSessionFingerprint(f2)).toBe(
      'raw.bin::1::777::application/octet-stream'
    );
  });

  it('saves, reads, updates, sorts, removes, and clears sessions', () => {
    const base = Date.now();
    saveResumableSession(makeSession({ fingerprint: 'old', updatedAt: base - 500 }));
    saveResumableSession(makeSession({ fingerprint: 'new', updatedAt: base - 200 }));
    saveResumableSession(makeSession({ fingerprint: 'old', uploadedBytes: 900, updatedAt: base }));

    const list = listResumableSessions(base + 100);
    expect(list.map((item) => item.fingerprint)).toEqual(['old', 'new']);
    expect(getResumableSession('old', base + 100)?.uploadedBytes).toBe(900);
    expect(getResumableSession('missing', base + 100)).toBeNull();

    saveFileResumableProgress(
      null,
      { name: 'ignored', size: 10, lastModified: 1 },
      'text/plain',
      'https://u',
      5
    );
    expect(listResumableSessions(base + 100)).toHaveLength(2);

    removeResumableSession('old');
    expect(listResumableSessions(base + 100).map((item) => item.fingerprint)).toEqual(['new']);

    removeResumableSession('does-not-exist');
    clearResumableSessions();
    expect(listResumableSessions(base + 100)).toEqual([]);
  });

  it('prunes expired TTL sessions and caps saved sessions at max limit', () => {
    const now = DRIVE_RESUMABLE_SESSION_TTL_MS + 10_000;
    window.localStorage.setItem(
      DRIVE_RESUMABLE_SESSIONS_KEY,
      JSON.stringify([
        makeSession({ fingerprint: 'expired', updatedAt: 1000 }),
        { invalid: true },
        makeSession({ fingerprint: 'fresh', updatedAt: now - 1000 }),
      ])
    );

    const active = listResumableSessions(now);
    expect(active.map((item) => item.fingerprint)).toEqual(['fresh']);

    clearResumableSessions();
    for (let i = 0; i < MAX_SAVED_UPLOAD_SESSIONS + 5; i += 1) {
      saveResumableSession(
        makeSession({ fingerprint: `s-${i}`, updatedAt: now + i })
      );
    }

    const capped = listResumableSessions(now + 100);
    expect(capped).toHaveLength(MAX_SAVED_UPLOAD_SESSIONS);
    expect(capped[0].fingerprint).toBe(`s-${MAX_SAVED_UPLOAD_SESSIONS + 4}`);
  });

  it('resists corrupted localStorage payloads and storage exceptions', () => {
    window.localStorage.setItem(DRIVE_RESUMABLE_SESSIONS_KEY, '{not-json');
    expect(listResumableSessions()).toEqual([]);

    window.localStorage.setItem(DRIVE_RESUMABLE_SESSIONS_KEY, JSON.stringify({ notArray: true }));
    expect(listResumableSessions()).toEqual([]);

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Blocked');
    });

    expect(() => saveResumableSession(makeSession())).not.toThrow();
    expect(listResumableSessions()).toEqual([]);
    expect(() => clearResumableSessions()).not.toThrow();
  });

  it('notifies subscribers & useResumableSessions hook on mutations and cross-tab storage events', () => {
    expect(getEmptyResumableSessionsSnapshot()).toEqual([]);
    const snap1 = getResumableSessionsSnapshot();
    const snap2 = getResumableSessionsSnapshot();
    expect(snap1).toBe(snap2);

    const listener = vi.fn();
    const unsub = subscribeResumableSessions(listener);

    const { result } = renderHook(() => useResumableSessions());
    expect(result.current).toEqual([]);

    act(() => {
      saveResumableSession(makeSession({ fingerprint: 'live-1', fileName: 'movie.mp4' }));
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(result.current).toHaveLength(1);
    expect(result.current[0].fileName).toBe('movie.mp4');

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated_key' }));
    });
    expect(listener).toHaveBeenCalledTimes(1);

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: DRIVE_RESUMABLE_SESSIONS_KEY })
      );
    });
    expect(listener).toHaveBeenCalledTimes(2);

    act(() => {
      clearResumableSessions();
    });
    expect(result.current).toEqual([]);
    unsub();
  });

  it('probes Google Drive resumable upload offsets for 308, 200, 404/410, 5xx, network, and abort', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        status: 308,
        headers: new Headers({ Range: 'bytes=0-3' }),
      })
      .mockResolvedValueOnce({
        status: 308,
        headers: new Headers(),
      })
      .mockResolvedValueOnce({
        status: 200,
        json: async () => ({ id: 'drv-done' }),
      })
      .mockResolvedValueOnce({
        status: 201,
        json: async () => ({}),
      })
      .mockResolvedValueOnce({ status: 404 })
      .mockResolvedValueOnce({ status: 410 })
      .mockResolvedValueOnce({ status: 503 });
    vi.stubGlobal('fetch', fetchMock);

    await expect(queryResumableUploadOffset('https://u', 10)).resolves.toEqual({
      done: false,
      nextOffset: 4,
    });
    await expect(queryResumableUploadOffset('https://u', 10)).resolves.toEqual({
      done: false,
      nextOffset: 0,
    });
    await expect(queryResumableUploadOffset('https://u', 10)).resolves.toEqual({
      done: true,
      fileId: 'drv-done',
    });
    await expect(queryResumableUploadOffset('https://u', 10)).resolves.toBeNull();
    await expect(queryResumableUploadOffset('https://u', 10)).resolves.toBeNull();
    await expect(queryResumableUploadOffset('https://u', 10)).resolves.toBeNull();
    await expect(queryResumableUploadOffset('https://u', 10)).rejects.toBeInstanceOf(
      DriveHttpError
    );

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('offline')));
    await expect(queryResumableUploadOffset('https://u', 10)).rejects.toMatchObject({
      status: 0,
    });

    const controller = new AbortController();
    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(abortErr));
    await expect(
      queryResumableUploadOffset('https://u', 10, controller.signal)
    ).rejects.toBeInstanceOf(DriveUploadAbortedError);
  });
});
