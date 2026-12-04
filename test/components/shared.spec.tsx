import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBanner } from '@/components/ErrorBanner';
import { LoadingSpinner } from '@/components/LoadingSpinner';

describe('Shared UI components', () => {
  it('renders LoadingSpinner with optional label and sizes', () => {
    const { rerender } = render(<LoadingSpinner label="Đang tải..." size="sm" />);
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải...');

    rerender(<LoadingSpinner size="lg" />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('renders ErrorBanner and triggers onDismiss when clicked', () => {
    const onDismiss = vi.fn();
    render(<ErrorBanner message="Lỗi kết nối" onDismiss={onDismiss} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Lỗi kết nối');
    fireEvent.click(screen.getByRole('button', { name: 'Đóng thông báo lỗi' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when ErrorBanner message is empty', () => {
    const { container } = render(<ErrorBanner message="" />);
    expect(container).toBeEmptyDOMElement();
  });
});

