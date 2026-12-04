'use client';

import {
  Check,
  Copy,
  Download,
  FileArchive,
  Maximize2,
  Trash2,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { downloadDriveFile, useDriveMedia } from '@/features/drive-storage';
import { formatMessageTime } from '@/utils/ut_date';
import { extractLinks, formatFileSize } from '@/utils/ut_file';
import { CHAT_LABELS } from './chat.config';
import type { MessageBubbleProps } from './chat.model';

function renderTextWithLinks(text: string): ReactNode[] {
  const links = extractLinks(text);
  if (links.length === 0) {
    return [text];
  }

  const parts: ReactNode[] = [];
  let cursor = 0;

  links.forEach((url, index) => {
    const idx = text.indexOf(url, cursor);
    if (idx === -1) {
      return;
    }
    if (idx > cursor) {
      parts.push(text.slice(cursor, idx));
    }
    parts.push(
      <a
        key={`${url}-${index}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline decoration-blue-200 underline-offset-2 hover:text-blue-100"
      >
        {url}
      </a>
    );
    cursor = idx + url.length;
  });

  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return parts;
}

/**
 * Renders an individual chat message bubble supporting text/links, Drive images, videos, and files.
 */
export function MessageBubble({
  message,
  getValidGoogleToken,
  onPreviewImage,
  onDelete,
}: MessageBubbleProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const isInlineMedia =
    (message.message_type === 'image' || message.message_type === 'video') &&
    Boolean(message.drive_file_id);

  const { blobUrl, loading: mediaLoading, error: mediaError } = useDriveMedia(
    message.drive_file_id,
    getValidGoogleToken,
    isInlineMedia
  );

  const handleCopy = async () => {
    if (!message.content || !navigator.clipboard) {
      return;
    }
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = async () => {
    if (!message.drive_file_id) {
      return;
    }
    setDownloading(true);
    try {
      const token = await getValidGoogleToken(false);
      await downloadDriveFile(
        message.drive_file_id,
        message.file_name || 'download',
        token
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    await onDelete(message);
    setDeleting(false);
  };

  return (
    <div className="group flex flex-col items-end gap-1">
      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-blue-600 px-3.5 py-2.5 text-sm text-white shadow-sm sm:max-w-[70%]">
        {message.message_type === 'image' ? (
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
        ) : null}

        {message.message_type === 'video' ? (
          <div className="mb-1.5 overflow-hidden rounded-xl bg-black/30">
            {mediaLoading ? (
              <div className="flex h-40 w-60 items-center justify-center">
                <LoadingSpinner size="sm" />
              </div>
            ) : blobUrl ? (
              <video
                src={blobUrl}
                controls
                playsInline
                className="max-h-72 w-full rounded-xl"
              />
            ) : (
              <p className="p-3 text-xs text-blue-100">{mediaError || 'Không tải được video'}</p>
            )}
          </div>
        ) : null}

        {message.message_type === 'file' ? (
          <div className="mb-1.5 flex items-center gap-3 rounded-xl bg-blue-700/60 p-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <FileArchive className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {message.file_name || 'Tệp đính kèm'}
              </p>
              <p className="text-[11px] text-blue-100">
                {formatFileSize(message.file_size)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              aria-label={`Tải ${message.file_name || 'file'}`}
              className="rounded-lg bg-white/20 p-2 text-white transition hover:bg-white/30 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {message.content ? (
          <p className="whitespace-pre-wrap break-words leading-relaxed">
            {renderTextWithLinks(message.content)}
          </p>
        ) : null}

        <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-blue-100/85">
          <span>{formatMessageTime(message.created_at)}</span>
        </div>
      </div>

      <div className="flex items-center gap-1 text-xs text-slate-400">
        {message.content ? (
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Sao chép nội dung"
            className="rounded-md p-1 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        ) : null}

        {message.drive_file_id && message.message_type !== 'file' ? (
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            aria-label="Tải về"
            className="rounded-md p-1 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={handleDeleteClick}
          disabled={deleting}
          aria-label={confirmDelete ? 'Xác nhận xóa tin nhắn' : 'Xóa tin nhắn'}
          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 transition ${
            confirmDelete
              ? 'bg-red-600 text-white hover:bg-red-700'
              : 'hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40'
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {confirmDelete ? <span>{CHAT_LABELS.confirmDelete}</span> : null}
        </button>
      </div>
    </div>
  );
}

