import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/config/supabase.config';
import * as authApi from '@/features/auth/auth.api';
import { AUTH_ERRORS } from '@/features/auth/auth.config';
import { useAuth } from '@/features/auth/auth.hook';

describe('useAuth', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'real-anon-key');
    vi.stubEnv('NEXT_PUBLIC_OWNER_EMAIL', 'owner@gmail.com');
  });

  it('loads owner session, persists refresh token, and deduplicates Google token refresh', async () => {
    const unsubscribe = vi.fn();
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
      data: {
        session: {
          access_token: 'sb-jwt',
          provider_token: 'ya29.initial',
          provider_refresh_token: 'rt-initial',
          user: { id: 'u1', email: 'owner@gmail.com' },
        },
      },
    } as never);
    vi.spyOn(supabase.auth, 'onAuthStateChange').mockReturnValue({
      data: { subscription: { unsubscribe } },
    } as never);
    const saveSpy = vi.spyOn(authApi, 'saveUserRefreshToken').mockResolvedValue();
    vi.spyOn(authApi, 'getUserTokenRecord').mockResolvedValue({
      user_id: 'u1',
      google_refresh_token: 'rt-initial',
      drive_folder_id: 'fld-100',
      updated_at: '2026-12-04T00:00:00Z',
    });
    const refreshSpy = vi
      .spyOn(authApi, 'requestRefreshedGoogleToken')
      .mockResolvedValue({ accessToken: 'ya29.fresh', expiresIn: 3600 });
    const folderSpy = vi.spyOn(authApi, 'updateDriveFolderId').mockResolvedValue();

    const { result, unmount } = renderHook(() => useAuth());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toEqual({ id: 'u1', email: 'owner@gmail.com' });
    expect(result.current.driveFolderId).toBe('fld-100');
    expect(saveSpy).toHaveBeenCalledWith('u1', 'rt-initial');

    // Cached provider_token should be returned without hitting /api/google/refresh
    await expect(result.current.getValidGoogleToken()).resolves.toBe('ya29.initial');
    expect(refreshSpy).not.toHaveBeenCalled();

    // Concurrent forceRefresh calls should share one network call
    const [tokA, tokB] = await Promise.all([
      result.current.getValidGoogleToken(true),
      result.current.getValidGoogleToken(true),
    ]);
    expect(tokA).toBe('ya29.fresh');
    expect(tokB).toBe('ya29.fresh');
    expect(refreshSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.setDriveFolderId('fld-200');
    });
    expect(result.current.driveFolderId).toBe('fld-200');
    expect(folderSpy).toHaveBeenCalledWith('u1', 'fld-200');

    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('rejects and signs out non-owner email accounts', async () => {
    vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
      data: {
        session: {
          access_token: 'sb-jwt',
          user: { id: 'u2', email: 'stranger@gmail.com' },
        },
      },
    } as never);
    vi.spyOn(supabase.auth, 'onAuthStateChange').mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    } as never);
    const signOutSpy = vi.spyOn(authApi, 'signOutUser').mockResolvedValue();

    const { result } = renderHook(() => useAuth());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.error).toBe(AUTH_ERRORS.unauthorizedEmail);
    expect(signOutSpy).toHaveBeenCalledTimes(1);

    await expect(result.current.getValidGoogleToken()).rejects.toThrow(
      AUTH_ERRORS.notAuthenticated
    );

    act(() => {
      result.current.clearError();
    });
    expect(result.current.error).toBeNull();
  });

  it('handles unconfigured env and logout cleanly', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
    const { result } = renderHook(() => useAuth());

    expect(result.current.isConfigured).toBe(false);
    expect(result.current.loading).toBe(false);

    await act(async () => {
      await result.current.login();
    });
    expect(result.current.error).toBe(AUTH_ERRORS.notConfigured);

    vi.spyOn(authApi, 'signOutUser').mockResolvedValue();
    await act(async () => {
      await result.current.logout();
    });
    expect(result.current.user).toBeNull();
  });
});

