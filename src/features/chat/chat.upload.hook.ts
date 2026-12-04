'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cacheLocalMediaFile,
  DriveUploadAbortedError,
  findOrCreateAppFolder,
} from '@/features/drive-storage';
import { classifyMessageType } from '@/utils/ut_file';
import { insertMessage } from './chat.api';
import { CHAT_ERRORS, MAX_CONCURRENT_UPLOADS } from './chat.config';
import type {
  QueuedUploadTask,
  UploadProgressItem,
  UseChatUploadQueueParams,
  UseChatUploadQueueResult,
} from './chat.model';
import {
  buildUploadBatch,
  buildUploadedMessagePayload,
  cancelUploadTask,
  partitionFilesByQuota,
  uploadWithTokenRetry,
} from './chat.upload.utils';

/**
 * Manages a bounded parallel background upload queue to Google Drive,
 * deduplicating Drive folder lookups across concurrent tasks and caching local media previews.
 */
export function useChatUploadQueue({
  userId,
  getValidGoogleToken,
  driveFolderId,
  remainingQuotaBytes,
  onFolderResolved,
  onMessageSaved,
  onUploadComplete,
  onError,
  onClearError,
}: UseChatUploadQueueParams): UseChatUploadQueueResult {
  const [uploads, setUploads] = useState<UploadProgressItem[]>([]);

  const queueRef = useRef<QueuedUploadTask[]>([]);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const fingerprintsRef = useRef<Map<string, string>>(new Map());
  const activeCountRef = useRef(0);
  const tempIdCounterRef = useRef(0);
  const driveFolderIdRef = useRef<string | null>(driveFolderId);
  const remainingQuotaRef = useRef<number | null>(remainingQuotaBytes ?? null);
  const verifiedFolderIdRef = useRef<string | null>(null);
  const inflightFolderRef = useRef<Promise<string> | null>(null);

  useEffect(() => {
    driveFolderIdRef.current = driveFolderId;
  }, [driveFolderId]);

  useEffect(() => {
    remainingQuotaRef.current = remainingQuotaBytes ?? null;
  }, [remainingQuotaBytes]);

  useEffect(() => {
    verifiedFolderIdRef.current = null;
    inflightFolderRef.current = null;
  }, [userId]);

  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
    };
  }, []);

  const updateUpload = useCallback((tempId: string, patch: Partial<UploadProgressItem>) => {
    setUploads((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
    );
  }, []);

  const resolveFolderId = useCallback(
    async (token: string, forceVerify: boolean): Promise<string> => {
      if (!forceVerify && verifiedFolderIdRef.current) {
        return verifiedFolderIdRef.current;
      }
      if (inflightFolderRef.current) {
        return inflightFolderRef.current;
      }

      const promise = findOrCreateAppFolder(token, driveFolderIdRef.current)
        .then(async (resolved) => {
          verifiedFolderIdRef.current = resolved;
          if (resolved !== driveFolderIdRef.current) {
            driveFolderIdRef.current = resolved;
            await onFolderResolved(resolved);
          }
          return resolved;
        })
        .finally(() => {
          inflightFolderRef.current = null;
        });

      inflightFolderRef.current = promise;
      return promise;
    },
    [onFolderResolved]
  );

  const pumpQueueRef = useRef<() => void>(() => undefined);

  const removeUpload = useCallback((tempId: string) => {
    fingerprintsRef.current.delete(tempId);
    setUploads((prev) => prev.filter((item) => item.tempId !== tempId));
  }, []);

  const processTask = useCallback(
    async (task: QueuedUploadTask) => {
      if (!userId) {
        task.resolve();
        return;
      }

      const controller = new AbortController();
      controllersRef.current.set(task.tempId, controller);

      try {
        const uploaded = await uploadWithTokenRetry({
          file: task.file,
          getValidGoogleToken,
          resolveFolderId,
          onProgress: (percent) => updateUpload(task.tempId, { percent }),
          onFolderNotFound: () => {
            verifiedFolderIdRef.current = null;
          },
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          removeUpload(task.tempId);
          return;
        }

        const messageType = classifyMessageType(uploaded.mimeType, uploaded.name);
        if (messageType === 'image' || messageType === 'video') {
          cacheLocalMediaFile(uploaded.id, task.file);
        }

        const saved = await insertMessage(
          buildUploadedMessagePayload(userId, task.note, messageType, uploaded)
        );

        onMessageSaved(saved);
        onUploadComplete?.();
        removeUpload(task.tempId);
      } catch (err) {
        if (err instanceof DriveUploadAbortedError || controller.signal.aborted) {
          removeUpload(task.tempId);
          return;
        }
        const message = err instanceof Error ? err.message : CHAT_ERRORS.uploadFile;
        updateUpload(task.tempId, { status: 'error', error: message });
        onError(message);
      } finally {
        controllersRef.current.delete(task.tempId);
        activeCountRef.current -= 1;
        task.resolve();
        pumpQueueRef.current();
      }
    },
    [
      getValidGoogleToken,
      onError,
      onMessageSaved,
      onUploadComplete,
      removeUpload,
      resolveFolderId,
      updateUpload,
      userId,
    ]
  );

  const pumpQueue = useCallback(() => {
    while (activeCountRef.current < MAX_CONCURRENT_UPLOADS && queueRef.current.length > 0) {
      const nextTask = queueRef.current.shift();
      if (!nextTask) {
        break;
      }
      activeCountRef.current += 1;
      void processTask(nextTask);
    }
  }, [processTask]);

  useEffect(() => {
    pumpQueueRef.current = pumpQueue;
  }, [pumpQueue]);

  const cancelUpload = useCallback(
    (tempId: string) => {
      cancelUploadTask(tempId, queueRef.current, controllersRef.current, fingerprintsRef.current);
      removeUpload(tempId);
    },
    [removeUpload]
  );

  const sendFiles = useCallback(
    async (files: File[], caption?: string) => {
      if (!userId || files.length === 0) {
        return;
      }
      onClearError();

      const { acceptedFiles, quotaErrorMessage } = partitionFilesByQuota(
        files,
        remainingQuotaRef.current
      );
      if (quotaErrorMessage) {
        onError(quotaErrorMessage);
      }
      if (acceptedFiles.length === 0) {
        return;
      }

      const { newItems, batchPromises } = buildUploadBatch(
        acceptedFiles,
        caption?.trim() || null,
        () => {
          tempIdCounterRef.current += 1;
          return tempIdCounterRef.current;
        },
        queueRef.current
      );

      newItems.forEach((item) => {
        if (item.fingerprint) {
          fingerprintsRef.current.set(item.tempId, item.fingerprint);
        }
      });

      setUploads((prev) => [...prev, ...newItems]);
      pumpQueue();
      await Promise.all(batchPromises);
    },
    [onClearError, onError, pumpQueue, userId]
  );

  return { uploads, sendFiles, cancelUpload };
}

