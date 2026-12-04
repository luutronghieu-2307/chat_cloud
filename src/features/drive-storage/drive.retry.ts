import { DRIVE_ERRORS } from './drive.config';
import { DriveHttpError, DriveUploadAbortedError } from './drive.model';

/**
 * Throws DriveUploadAbortedError immediately if an AbortSignal has been triggered.
 */
export function throwIfUploadAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DriveUploadAbortedError(DRIVE_ERRORS.uploadAborted);
  }
}

/**
 * Returns true when an upload error is transient (offline/network/408/429/5xx).
 */
export function isRetryableUploadError(err: unknown): boolean {
  return (
    err instanceof DriveHttpError &&
    (err.status === 0 || err.status === 408 || err.status === 429 || err.status >= 500)
  );
}

/**
 * Waits for exponential backoff delay or browser `online` recovery while respecting AbortSignal.
 */
export function waitForRetryDelay(delayMs: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DriveUploadAbortedError(DRIVE_ERRORS.uploadAborted));
  }

  const isOffline =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    navigator.onLine === false;

  return new Promise((resolve, reject) => {
    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbort);
    };

    if (isOffline) {
      const handleOnline = () => {
        window.removeEventListener('online', handleOnline);
        cleanup();
        resolve();
      };
      const handleAbort = () => {
        window.removeEventListener('online', handleOnline);
        reject(new DriveUploadAbortedError(DRIVE_ERRORS.uploadAborted));
      };
      window.addEventListener('online', handleOnline, { once: true });
      signal?.addEventListener('abort', handleAbort, { once: true });
      return;
    }

    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, delayMs);

    const handleAbort = () => {
      clearTimeout(timer);
      reject(new DriveUploadAbortedError(DRIVE_ERRORS.uploadAborted));
    };
    signal?.addEventListener('abort', handleAbort, { once: true });
  });
}

/**
 * Executes a chunk operation with exponential backoff retries on transient failures.
 */
export async function runChunkWithRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number,
  baseDelayMs: number,
  signal?: AbortSignal
): Promise<T> {
  let attempt = 0;
  while (true) {
    throwIfUploadAborted(signal);
    try {
      return await operation();
    } catch (err) {
      if (!isRetryableUploadError(err) || attempt >= maxRetries) {
        throw err;
      }
      const delayMs = baseDelayMs * 2 ** attempt;
      attempt += 1;
      await waitForRetryDelay(delayMs, signal);
    }
  }
}

