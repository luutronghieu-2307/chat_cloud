'use client';

import { Cloud, LogOut, Search, X } from 'lucide-react';
import { CHAT_LABELS } from './chat.config';
import type { ChatHeaderProps } from './chat.model';

/**
 * Sticky top header showing app identity, live Realtime indicator, search toggle, and logout.
 */
export function ChatHeader({
  userEmail,
  realtimeConnected,
  isSearchOpen,
  onToggleSearch,
  onLogout,
}: ChatHeaderProps) {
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

      <div className="flex shrink-0 items-center gap-1.5">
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

