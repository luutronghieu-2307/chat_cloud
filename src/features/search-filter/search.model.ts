export type MessageFilterTab = 'all' | 'media' | 'file' | 'link';

export interface FilterableMessage {
  message_type: 'text' | 'image' | 'video' | 'file';
  content: string | null;
  file_name: string | null;
}

export interface SearchBarProps {
  keyword: string;
  onChange: (value: string) => void;
  onClear: () => void;
  matchCount?: number;
}

export interface FilterTabsProps {
  activeTab: MessageFilterTab;
  onChange: (tab: MessageFilterTab) => void;
}

export interface UseSearchFilterResult {
  keyword: string;
  debouncedKeyword: string;
  activeTab: MessageFilterTab;
  isSearchOpen: boolean;
  setKeyword: (value: string) => void;
  setActiveTab: (tab: MessageFilterTab) => void;
  toggleSearch: () => void;
  clearSearch: () => void;
}

