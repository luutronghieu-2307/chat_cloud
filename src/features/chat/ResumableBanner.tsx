'use client';

import { RotateCcw, X } from 'lucide-react';
import { useRef } from 'react';
import { formatFileSize } from '@/utils/ut_file';
import type { ResumableBannerProps } from './chat.model';

/**
 * Displays interrupted resumable Drive uploads persisted from a previous tab/network failure,
 * letting the user re-select the matching file to continue from the last confirmed chunk or dismiss.
 */
export function ResumableBanner({
  sessions,
  onResumeFiles,
  onDismissSession,
}: ResumableBannerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (sessions.length === 0) {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="Phiên tải lên bị gián đoạn"
      className="mx-auto w-full max-w-3xl px-3 pt-2"
    >
      <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium">
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>
              Có {sessions.length} file tải dở có thể tiếp tục từ phần đã gửi:
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            aria-label="Chọn lại file để tiếp tục tải lên"
            onChange={(event) => {
              const selected = Array.from(event.target.files ?? []);
              event.target.value = '';
              if (selected.length > 0) {
                onResumeFiles(selected);
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-amber-700"
          >
            Chọn lại để tiếp tục
          </button>
        </div>
        <ul className="mt-1.5 space-y-1">
          {sessions.map((session) => {
            const pct =
              session.fileSize > 0
                ? Math.min(99, Math.round((session.uploadedBytes / session.fileSize) * 100))
                : 0;
            return (
              <li
                key={session.fingerprint}
                className="flex items-center justify-between gap-2 rounded-md bg-white/70 px-2 py-1 dark:bg-slate-900/50"
              >
                <span className="truncate font-medium">{session.fileName}</span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[11px] tabular-nums opacity-80">
                    {pct}% ({formatFileSize(session.uploadedBytes)} /{' '}
                    {formatFileSize(session.fileSize)})
                  </span>
                  <button
                    type="button"
                    aria-label={`Xóa phiên tải dở ${session.fileName}`}
                    onClick={() => onDismissSession(session.fingerprint)}
                    className="rounded p-0.5 text-amber-700 hover:bg-amber-200/70 dark:text-amber-300 dark:hover:bg-amber-900/60"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

