import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cacheLocalMediaFile,
  clearLocalMediaCache,
  getCachedMediaUrl,
  hasCachedMedia,
  revokeCachedMediaUrl,
} from '@/features/drive-storage/drive.cache';
import { MAX_LOCAL_MEDIA_CACHE_SIZE } from '@/features/drive-storage/drive.config';

describe('drive.cache', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearLocalMediaCache();
  });

  afterEach(() => {
    clearLocalMediaCache();
  });

  it('caches local ObjectURLs, overwrites duplicates safely, and checks presence', () => {
    let counter = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:local-${++counter}`);
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const blob1 = new Blob(['img-1'], { type: 'image/png' });
    const url1 = cacheLocalMediaFile('drv-1', blob1);
    expect(url1).toBe('blob:local-1');
    expect(getCachedMediaUrl('drv-1')).toBe('blob:local-1');
    expect(hasCachedMedia('drv-1')).toBe(true);
    expect(hasCachedMedia(null)).toBe(false);
    expect(hasCachedMedia(undefined)).toBe(false);
    expect(getCachedMediaUrl('missing')).toBeNull();

    const blob2 = new Blob(['img-2'], { type: 'image/png' });
    const url2 = cacheLocalMediaFile('drv-1', blob2);
    expect(url2).toBe('blob:local-2');
    expect(revokeSpy).toHaveBeenCalledWith('blob:local-1');
    expect(getCachedMediaUrl('drv-1')).toBe('blob:local-2');
  });

  it('evicts the oldest entry and revokes its URL when capacity is exceeded', () => {
    let counter = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:item-${++counter}`);
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    for (let i = 1; i <= MAX_LOCAL_MEDIA_CACHE_SIZE; i += 1) {
      cacheLocalMediaFile(`drv-${i}`, new Blob([`data-${i}`]));
    }
    expect(revokeSpy).not.toHaveBeenCalled();

    cacheLocalMediaFile('drv-overflow', new Blob(['overflow']));
    expect(revokeSpy).toHaveBeenCalledWith('blob:item-1');
    expect(hasCachedMedia('drv-1')).toBe(false);
    expect(hasCachedMedia('drv-overflow')).toBe(true);
  });

  it('revokes a single entry or clears all cached URLs', () => {
    let counter = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:clear-${++counter}`);
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    cacheLocalMediaFile('drv-a', new Blob(['a']));
    cacheLocalMediaFile('drv-b', new Blob(['b']));

    revokeCachedMediaUrl('non-existent');
    expect(revokeSpy).not.toHaveBeenCalled();

    revokeCachedMediaUrl('drv-a');
    expect(revokeSpy).toHaveBeenCalledWith('blob:clear-1');
    expect(hasCachedMedia('drv-a')).toBe(false);
    expect(hasCachedMedia('drv-b')).toBe(true);

    clearLocalMediaCache();
    expect(revokeSpy).toHaveBeenCalledWith('blob:clear-2');
    expect(hasCachedMedia('drv-b')).toBe(false);
  });
});

