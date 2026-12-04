import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '@/features/auth/LoginPage';
import * as authHook from '@/features/auth/auth.hook';

const mockReplace = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login button and invokes login handler', async () => {
    const loginMock = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: null,
      loading: false,
      error: null,
      isConfigured: true,
      driveFolderId: null,
      login: loginMock,
      logout: vi.fn(),
      getValidGoogleToken: vi.fn(),
      setDriveFolderId: vi.fn(),
      clearError: vi.fn(),
    });

    render(<LoginPage />);
    const btn = screen.getByRole('button', { name: /Đăng nhập bằng Google/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledTimes(1);
    });
  });

  it('shows setup notice when Supabase is not configured and error banner when error exists', () => {
    const clearErrorMock = vi.fn();
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: null,
      loading: false,
      error: 'Lỗi OAuth',
      isConfigured: false,
      driveFolderId: null,
      login: vi.fn(),
      logout: vi.fn(),
      getValidGoogleToken: vi.fn(),
      setDriveFolderId: vi.fn(),
      clearError: clearErrorMock,
    });

    render(<LoginPage />);
    expect(screen.getByText(/Chưa phát hiện biến môi trường Supabase/i)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Lỗi OAuth');
    expect(screen.getByRole('button', { name: /Đăng nhập bằng Google/i })).toBeDisabled();
  });

  it('redirects to home route when authenticated user exists', () => {
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: { id: 'u1', email: 'owner@gmail.com' },
      loading: false,
      error: null,
      isConfigured: true,
      driveFolderId: null,
      login: vi.fn(),
      logout: vi.fn(),
      getValidGoogleToken: vi.fn(),
      setDriveFolderId: vi.fn(),
      clearError: vi.fn(),
    });

    render(<LoginPage />);
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});

