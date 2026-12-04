import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FilterTabs, SearchBar } from '@/features/search-filter';

describe('SearchBar and FilterTabs', () => {
  it('renders SearchBar, triggers onChange, displays count, and clears', () => {
    const onChange = vi.fn();
    const onClear = vi.fn();
    render(
      <SearchBar
        keyword="tailieu"
        onChange={onChange}
        onClear={onClear}
        matchCount={3}
      />
    );

    const input = screen.getByLabelText('Tìm kiếm tin nhắn và file');
    fireEvent.change(input, { target: { value: 'zip' } });
    expect(onChange).toHaveBeenCalledWith('zip');

    expect(screen.getByText('3 kết quả')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xóa từ khóa tìm kiếm' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('renders FilterTabs and notifies tab selection', () => {
    const onChange = vi.fn();
    render(<FilterTabs activeTab="all" onChange={onChange} />);

    expect(screen.getByRole('tab', { name: 'Tất cả' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Ảnh & Video' }));
    expect(onChange).toHaveBeenCalledWith('media');
  });
});

