'use client';

import { Download, FileArchive, Film, Maximize2, Play } from 'lucide-react';
import { useState } from 'react';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { hasCachedMedia, useDriveMedia } from '@/features/drive-storage';
import { formatFileSize } from '@/utils/ut_file';
import { CHAT_LABELS } from './chat.config';
import type { MessageMediaProps } from './chat.model';

/**
 * Renders chat message media attachments (images, lazy-loaded videos, and downloadable files),
 * automatically using optimistic local cache when available to avoid redundant Drive downloads.
 */
export function MessageMedia({
  message,
  getValidGoogleToken,
  downloading,
  onPreviewImage,
  onDownload,
}: MessageMediaProps) {
  const [videoRequested, setVideoRequested] = useState(false);

  const hasLocalPreview = hasCachedMedia(message.drive_file_id);
  const isImage = message.message_type === 'image' && Boolean(message.drive_file_id);
  const isVideo = message.message_type === 'video' && Boolean(message.drive_file_id);
  const shouldLoadMedia = isImage || (isVideo && (videoRequested || hasLocalPreview));

  const { blobUrl, loading: mediaLoading, error: mediaError } = useDriveMedia(
    message.drive_file_id,
    getValidGoogleToken,
    shouldLoadMedia
  );

  if (message.message_type === 'image') {
    return (
      <div className="mb-1.5 overflow-hidden rounded-xl bg-blue-700/40">
        {mediaLoading ? (
          <div className="flex h-40 w-56 items-center justify-center bg-slate-900/20">
            <LoadingSpinner size="sm" />
          </div>
        ) : blobUrl ? (
          <button
            type="button"
            onClick={() =>
              message.drive_file_id &&
              onPreviewImage(message.drive_file_id, message.file_name || 'image')
            }
            className="relative block overflow-hidden focus:outline-none"
            aria-label={`Xem ảnh ${message.file_name ?? ''}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={blobUrl}
              alt={message.file_name || 'Ảnh đính kèm'}
              className="max-h-72 w-full rounded-xl object-cover"
            />
            <span className="absolute right-2 bottom-2 rounded-full bg-black/50 p-1.5 text-white">
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
          </button>
        ) : (
          <p className="p-3 text-xs text-blue-100">{mediaError || 'Không tải được ảnh'}</p>
        )}
      </div>
    );
  }

  if (message.message_type === 'video') {
    return (
      <div className="mb-1.5 overflow-hidden rounded-xl bg-black/30">
        {!shouldLoadMedia ? (
          <div className="flex flex-col gap-2.5 bg-blue-700/60 p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <Film className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">
                  {message.file_name || 'Video đính kèm'}
                </p>
                <p className="text-[11px] text-blue-100">
                  {formatFileSize(message.file_size)} • {CHAT_LABELS.videoReadyHint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onDownload()}
                disabled={downloading}
                aria-label={`Tải ${message.file_name || 'video'}`}
                className="rounded-lg bg-white/20 p-2 text-white transition hover:bg-white/30 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setVideoRequested(true)}
              aria-label={`Phát video ${message.file_name || ''}`.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/30"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{CHAT_LABELS.playVideo}</span>
            </button>
          </div>
        ) : mediaLoading ? (
          <div className="flex h-40 w-60 flex-col items-center justify-center gap-2 px-4 text-center">
            <LoadingSpinner size="sm" />
            <span className="text-[11px] text-blue-100">{CHAT_LABELS.loadingVideo}</span>
          </div>
        ) : blobUrl ? (
          <video
            src={blobUrl}
            controls
            autoPlay={videoRequested}
            playsInline
            className="max-h-72 w-full rounded-xl"
          />
        ) : (
          <p className="p-3 text-xs text-blue-100">{mediaError || 'Không tải được video'}</p>
        )}
      </div>
    );
  }

  if (message.message_type === 'file') {
    return (
      <div className="mb-1.5 flex items-center gap-3 rounded-xl bg-blue-700/60 p-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
          <FileArchive className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-white">
            {message.file_name || 'Tệp đính kèm'}
          </p>
          <p className="text-[11px] text-blue-100">{formatFileSize(message.file_size)}</p>
        </div>
        <button
          type="button"
          onClick={() => void onDownload()}
          disabled={downloading}
          aria-label={`Tải ${message.file_name || 'file'}`}
          className="rounded-lg bg-white/20 p-2 text-white transition hover:bg-white/30 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return null;
}

