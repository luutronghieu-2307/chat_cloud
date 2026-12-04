'use client';

import { Search, X } from 'lucide-react';
import type { SearchBarProps } from './search.model';

/**
 * Search input bar for filtering messages by text content or attachment filename.
 */
export function SearchBar({
  keyword,
  onChange,
  onClear,
  matchCount,
}: SearchBarProps) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="relative flex flex-1 items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
        <input
          type="search"
          value={keyword}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Tìm tin nhắn hoặc tên file (.zip, ảnh, video)..."
          aria-label="Tìm kiếm tin nhắn và file"
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-9 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
        {keyword ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute right-2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>
      {typeof matchCount === 'number' && keyword.trim() ? (
        <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
          {matchCount} kết quả
        </span>
      ) : null}
    </div>
  );
}

