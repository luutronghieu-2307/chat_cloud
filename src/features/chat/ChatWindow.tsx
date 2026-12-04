'use client';

import { UploadCloud, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { formatDateDivider, isSameCalendarDay } from '@/utils/ut_date';
import { formatFileSize } from '@/utils/ut_file';
import { MessageBubble } from './MessageBubble';
import { CHAT_LABELS } from './chat.config';
import type { ChatWindowProps } from './chat.model';

/**
 * Scrollable chat message feed with date dividers, upload progress cards, and drag-and-drop overlay.
 */
export function ChatWindow({
  messages,
  uploads,
  loading,
  hasActiveFilter,
  getValidGoogleToken,
  onPreviewImage,
  onDeleteMessage,
  onCancelUpload,
  onDropFiles,
}: ChatWindowProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, uploads.length]);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!dragging) {
      setDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const droppedFiles = Array.from(event.dataTransfer?.files ?? []);
    if (droppedFiles.length > 0) {
      onDropFiles(droppedFiles);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="relative flex-1 overflow-y-auto bg-slate-100/80 px-3 py-4 dark:bg-slate-950"
    >
      {dragging ? (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-blue-600/20 backdrop-blur-xs">
          <div className="rounded-3xl border-2 border-dashed border-blue-500 bg-white/95 px-8 py-6 text-center shadow-xl dark:bg-slate-900/95">
            <UploadCloud className="mx-auto mb-2 h-10 w-10 text-blue-600" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {CHAT_LABELS.dropHint}
            </p>
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="flex h-full items-center justify-center">
          <LoadingSpinner label="Đang tải tin nhắn..." />
        </div>
      ) : messages.length === 0 && uploads.length === 0 ? (
        <div className="flex h-full items-center justify-center px-6 text-center">
          <p className="max-w-sm rounded-2xl bg-white/80 px-5 py-4 text-sm text-slate-500 shadow-xs dark:bg-slate-900 dark:text-slate-400">
            {hasActiveFilter ? CHAT_LABELS.emptyFilter : CHAT_LABELS.emptyChat}
          </p>
        </div>
      ) : (
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          {messages.map((msg, index) => {
            const prevMsg = index > 0 ? messages[index - 1] : null;
            const showDate =
              !prevMsg || !isSameCalendarDay(prevMsg.created_at, msg.created_at);

            return (
              <div key={msg.id} className="flex flex-col gap-3">
                {showDate ? (
                  <div className="flex justify-center py-1">
                    <span className="rounded-full bg-slate-200/90 px-3 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {formatDateDivider(msg.created_at)}
                    </span>
                  </div>
                ) : null}
                <MessageBubble
                  message={msg}
                  getValidGoogleToken={getValidGoogleToken}
                  onPreviewImage={onPreviewImage}
                  onDelete={onDeleteMessage}
                />
              </div>
            );
          })}

          {uploads.map((item) => (
            <div key={item.tempId} className="flex justify-end">
              <div className="w-72 rounded-2xl rounded-br-md bg-blue-500/90 p-3 text-white shadow-sm">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium">
                  <span className="truncate">{item.fileName}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span>{item.percent}%</span>
                    <button
                      type="button"
                      onClick={() => onCancelUpload(item.tempId)}
                      aria-label={`Hủy tải lên ${item.fileName}`}
                      className="inline-flex items-center gap-0.5 rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-white transition hover:bg-white/30"
                    >
                      <X className="h-3 w-3" />
                      {item.status === 'error'
                        ? CHAT_LABELS.dismissUploadError
                        : CHAT_LABELS.cancelUpload}
                    </button>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-white transition-all"
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-blue-100">
                  {item.status === 'error'
                    ? item.error
                    : `Đang tải lên Drive (${formatFileSize(item.fileSize)})`}
                </p>
              </div>
            </div>
          ))}

          <div ref={bottomRef} />
        </div>
      )}
    </div>
  );
}

