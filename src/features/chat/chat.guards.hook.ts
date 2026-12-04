'use client';

import { useEffect } from 'react';
import type { NavigatorWithWakeLock, WakeLockSentinelLike } from './chat.model';

/**
 * Keeps the screen awake (Screen Wake Lock API) and warns before closing the tab
 * (`beforeunload`) whenever there is at least one active upload in progress.
 */
export function useActiveUploadGuards(hasActiveUploads: boolean): void {
  useEffect(() => {
    if (!hasActiveUploads || typeof window === 'undefined') {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasActiveUploads]);

  useEffect(() => {
    if (!hasActiveUploads || typeof navigator === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const wakeLockApi = (navigator as NavigatorWithWakeLock).wakeLock;
    if (!wakeLockApi?.request) {
      return;
    }

    let disposed = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const acquireWakeLock = async () => {
      try {
        const nextLock = await wakeLockApi.request('screen');
        if (disposed) {
          await nextLock.release().catch(() => undefined);
          return;
        }
        sentinel = nextLock;
      } catch {
        // Silently degrade if Wake Lock is unsupported, low battery, or denied.
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
        void acquireWakeLock();
      }
    };

    void acquireWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => undefined);
      }
    };
  }, [hasActiveUploads]);
}

