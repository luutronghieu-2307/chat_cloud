'use client';

import { Download, X } from 'lucide-react';
import { useEffect } from 'react';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { downloadDriveFile, useDriveMedia } from '@/features/drive-storage';
import type { MediaLightboxProps } from './chat.model';

/**
 * Full-screen image preview modal for private Google Drive photos.
 */
export function MediaLightbox({
  fileId,
  fileName,
  getValidGoogleToken,
  onClose,
}: MediaLightboxProps) {
  const { blobUrl, loading, error } = useDriveMedia(
    fileId,
    getValidGoogleToken,
    Boolean(fileId)
  );

  useEffect(() => {
    if (!fileId) {
      return;
    }
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [fileId, onClose]);

  if (!fileId) {
    return null;
  }

  const handleDownload = async () => {
    const token = await getValidGoogleToken(false);
    await downloadDriveFile(fileId, fileName || 'image', token);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Xem trước ${fileName}`}
      className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between text-white">
        <span className="truncate text-sm font-medium">{fileName}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownload()}
            aria-label="Tải ảnh xuống"
            className="rounded-xl bg-white/10 p-2 transition hover:bg-white/20"
          >
            <Download className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem trước"
            className="rounded-xl bg-white/10 p-2 transition hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center overflow-hidden py-4">
        {loading ? (
          <LoadingSpinner size="lg" />
        ) : blobUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={blobUrl}
            alt={fileName}
            className="max-h-full max-w-full rounded-lg object-contain"
          />
        ) : (
          <p className="text-sm text-red-300">{error || 'Không thể tải ảnh'}</p>
        )}
      </div>
    </div>
  );
}

