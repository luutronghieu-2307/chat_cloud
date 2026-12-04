import {
  buildUploadSessionFingerprint,
  DriveHttpError,
  type DriveProgressCallback,
  type DriveUploadResult,
  removeResumableSession,
  uploadFileToDrive,
} from '@/features/drive-storage';
import { formatFileSize } from '@/utils/ut_file';
import { CHAT_ERRORS } from './chat.config';
import type {
  ChatMessage,
  NewMessagePayload,
  QueuedUploadTask,
  UploadProgressItem,
} from './chat.model';

/**
 * Filters selected files against remaining Google Drive quota and formats a warning when exceeded.
 */
export function partitionFilesByQuota(
  files: File[],
  remainingQuotaBytes: number | null
): { acceptedFiles: File[]; quotaErrorMessage: string | null } {
  if (remainingQuotaBytes === null) {
    return { acceptedFiles: files, quotaErrorMessage: null };
  }

  const acceptedFiles: File[] = [];
  let rejectedFile: File | null = null;
  let availableBytes = remainingQuotaBytes;

  for (const file of files) {
    if (file.size > availableBytes) {
      rejectedFile = rejectedFile ?? file;
      continue;
    }
    acceptedFiles.push(file);
    availableBytes -= file.size;
  }

  const quotaErrorMessage = rejectedFile
    ? `${CHAT_ERRORS.quotaExceeded} cho "${rejectedFile.name}" (${formatFileSize(rejectedFile.size)} > còn ${formatFileSize(remainingQuotaBytes)}).`
    : null;

  return { acceptedFiles, quotaErrorMessage };
}

/**
 * Builds the Supabase message payload for an uploaded Drive file.
 */
export function buildUploadedMessagePayload(
  userId: string,
  note: string | null,
  messageType: ChatMessage['message_type'],
  uploaded: { id: string; name: string; mimeType: string; size: number }
): NewMessagePayload {
  return {
    user_id: userId,
    content: note,
    message_type: messageType,
    drive_file_id: uploaded.id,
    file_name: uploaded.name,
    file_mime_type: uploaded.mimeType,
    file_size: uploaded.size,
  };
}

/**
 * Executes a Drive upload with single 401 token refresh retry and 404 folder cache invalidation.
 */
export async function uploadWithTokenRetry(params: {
  file: File;
  getValidGoogleToken: (forceRefresh?: boolean) => Promise<string>;
  resolveFolderId: (token: string, forceVerify: boolean) => Promise<string>;
  onProgress: DriveProgressCallback;
  onFolderNotFound: () => void;
  signal: AbortSignal;
}): Promise<DriveUploadResult> {
  const attempt = async (forceRefresh: boolean) => {
    const token = await params.getValidGoogleToken(forceRefresh);
    const folderId = await params.resolveFolderId(token, forceRefresh);
    return uploadFileToDrive(params.file, token, folderId, params.onProgress, {
      signal: params.signal,
    });
  };

  try {
    return await attempt(false);
  } catch (err) {
    if (err instanceof DriveHttpError && err.status === 404) {
      params.onFolderNotFound();
    }
    if (err instanceof DriveHttpError && err.status === 401) {
      return attempt(true);
    }
    throw err;
  }
}

/**
 * Builds UI progress cards and queued task promises for a batch of accepted files.
 */
export function buildUploadBatch(
  files: File[],
  trimmedCaption: string | null,
  nextId: () => number,
  queue: QueuedUploadTask[]
): { newItems: UploadProgressItem[]; batchPromises: Promise<void>[] } {
  const newItems: UploadProgressItem[] = [];
  const batchPromises: Promise<void>[] = [];

  files.forEach((file, index) => {
    const tempId = `${Date.now()}-${nextId()}-${file.name}`;
    const fingerprint = buildUploadSessionFingerprint(file);
    const note = index === 0 ? trimmedCaption : null;

    newItems.push({
      tempId,
      fingerprint,
      fileName: file.name,
      fileSize: file.size,
      percent: 0,
      status: 'uploading',
    });

    batchPromises.push(
      new Promise<void>((resolve) => {
        queue.push({ tempId, fingerprint, file, note, resolve });
      })
    );
  });

  return { newItems, batchPromises };
}

/**
 * Cancels an active or queued upload task and deletes its saved resumable session so it won't prompt again.
 */
export function cancelUploadTask(
  tempId: string,
  queue: QueuedUploadTask[],
  controllers: Map<string, AbortController>,
  activeFingerprints: Map<string, string>,
  fallbackFingerprint?: string
): void {
  const queuedIdx = queue.findIndex((item) => item.tempId === tempId);
  let fingerprint = fallbackFingerprint;
  if (queuedIdx >= 0) {
    const [removed] = queue.splice(queuedIdx, 1);
    fingerprint = fingerprint ?? removed?.fingerprint;
    removed?.resolve();
  }
  const controller = controllers.get(tempId);
  if (controller) {
    controllers.delete(tempId);
    fingerprint = fingerprint ?? activeFingerprints.get(tempId);
    controller.abort();
  }
  if (fingerprint) {
    removeResumableSession(fingerprint);
  }
}
