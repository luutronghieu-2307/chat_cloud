'use client';

import { useCallback, useEffect, useState } from 'react';
import { hasLinks } from '@/utils/ut_file';
import { SEARCH_DEBOUNCE_MS } from './search.config';
import type {
  FilterableMessage,
  MessageFilterTab,
  UseSearchFilterResult,
} from './search.model';

/**
 * Filters messages by active quick tab (all/media/file/link) and keyword match.
 */
export function filterMessages<T extends FilterableMessage>(
  messages: T[],
  keyword: string,
  activeTab: MessageFilterTab
): T[] {
  const normalizedKeyword = keyword.trim().toLowerCase();

  return messages.filter((msg) => {
    if (activeTab === 'media' && msg.message_type !== 'image' && msg.message_type !== 'video') {
      return false;
    }
    if (activeTab === 'file' && msg.message_type !== 'file') {
      return false;
    }
    if (activeTab === 'link' && !hasLinks(msg.content)) {
      return false;
    }

    if (!normalizedKeyword) {
      return true;
    }

    const contentMatch = (msg.content ?? '').toLowerCase().includes(normalizedKeyword);
    const fileMatch = (msg.file_name ?? '').toLowerCase().includes(normalizedKeyword);
    return contentMatch || fileMatch;
  });
}

/**
 * Manages search bar visibility, debounced keyword state, and active filter tab.
 */
export function useSearchFilter(): UseSearchFilterResult {
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [activeTab, setActiveTab] = useState<MessageFilterTab>('all');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [keyword]);

  const clearSearch = useCallback(() => {
    setKeyword('');
    setDebouncedKeyword('');
  }, []);

  const toggleSearch = useCallback(() => {
    setIsSearchOpen((prev) => {
      if (prev) {
        setKeyword('');
        setDebouncedKeyword('');
      }
      return !prev;
    });
  }, []);

  return {
    keyword,
    debouncedKeyword,
    activeTab,
    isSearchOpen,
    setKeyword,
    setActiveTab,
    toggleSearch,
    clearSearch,
  };
}

