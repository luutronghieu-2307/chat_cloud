'use client';

import { Check, Copy, Download, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { downloadDriveFile } from '@/features/drive-storage';
import { formatMessageTime } from '@/utils/ut_date';
import { extractLinks } from '@/utils/ut_file';
import { MessageMedia } from './MessageMedia';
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
        <MessageMedia
          message={message}
          getValidGoogleToken={getValidGoogleToken}
          downloading={downloading}
          onPreviewImage={onPreviewImage}
          onDownload={handleDownload}
        />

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
