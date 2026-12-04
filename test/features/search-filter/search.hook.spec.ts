import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { filterMessages, useSearchFilter } from '@/features/search-filter/search.hook';
import type { FilterableMessage } from '@/features/search-filter/search.model';

const SAMPLE_MESSAGES: Array<FilterableMessage & { id: string }> = [
  { id: '1', message_type: 'text', content: 'Ghi chú thường', file_name: null },
  { id: '2', message_type: 'text', content: 'Xem https://vercel.com nhé', file_name: null },
  { id: '3', message_type: 'image', content: 'Ảnh màn hình', file_name: 'screen.png' },
  { id: '4', message_type: 'video', content: null, file_name: 'demo.mp4' },
  { id: '5', message_type: 'file', content: null, file_name: 'source-code.zip' },
];

describe('search.hook', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('filterMessages', () => {
    it('filters by each quick tab accurately', () => {
      expect(filterMessages(SAMPLE_MESSAGES, '', 'all')).toHaveLength(5);
      expect(filterMessages(SAMPLE_MESSAGES, '', 'media').map((m) => m.id)).toEqual(['3', '4']);
      expect(filterMessages(SAMPLE_MESSAGES, '', 'file').map((m) => m.id)).toEqual(['5']);
      expect(filterMessages(SAMPLE_MESSAGES, '', 'link').map((m) => m.id)).toEqual(['2']);
    });

    it('filters case-insensitively across content and file_name', () => {
      expect(filterMessages(SAMPLE_MESSAGES, 'ZIP', 'all').map((m) => m.id)).toEqual(['5']);
      expect(filterMessages(SAMPLE_MESSAGES, 'vercel', 'link').map((m) => m.id)).toEqual(['2']);
      expect(filterMessages(SAMPLE_MESSAGES, 'not-found', 'all')).toEqual([]);
    });
  });

  describe('useSearchFilter', () => {
    it('debounces keyword updates and resets on clear/toggle close', () => {
      const { result } = renderHook(() => useSearchFilter());

      act(() => {
        result.current.toggleSearch();
        result.current.setKeyword('  backup.zip  ');
        result.current.setActiveTab('file');
      });

      expect(result.current.isSearchOpen).toBe(true);
      expect(result.current.activeTab).toBe('file');
      expect(result.current.debouncedKeyword).toBe('');

      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(result.current.debouncedKeyword).toBe('backup.zip');

      act(() => {
        result.current.clearSearch();
      });
      expect(result.current.keyword).toBe('');
      expect(result.current.debouncedKeyword).toBe('');

      act(() => {
        result.current.setKeyword('abc');
        vi.advanceTimersByTime(300);
        result.current.toggleSearch();
      });
      expect(result.current.isSearchOpen).toBe(false);
      expect(result.current.keyword).toBe('');
      expect(result.current.debouncedKeyword).toBe('');
    });
  });
});

