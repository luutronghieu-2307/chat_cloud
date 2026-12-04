import { getGoogleServerEnv, getPublicEnv } from '@/config/env.config';
import { createAuthenticatedSupabaseClient } from '@/config/supabase.config';
import {
  GOOGLE_AUTH_ERRORS,
  GOOGLE_OAUTH_GRANT_TYPE,
  GOOGLE_TOKEN_ENDPOINT,
} from '../config/cfg_google_oauth';
import type {
  GoogleAuthServiceDeps,
  GoogleTokenExchangeResult,
  RefreshServiceOutcome,
  RefreshTokenInput,
} from '../models/mdl_google_oauth';

/**
 * Extracts a Bearer token from an Authorization header value.
 */
export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const token = match?.[1]?.trim() ?? '';
  return token.length > 0 ? token : null;
}

/**
 * Exchanges a stored Google OAuth refresh token for a fresh short-lived access token.
 */
export async function exchangeGoogleRefreshToken(
  refreshToken: string,
  clientId: string,
  clientSecret: string,
  fetchImpl: typeof fetch = fetch
): Promise<GoogleTokenExchangeResult> {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: GOOGLE_OAUTH_GRANT_TYPE,
  });

  const response = await fetchImpl(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`${GOOGLE_AUTH_ERRORS.googleExchangeFailed} (${response.status})`);
  }

  const data = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    token_type?: string;
  };

  if (!data.access_token) {
    throw new Error(GOOGLE_AUTH_ERRORS.googleExchangeFailed);
  }

  return {
    accessToken: data.access_token,
    expiresIn: typeof data.expires_in === 'number' ? data.expires_in : 3600,
    tokenType: data.token_type ?? 'Bearer',
  };
}

/**
 * Validates the caller's Supabase session, enforces single-owner access via RLS,
 * and returns a fresh Google Drive access token without exposing server secrets.
 */
export async function refreshGoogleAccessToken(
  input: RefreshTokenInput,
  deps: GoogleAuthServiceDeps = {}
): Promise<RefreshServiceOutcome> {
  const bearerToken = extractBearerToken(input.authHeader);
  if (!bearerToken) {
    return { ok: false, status: 401, error: GOOGLE_AUTH_ERRORS.missingAuthHeader };
  }

  const { clientId, clientSecret } = (deps.getServerEnv ?? getGoogleServerEnv)();
  if (!clientId || !clientSecret) {
    return { ok: false, status: 500, error: GOOGLE_AUTH_ERRORS.missingServerConfig };
  }

  const clientFactory = deps.createScopedClient ?? createAuthenticatedSupabaseClient;
  const scopedSupabase = clientFactory(bearerToken);

  const { data: userData, error: userError } = await scopedSupabase.auth.getUser(bearerToken);
  if (userError || !userData.user) {
    return { ok: false, status: 401, error: GOOGLE_AUTH_ERRORS.invalidSession };
  }

  const expectedOwner = (deps.getOwnerEmail ?? (() => getPublicEnv().ownerEmail))();
  const userEmail = (userData.user.email ?? '').toLowerCase();
  if (expectedOwner && userEmail !== expectedOwner) {
    return { ok: false, status: 403, error: GOOGLE_AUTH_ERRORS.forbiddenUser };
  }

  const { data: tokenRow, error: tokenError } = await scopedSupabase
    .from('user_tokens')
    .select('google_refresh_token')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (tokenError || !tokenRow?.google_refresh_token) {
    return { ok: false, status: 404, error: GOOGLE_AUTH_ERRORS.missingRefreshToken };
  }

  try {
    const exchanged = await exchangeGoogleRefreshToken(
      tokenRow.google_refresh_token,
      clientId,
      clientSecret,
      deps.fetchImpl ?? fetch
    );
    return { ok: true, status: 200, data: exchanged };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : GOOGLE_AUTH_ERRORS.googleExchangeFailed;
    return { ok: false, status: 502, error: message };
  }
}

