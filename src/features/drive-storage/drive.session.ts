import {
  DEFAULT_MIME_TYPE,
  DRIVE_ERRORS,
  DRIVE_RESUMABLE_SESSIONS_KEY,
  DRIVE_RESUMABLE_SESSION_TTL_MS,
  MAX_SAVED_UPLOAD_SESSIONS,
} from './drive.config';
import {
  DriveHttpError,
  DriveUploadAbortedError,
  type DriveChunkResult,
  type DriveResumableSession,
} from './drive.model';
import { throwIfUploadAborted } from './drive.retry';

const EMPTY_SESSIONS: DriveResumableSession[] = [];
const sessionListeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedSnapshot: DriveResumableSession[] = EMPTY_SESSIONS;

function notifySessionListeners(): void {
  cachedRaw = undefined;
  sessionListeners.forEach((listener) => listener());
}

function readRawSessions(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(DRIVE_RESUMABLE_SESSIONS_KEY);
  } catch {
    return null;
  }
}

function isValidSession(value: unknown): value is DriveResumableSession {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<DriveResumableSession>;
  return (
    typeof s.fingerprint === 'string' &&
    typeof s.fileName === 'string' &&
    typeof s.fileSize === 'number' &&
    typeof s.lastModified === 'number' &&
    typeof s.mimeType === 'string' &&
    typeof s.uploadUrl === 'string' &&
    typeof s.uploadedBytes === 'number' &&
    typeof s.updatedAt === 'number'
  );
}

function writeSessions(sessions: DriveResumableSession[], notify = true): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (sessions.length === 0) {
      window.localStorage.removeItem(DRIVE_RESUMABLE_SESSIONS_KEY);
    } else {
      window.localStorage.setItem(DRIVE_RESUMABLE_SESSIONS_KEY, JSON.stringify(sessions));
    }
  } catch {
    // Ignore Safari private mode or storage quota failures cleanly.
  }
  if (notify) {
    notifySessionListeners();
  }
}

/** Builds a deterministic fingerprint identifying a local File across browser restarts. */
export function buildUploadSessionFingerprint(
  file: Pick<File, 'name' | 'size' | 'lastModified' | 'type'>
): string {
  return `${file.name}::${file.size}::${file.lastModified}::${file.type || DEFAULT_MIME_TYPE}`;
}

/** Lists valid, non-expired resumable upload sessions ordered by most recently updated first. */
export function listResumableSessions(now = Date.now()): DriveResumableSession[] {
  const raw = readRawSessions();
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const active = parsed
      .filter(
        (item): item is DriveResumableSession =>
          isValidSession(item) && now - item.updatedAt <= DRIVE_RESUMABLE_SESSION_TTL_MS
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
    if (active.length !== parsed.length) writeSessions(active, false);
    return active;
  } catch {
    return [];
  }
}

/** Looks up a saved resumable upload session matching the given file fingerprint. */
export function getResumableSession(
  fingerprint: string,
  now = Date.now()
): DriveResumableSession | null {
  return listResumableSessions(now).find((item) => item.fingerprint === fingerprint) ?? null;
}

/** Saves or updates a resumable upload session, enforcing expiration pruning and max capacity. */
export function saveResumableSession(session: DriveResumableSession): void {
  const existing = listResumableSessions(session.updatedAt).filter(
    (item) => item.fingerprint !== session.fingerprint
  );
  const next = [session, ...existing]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_SAVED_UPLOAD_SESSIONS);
  writeSessions(next);
}

/** Convenience helper to persist current chunk byte offset for a tracked File upload. */
export function saveFileResumableProgress(
  fingerprint: string | null,
  file: Pick<File, 'name' | 'size' | 'lastModified'>,
  mimeType: string,
  uploadUrl: string,
  uploadedBytes: number
): void {
  if (!fingerprint) return;
  saveResumableSession({
    fingerprint,
    fileName: file.name,
    fileSize: file.size,
    lastModified: file.lastModified,
    mimeType,
    uploadUrl,
    uploadedBytes,
    updatedAt: Date.now(),
  });
}

/** Removes a saved resumable upload session by file fingerprint. */
export function removeResumableSession(fingerprint: string): void {
  const existing = listResumableSessions();
  const next = existing.filter((item) => item.fingerprint !== fingerprint);
  if (next.length !== existing.length) {
    writeSessions(next);
  }
}

/** Clears all saved resumable upload sessions from local storage. */
export function clearResumableSessions(): void {
  writeSessions([]);
}

/** Subscribes to resumable session storage changes (same-tab mutations and cross-tab events). */
export function subscribeResumableSessions(listener: () => void): () => void {
  sessionListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => sessionListeners.delete(listener);
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === DRIVE_RESUMABLE_SESSIONS_KEY || event.key === null) {
      cachedRaw = undefined;
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    sessionListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

/** Returns a cached snapshot of saved resumable sessions for useSyncExternalStore. */
export function getResumableSessionsSnapshot(): DriveResumableSession[] {
  const raw = readRawSessions();
  if (raw === cachedRaw) {
    return cachedSnapshot;
  }
  cachedRaw = raw;
  cachedSnapshot = listResumableSessions();
  return cachedSnapshot;
}

/** Returns an empty immutable snapshot for SSR hydration. */
export function getEmptyResumableSessionsSnapshot(): DriveResumableSession[] {
  return EMPTY_SESSIONS;
}

/**
 * Probes Google Drive for the confirmed byte offset of an interrupted resumable upload URI.
 * Returns `{ done: false, nextOffset }` on 308, `{ done: true, fileId }` on 200/201, or null if expired.
 */
export async function queryResumableUploadOffset(
  uploadUrl: string,
  totalSize: number,
  signal?: AbortSignal
): Promise<DriveChunkResult | null> {
  throwIfUploadAborted(signal);

  let res: Response;
  try {
    res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Range': `bytes */${totalSize}` },
      signal,
    });
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw new DriveUploadAbortedError(DRIVE_ERRORS.uploadAborted);
    }
    throw new DriveHttpError(DRIVE_ERRORS.networkUpload, 0);
  }

  if (res.status >= 200 && res.status < 300) {
    const data = (await res.json()) as { id?: string };
    return data?.id ? { done: true, fileId: data.id } : null;
  }

  if (res.status === 308) {
    const rangeHeader = res.headers?.get('Range') ?? '';
    const match = rangeHeader.match(/bytes=0-(\d+)/);
    const nextOffset = match ? Math.min(Number(match[1]) + 1, totalSize) : 0;
    return { done: false, nextOffset };
  }

  if (res.status >= 500) {
    throw new DriveHttpError(`${DRIVE_ERRORS.uploadFailed} (${res.status})`, res.status);
  }

  return null;
}
