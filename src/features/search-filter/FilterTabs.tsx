'use client';

import { FileArchive, Image as ImageIcon, Layers, Link2 } from 'lucide-react';
import { FILTER_TABS } from './search.config';
import type { FilterTabsProps, MessageFilterTab } from './search.model';

const TAB_ICONS: Record<MessageFilterTab, typeof Layers> = {
  all: Layers,
  media: ImageIcon,
  file: FileArchive,
  link: Link2,
};

/**
 * Horizontal quick-filter tabs for All / Media / File / Link message views.
 */
export function FilterTabs({ activeTab, onChange }: FilterTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Bộ lọc loại tin nhắn"
      className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
    >
      {FILTER_TABS.map((tab) => {
        const Icon = TAB_ICONS[tab.id];
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              isActive
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

