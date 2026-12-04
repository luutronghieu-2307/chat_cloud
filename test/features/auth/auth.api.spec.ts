import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/config/supabase.config';
import {
  getUserTokenRecord,
  requestRefreshedGoogleToken,
  saveUserRefreshToken,
  signInWithGoogle,
  signOutUser,
  updateDriveFolderId,
} from '@/features/auth/auth.api';

describe('auth.api', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls signInWithOAuth with offline drive.file scope and handles error', async () => {
    const spy = vi.spyOn(supabase.auth, 'signInWithOAuth').mockResolvedValue({
      data: { provider: 'google', url: 'https://google.com' },
      error: null,
    } as never);

    await signInWithGoogle('http://localhost:3000');
    expect(spy).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/drive.file',
        queryParams: { access_type: 'offline', prompt: 'consent' },
        redirectTo: 'http://localhost:3000/',
      },
    });

    spy.mockResolvedValueOnce({
      data: { provider: 'google', url: null },
      error: { message: 'OAuth error' },
    } as never);
    await expect(signInWithGoogle('http://localhost:3000')).rejects.toThrow('OAuth error');
  });

  it('signs out cleanly and throws on supabase error', async () => {
    const spy = vi.spyOn(supabase.auth, 'signOut').mockResolvedValue({ error: null } as never);
    await signOutUser();
    expect(spy).toHaveBeenCalledTimes(1);

    spy.mockResolvedValueOnce({ error: { message: 'Signout failed' } } as never);
    await expect(signOutUser()).rejects.toThrow('Signout failed');
  });

  it('upserts refresh token, reads token record, and updates drive_folder_id', async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    const maybeSingleMock = vi.fn().mockResolvedValue({
      data: {
        user_id: 'u1',
        google_refresh_token: 'rt-1',
        drive_folder_id: 'fld-1',
        updated_at: '2026-12-04T00:00:00Z',
      },
      error: null,
    });
    const eqUpdateMock = vi.fn().mockResolvedValue({ error: null });

    vi.spyOn(supabase, 'from').mockReturnValue({
      upsert: upsertMock,
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock }),
      }),
      update: vi.fn().mockReturnValue({ eq: eqUpdateMock }),
    } as never);

    await saveUserRefreshToken('u1', 'rt-1');
    expect(upsertMock).toHaveBeenCalledTimes(1);

    const record = await getUserTokenRecord('u1');
    expect(record?.drive_folder_id).toBe('fld-1');

    await updateDriveFolderId('u1', 'fld-2');
    expect(eqUpdateMock).toHaveBeenCalledWith('user_id', 'u1');
  });

  it('throws when user_tokens operations return errors', async () => {
    vi.spyOn(supabase, 'from').mockReturnValue({
      upsert: vi.fn().mockResolvedValue({ error: { message: 'Upsert error' } }),
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { message: 'Select error' } }),
        }),
      }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { message: 'Update error' } }),
      }),
    } as never);

    await expect(saveUserRefreshToken('u1', 'rt')).rejects.toThrow('Upsert error');
    await expect(getUserTokenRecord('u1')).rejects.toThrow('Select error');
    await expect(updateDriveFolderId('u1', 'fld')).rejects.toThrow('Update error');
  });

  it('requests refreshed Google token from /api/google/refresh', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ accessToken: 'ya29.refreshed', expiresIn: 3600 }),
      })
    );

    const res = await requestRefreshedGoogleToken('sb-jwt');
    expect(res).toEqual({ accessToken: 'ya29.refreshed', expiresIn: 3600 });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: 'Refresh denied' }),
      })
    );
    await expect(requestRefreshedGoogleToken('sb-jwt')).rejects.toThrow('Refresh denied');
  });
});

