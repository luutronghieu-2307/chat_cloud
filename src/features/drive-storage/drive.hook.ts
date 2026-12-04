'use client';

import { useEffect, useState } from 'react';
import { fetchDriveFileBlobUrl } from './drive.api';
import { DRIVE_ERRORS } from './drive.config';
import {
  DriveHttpError,
  type DriveMediaState,
  type UseDriveMediaResult,
} from './drive.model';

/**
 * Loads a private Google Drive media file as a Blob URL with automatic 401 retry
 * and deterministic URL revocation on unmount or file change.
 */
export function useDriveMedia(
  fileId: string | null,
  getValidToken: (forceRefresh?: boolean) => Promise<string>,
  enabled = true
): UseDriveMediaResult {
  const shouldLoad = Boolean(fileId && enabled);
  const [mediaState, setMediaState] = useState<DriveMediaState | null>(null);

  useEffect(() => {
    if (!shouldLoad || !fileId) {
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
  }, [fileId, getValidToken, shouldLoad]);

  if (!shouldLoad || !fileId) {
    return { blobUrl: null, loading: false, error: null };
  }

  const isCurrent = mediaState?.fileId === fileId;
  return {
    blobUrl: isCurrent ? mediaState.blobUrl : null,
    loading: !isCurrent,
    error: isCurrent ? mediaState.error : null,
  };
}
