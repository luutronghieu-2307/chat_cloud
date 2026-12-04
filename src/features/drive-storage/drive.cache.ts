import { MAX_LOCAL_MEDIA_CACHE_SIZE } from './drive.config';

const localMediaCache = new Map<string, string>();

/**
 * Stores a local ObjectURL preview for a newly uploaded Google Drive media file,
 * evicting the oldest cached entry when the cache reaches capacity.
 */
export function cacheLocalMediaFile(fileId: string, file: Blob): string {
  const existingUrl = localMediaCache.get(fileId);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
    localMediaCache.delete(fileId);
  }

  if (localMediaCache.size >= MAX_LOCAL_MEDIA_CACHE_SIZE) {
    const oldestKey = localMediaCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestUrl = localMediaCache.get(oldestKey);
      localMediaCache.delete(oldestKey);
      if (oldestUrl) {
        URL.revokeObjectURL(oldestUrl);
      }
    }
  }

  const objectUrl = URL.createObjectURL(file);
  localMediaCache.set(fileId, objectUrl);
  return objectUrl;
}

/**
 * Returns the cached local ObjectURL for a Drive file ID, or null if not cached.
 */
export function getCachedMediaUrl(fileId: string): string | null {
  return localMediaCache.get(fileId) ?? null;
}

/**
 * Reports whether a Drive file ID currently has an optimistic local ObjectURL preview.
 */
export function hasCachedMedia(fileId: string | null | undefined): boolean {
  return Boolean(fileId && localMediaCache.has(fileId));
}

/**
 * Removes and revokes the cached local ObjectURL for a deleted or evicted Drive file.
 */
export function revokeCachedMediaUrl(fileId: string): void {
  const cachedUrl = localMediaCache.get(fileId);
  if (!cachedUrl) {
    return;
  }
  localMediaCache.delete(fileId);
  URL.revokeObjectURL(cachedUrl);
}

/**
 * Revokes all cached local ObjectURL previews and clears the cache (e.g. on logout).
 */
export function clearLocalMediaCache(): void {
  localMediaCache.forEach((url) => {
    URL.revokeObjectURL(url);
  });
  localMediaCache.clear();
}

