'use client';

import { Cloud, HardDrive, LogOut, Search, X } from 'lucide-react';
import {
  DRIVE_QUOTA_CRITICAL_PERCENT,
  DRIVE_QUOTA_WARNING_PERCENT,
} from '@/features/drive-storage';
import { formatFileSize } from '@/utils/ut_file';
import { CHAT_LABELS } from './chat.config';
import type { ChatHeaderProps } from './chat.model';

/**
 * Sticky top header showing app identity, live Realtime indicator,
 * Google Drive storage quota, search toggle, and logout.
 */
export function ChatHeader({
  userEmail,
  realtimeConnected,
  isSearchOpen,
  driveQuota,
  quotaLoading,
  onToggleSearch,
  onLogout,
}: ChatHeaderProps) {
  const usagePercent = driveQuota?.usagePercent ?? 0;
  const isCritical =
    driveQuota?.limit !== null && usagePercent >= DRIVE_QUOTA_CRITICAL_PERCENT;
  const isWarning =
    driveQuota?.limit !== null &&
    !isCritical &&
    usagePercent >= DRIVE_QUOTA_WARNING_PERCENT;

  const badgeToneClass = isCritical
    ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300'
    : isWarning
      ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300'
      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300';

  const barToneClass = isCritical
    ? 'bg-red-500'
    : isWarning
      ? 'bg-amber-500'
      : 'bg-blue-500';

  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
          <Cloud className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-base font-bold text-slate-900 dark:text-white">
              {CHAT_LABELS.title}
            </h1>
            <span
              title={realtimeConnected ? CHAT_LABELS.onlineStatus : 'Đang kết nối...'}
              className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                realtimeConnected ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
          </div>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {userEmail}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {driveQuota ? (
          driveQuota.limit !== null && driveQuota.remaining !== null ? (
            <div
              title={`Đã dùng ${formatFileSize(driveQuota.usage)} / ${formatFileSize(driveQuota.limit)} (${usagePercent}%)`}
              className={`flex flex-col gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${badgeToneClass}`}
            >
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <HardDrive className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {CHAT_LABELS.quotaRemainingPrefix} {formatFileSize(driveQuota.remaining)}
                </span>
                <span className="hidden opacity-75 sm:inline">
                  / {formatFileSize(driveQuota.limit)}
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700/80">
                <div
                  role="progressbar"
                  aria-label="Dung lượng Google Drive đã sử dụng"
                  aria-valuenow={usagePercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className={`h-full rounded-full transition-all ${barToneClass}`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
            </div>
          ) : (
            <div
              title={`Đã dùng ${formatFileSize(driveQuota.usage)} trên Google Drive`}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap ${badgeToneClass}`}
            >
              <HardDrive className="h-3.5 w-3.5 shrink-0" />
              <span>
                {CHAT_LABELS.quotaUsedPrefix} {formatFileSize(driveQuota.usage)}
              </span>
            </div>
          )
        ) : quotaLoading ? (
          <div
            aria-label="Đang tải dung lượng Drive"
            className="hidden h-7 w-24 animate-pulse rounded-xl bg-slate-100 sm:block dark:bg-slate-800"
          />
        ) : null}

        <button
          type="button"
          onClick={onToggleSearch}
          aria-label={isSearchOpen ? 'Đóng tìm kiếm' : 'Mở tìm kiếm'}
          className={`rounded-xl p-2 transition ${
            isSearchOpen
              ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          {isSearchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={onLogout}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="rounded-xl p-2 text-slate-600 transition hover:bg-red-50 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-950/40 dark:hover:text-red-400"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}

