'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { fetchDriveFileBlobUrl, fetchDriveStorageQuota } from './drive.api';
import { getCachedMediaUrl } from './drive.cache';
import { DRIVE_ERRORS } from './drive.config';
import {
  DriveHttpError,
  type DriveMediaState,
  type DriveResumableSession,
  type DriveStorageQuota,
  type UseDriveMediaResult,
  type UseDriveQuotaResult,
} from './drive.model';
import {
  getEmptyResumableSessionsSnapshot,
  getResumableSessionsSnapshot,
  subscribeResumableSessions,
} from './drive.session';

/**
 * Loads a private Google Drive media file as a Blob URL with optimistic local cache lookup,
 * automatic 401 retry, and deterministic URL revocation on unmount or file change.
 */
export function useDriveMedia(
  fileId: string | null,
  getValidToken: (forceRefresh?: boolean) => Promise<string>,
  enabled = true
): UseDriveMediaResult {
  const cachedUrl = fileId ? getCachedMediaUrl(fileId) : null;
  const shouldFetch = Boolean(fileId && enabled && !cachedUrl);
  const [mediaState, setMediaState] = useState<DriveMediaState | null>(null);

  useEffect(() => {
    if (!shouldFetch || !fileId) {
      return;
    }

    let cancelled = false;
    let activeObjectUrl: string | null = null;

    const loadMedia = async () => {
      try {
        const token = await getValidToken(false);
        try {
          activeObjectUrl = await fetchDriveFileBlobUrl(fileId, token);
        } catch (err) {
          if (err instanceof DriveHttpError && err.status === 401) {
            const refreshedToken = await getValidToken(true);
            activeObjectUrl = await fetchDriveFileBlobUrl(fileId, refreshedToken);
          } else {
            throw err;
          }
        }

        if (!cancelled) {
          setMediaState({ fileId, blobUrl: activeObjectUrl, error: null });
        } else if (activeObjectUrl) {
          URL.revokeObjectURL(activeObjectUrl);
        }
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : DRIVE_ERRORS.fetchMedia;
          setMediaState({ fileId, blobUrl: null, error: message });
        }
      }
    };

    void loadMedia();

    return () => {
      cancelled = true;
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [fileId, getValidToken, shouldFetch]);

  if (!fileId || !enabled) {
    return { blobUrl: null, loading: false, error: null };
  }

  if (cachedUrl) {
    return { blobUrl: cachedUrl, loading: false, error: null };
  }

  const isCurrent = mediaState?.fileId === fileId;
  return {
    blobUrl: isCurrent ? mediaState.blobUrl : null,
    loading: !isCurrent,
    error: isCurrent ? mediaState.error : null,
  };
}

async function resolveQuotaWithRetry(
  userId: string,
  getValidToken: (forceRefresh?: boolean) => Promise<string>
): Promise<{ userId: string; quota: DriveStorageQuota | null; error: string | null }> {
  try {
    const token = await getValidToken(false);
    let quota: DriveStorageQuota;
    try {
      quota = await fetchDriveStorageQuota(token);
    } catch (err) {
      if (err instanceof DriveHttpError && err.status === 401) {
        const refreshedToken = await getValidToken(true);
        quota = await fetchDriveStorageQuota(refreshedToken);
      } else {
        throw err;
      }
    }
    return { userId, quota, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : DRIVE_ERRORS.fetchQuota;
    return { userId, quota: null, error: message };
  }
}

/**
 * Fetches and refreshes the authenticated user's Google Drive storage quota
 * with automatic 401 token refresh retry.
 */
export function useDriveQuota(
  userId: string | null,
  getValidToken: (forceRefresh?: boolean) => Promise<string>
): UseDriveQuotaResult {
  const [quotaState, setQuotaState] = useState<{
    userId: string;
    quota: DriveStorageQuota | null;
    error: string | null;
  } | null>(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const applyQuotaResult = useCallback(
    (
      requestId: number,
      targetUserId: string,
      next: { userId: string; quota: DriveStorageQuota | null; error: string | null }
    ) => {
      if (!mountedRef.current || requestIdRef.current !== requestId) {
        return;
      }
      setQuotaState((prev) => ({
        userId: targetUserId,
        quota:
          next.error && prev?.userId === targetUserId ? prev.quota : next.quota,
        error: next.error,
      }));
    },
    []
  );

  const refreshQuota = useCallback(async () => {
    if (!userId) {
      return;
    }
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const next = await resolveQuotaWithRetry(userId, getValidToken);
    applyQuotaResult(requestId, userId, next);
  }, [applyQuotaResult, getValidToken, userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }
    let cancelled = false;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    const loadInitial = async () => {
      const next = await resolveQuotaWithRetry(userId, getValidToken);
      if (!cancelled) {
        applyQuotaResult(requestId, userId, next);
      }
    };

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [applyQuotaResult, getValidToken, userId]);

  if (!userId) {
    return {
      quota: null,
      loading: false,
      error: null,
      refreshQuota,
    };
  }

  const isCurrent = quotaState?.userId === userId;
  return {
    quota: isCurrent ? quotaState.quota : null,
    loading: !isCurrent,
    error: isCurrent ? quotaState.error : null,
    refreshQuota,
  };
}

/**
 * Subscribes to interrupted resumable upload sessions persisted in local storage.
 */
export function useResumableSessions(): DriveResumableSession[] {
  return useSyncExternalStore(
    subscribeResumableSessions,
    getResumableSessionsSnapshot,
    getEmptyResumableSessionsSnapshot
  );
}
