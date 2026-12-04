import {
  DEFAULT_MIME_TYPE,
  DRIVE_ERRORS,
  DRIVE_UPLOAD_CHUNK_SIZE,
  DRIVE_UPLOAD_ENDPOINT,
  MAX_CHUNK_RETRIES,
  RETRY_BASE_DELAY_MS,
} from './drive.config';
import {
  DriveHttpError,
  DriveUploadAbortedError,
  type DriveChunkResult,
  type DriveProgressCallback,
  type DriveUploadOptions,
  type DriveUploadResult,
} from './drive.model';
import { runChunkWithRetry, throwIfUploadAborted } from './drive.retry';
import {
  buildUploadSessionFingerprint,
  getResumableSession,
  queryResumableUploadOffset,
  removeResumableSession,
  saveFileResumableProgress,
} from './drive.session';

async function createResumableSession(
  file: File,
  mimeType: string,
  accessToken: string,
  folderId?: string | null,
  signal?: AbortSignal
): Promise<string> {
  const metadata: Record<string, unknown> = {
    name: file.name,
    mimeType,
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  let initRes: Response;
  try {
    initRes = await fetch(DRIVE_UPLOAD_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        'X-Upload-Content-Length': String(file.size),
      },
      body: JSON.stringify(metadata),
      signal,
    });
  } catch (err) {
    if (signal?.aborted || (err instanceof Error && err.name === 'AbortError')) {
      throw new DriveUploadAbortedError(DRIVE_ERRORS.uploadAborted);
    }
    throw err;
  }

  if (!initRes.ok) {
    throw new DriveHttpError(`${DRIVE_ERRORS.initUpload} (${initRes.status})`, initRes.status);
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new DriveHttpError(DRIVE_ERRORS.missingUploadLocation, 500);
  }
  return uploadUrl;
}

function sendChunkXhr(
  uploadUrl: string,
  chunk: Blob,
  mimeType: string,
  offset: number,
  totalSize: number,
  contentRange: string | null,
  onProgress?: DriveProgressCallback,
  signal?: AbortSignal
): Promise<DriveChunkResult> {
  throwIfUploadAborted(signal);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);
    if (contentRange) {
      xhr.setRequestHeader('Content-Range', contentRange);
    }

    const handleAbort = () => xhr.abort();
    const cleanup = () => signal?.removeEventListener('abort', handleAbort);
    signal?.addEventListener('abort', handleAbort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress && totalSize > 0) {
        const loadedInChunk =
          event.total > 0 ? (event.loaded / event.total) * chunk.size : event.loaded;
        onProgress(Math.min(100, Math.round(((offset + loadedInChunk) / totalSize) * 100)));
      }
    };

    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        const data = JSON.parse(xhr.responseText) as { id: string };
        resolve({ done: true, fileId: data.id });
        return;
      }
      if (xhr.status === 308) {
        const rangeHeader = xhr.getResponseHeader?.('Range') ?? '';
        const match = rangeHeader.match(/bytes=0-(\d+)/);
        const nextOffset = match ? Number(match[1]) + 1 : offset + chunk.size;
        resolve({ done: false, nextOffset });
        return;
      }
      reject(new DriveHttpError(`${DRIVE_ERRORS.uploadFailed} (${xhr.status})`, xhr.status));
    };

    xhr.onerror = () => {
      cleanup();
      reject(new DriveHttpError(DRIVE_ERRORS.networkUpload, 0));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new DriveUploadAbortedError(DRIVE_ERRORS.uploadAborted));
    };

    xhr.send(chunk);
  });
}

/**
 * Uploads a file directly from the browser to Google Drive using chunked Resumable Upload
 * with automatic exponential-backoff retry on transient failures and AbortSignal cancellation.
 */
export async function uploadFileToDrive(
  file: File,
  accessToken: string,
  folderId?: string | null,
  onProgress?: DriveProgressCallback,
  options?: DriveUploadOptions
): Promise<DriveUploadResult> {
  const signal = options?.signal;
  const chunkSize = options?.chunkSize ?? DRIVE_UPLOAD_CHUNK_SIZE;
  const maxRetries = options?.maxRetries ?? MAX_CHUNK_RETRIES;
  const retryBaseDelayMs = options?.retryBaseDelayMs ?? RETRY_BASE_DELAY_MS;
  const mimeType = file.type || DEFAULT_MIME_TYPE;

  throwIfUploadAborted(signal);

  if (file.size === 0) {
    const emptyUrl = await createResumableSession(file, mimeType, accessToken, folderId, signal);
    const emptyResult = await runChunkWithRetry(
      () => sendChunkXhr(emptyUrl, file, mimeType, 0, 0, null, onProgress, signal),
      maxRetries,
      retryBaseDelayMs,
      signal
    );
    if (!emptyResult.done) {
      throw new DriveHttpError(DRIVE_ERRORS.uploadFailed, 500);
    }
    onProgress?.(100);
    return { id: emptyResult.fileId, name: file.name, mimeType, size: 0 };
  }

  const fingerprint =
    options?.enableResume !== false ? buildUploadSessionFingerprint(file) : null;
  const saved = fingerprint ? getResumableSession(fingerprint) : null;
  let uploadUrl: string | null = null;
  let offset = 0;

  if (saved && fingerprint) {
    const probe = await runChunkWithRetry(
      () => queryResumableUploadOffset(saved.uploadUrl, file.size, signal),
      maxRetries,
      retryBaseDelayMs,
      signal
    );
    if (probe?.done) {
      removeResumableSession(fingerprint);
      onProgress?.(100);
      return { id: probe.fileId, name: file.name, mimeType, size: file.size };
    }
    if (probe && !probe.done) {
      uploadUrl = saved.uploadUrl;
      offset = probe.nextOffset;
      saveFileResumableProgress(fingerprint, file, mimeType, uploadUrl, offset);
      if (offset > 0) {
        onProgress?.(Math.min(99, Math.round((offset / file.size) * 100)));
      }
    } else {
      removeResumableSession(fingerprint);
    }
  }

  if (!uploadUrl) {
    uploadUrl = await createResumableSession(file, mimeType, accessToken, folderId, signal);
    saveFileResumableProgress(fingerprint, file, mimeType, uploadUrl, 0);
  }

  while (offset < file.size) {
    const end = Math.min(offset + chunkSize, file.size);
    const chunk = file.slice(offset, end);
    const contentRange = `bytes ${offset}-${end - 1}/${file.size}`;
    let result: DriveChunkResult;
    try {
      result = await runChunkWithRetry(
        () =>
          sendChunkXhr(uploadUrl, chunk, mimeType, offset, file.size, contentRange, onProgress, signal),
        maxRetries,
        retryBaseDelayMs,
        signal
      );
    } catch (err) {
      if (fingerprint && err instanceof DriveHttpError && (err.status === 404 || err.status === 410)) {
        removeResumableSession(fingerprint);
      }
      throw err;
    }

    if (result.done) {
      if (fingerprint) removeResumableSession(fingerprint);
      onProgress?.(100);
      return { id: result.fileId, name: file.name, mimeType, size: file.size };
    }
    offset = result.nextOffset;
    saveFileResumableProgress(fingerprint, file, mimeType, uploadUrl, offset);
    onProgress?.(Math.min(99, Math.round((offset / file.size) * 100)));
  }

  throw new DriveHttpError(DRIVE_ERRORS.uploadFailed, 500);
}
