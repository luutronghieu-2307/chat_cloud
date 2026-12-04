import { supabase } from '@/config/supabase.config';
import {
  AUTH_ERRORS,
  GOOGLE_DRIVE_SCOPE,
  GOOGLE_OAUTH_QUERY_PARAMS,
} from './auth.config';
import type { UserTokenRecord } from './auth.model';

/**
 * Initiates Supabase Google OAuth login with drive.file offline scope.
 */
export async function signInWithGoogle(redirectOrigin: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      scopes: GOOGLE_DRIVE_SCOPE,
      queryParams: { ...GOOGLE_OAUTH_QUERY_PARAMS },
      redirectTo: `${redirectOrigin}/`,
    },
  });

  if (error) {
    throw new Error(error.message || AUTH_ERRORS.loginFailed);
  }
}

/**
 * Signs out the current Supabase user session.
 */
export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Upserts the user's Google refresh token into the RLS-protected user_tokens table.
 */
export async function saveUserRefreshToken(
  userId: string,
  refreshToken: string
): Promise<void> {
  const { error } = await supabase.from('user_tokens').upsert(
    {
      user_id: userId,
      google_refresh_token: refreshToken,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Fetches the user's stored Drive folder and refresh token metadata.
 */
export async function getUserTokenRecord(
  userId: string
): Promise<UserTokenRecord | null> {
  const { data, error } = await supabase
    .from('user_tokens')
    .select('user_id, google_refresh_token, drive_folder_id, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as UserTokenRecord | null) ?? null;
}

/**
 * Updates the cached Google Drive root folder ID for the owner.
 */
export async function updateDriveFolderId(
  userId: string,
  folderId: string
): Promise<void> {
  const { error } = await supabase
    .from('user_tokens')
    .update({
      drive_folder_id: folderId,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Calls the server Route Handler to exchange stored refresh_token for a new access_token.
 */
export async function requestRefreshedGoogleToken(
  supabaseAccessToken: string
): Promise<{ accessToken: string; expiresIn: number }> {
  const res = await fetch('/api/google/refresh', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${supabaseAccessToken}`,
    },
  });

  const payload = (await res.json()) as {
    accessToken?: string;
    expiresIn?: number;
    error?: string;
  };

  if (!res.ok || !payload.accessToken) {
    throw new Error(payload.error || AUTH_ERRORS.refreshFailed);
  }

  return {
    accessToken: payload.accessToken,
    expiresIn: payload.expiresIn ?? 3600,
  };
}

