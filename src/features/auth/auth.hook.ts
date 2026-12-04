'use client';

import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getPublicEnv, isSupabaseConfigured } from '@/config/env.config';
import { supabase } from '@/config/supabase.config';
import {
  getUserTokenRecord,
  requestRefreshedGoogleToken,
  saveUserRefreshToken,
  signInWithGoogle,
  signOutUser,
  updateDriveFolderId,
} from './auth.api';
import {
  AUTH_ERRORS,
  DEFAULT_TOKEN_TTL_SECONDS,
  TOKEN_REFRESH_BUFFER_MS,
} from './auth.config';
import type { AuthUser, GoogleTokenState, UseAuthResult } from './auth.model';

/**
 * Manages single-owner Google authentication, refresh token persistence,
 * and deduplicated Google Drive access token auto-refresh.
 */
export function useAuth(): UseAuthResult {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(configured);
  const [error, setError] = useState<string | null>(null);
  const [driveFolderId, setDriveFolderIdState] = useState<string | null>(null);

  const sessionRef = useRef<Session | null>(null);
  const tokenStateRef = useRef<GoogleTokenState>({ accessToken: null, expiresAt: 0 });
  const inflightRefreshRef = useRef<Promise<string> | null>(null);

  const applySession = useCallback(async (session: Session | null) => {
    sessionRef.current = session;
    if (!session?.user) {
      setUser(null);
      setDriveFolderIdState(null);
      tokenStateRef.current = { accessToken: null, expiresAt: 0 };
      setLoading(false);
      return;
    }

    const email = (session.user.email ?? '').toLowerCase();
    const expectedOwner = getPublicEnv().ownerEmail;
    if (expectedOwner && email !== expectedOwner) {
      await signOutUser().catch(() => undefined);
      sessionRef.current = null;
      setUser(null);
      setDriveFolderIdState(null);
      setError(AUTH_ERRORS.unauthorizedEmail);
      setLoading(false);
      return;
    }

    setUser({ id: session.user.id, email });
    if (session.provider_token) {
      tokenStateRef.current = {
        accessToken: session.provider_token,
        expiresAt: Date.now() + DEFAULT_TOKEN_TTL_SECONDS * 1000,
      };
    }

    try {
      if (session.provider_refresh_token) {
        await saveUserRefreshToken(session.user.id, session.provider_refresh_token);
      }
      const record = await getUserTokenRecord(session.user.id);
      setDriveFolderIdState(record?.drive_folder_id ?? null);
    } catch {
      // Non-fatal metadata sync failure; refresh API can recover later
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        void applySession(data.session);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        void applySession(nextSession);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [applySession, configured]);

  const login = useCallback(async () => {
    if (!configured) {
      setError(AUTH_ERRORS.notConfigured);
      return;
    }
    setError(null);
    try {
      await signInWithGoogle(window.location.origin);
    } catch (err) {
      setError(err instanceof Error ? err.message : AUTH_ERRORS.loginFailed);
    }
  }, [configured]);

  const logout = useCallback(async () => {
    setError(null);
    await signOutUser();
    sessionRef.current = null;
    tokenStateRef.current = { accessToken: null, expiresAt: 0 };
    setUser(null);
    setDriveFolderIdState(null);
  }, []);

  const getValidGoogleToken = useCallback(async (forceRefresh = false): Promise<string> => {
    const activeSession = sessionRef.current;
    if (!activeSession?.access_token) {
      throw new Error(AUTH_ERRORS.notAuthenticated);
    }

    const cached = tokenStateRef.current;
    if (
      !forceRefresh &&
      cached.accessToken &&
      cached.expiresAt - Date.now() > TOKEN_REFRESH_BUFFER_MS
    ) {
      return cached.accessToken;
    }

    if (inflightRefreshRef.current) {
      return inflightRefreshRef.current;
    }

    const promise = requestRefreshedGoogleToken(activeSession.access_token)
      .then(({ accessToken, expiresIn }) => {
        tokenStateRef.current = {
          accessToken,
          expiresAt: Date.now() + expiresIn * 1000,
        };
        return accessToken;
      })
      .finally(() => {
        inflightRefreshRef.current = null;
      });

    inflightRefreshRef.current = promise;
    return promise;
  }, []);

  const setDriveFolderId = useCallback(
    async (folderId: string) => {
      setDriveFolderIdState(folderId);
      if (user) {
        await updateDriveFolderId(user.id, folderId).catch(() => undefined);
      }
    },
    [user]
  );

  const clearError = useCallback(() => setError(null), []);

  return {
    user,
    loading,
    error,
    isConfigured: configured,
    driveFolderId,
    login,
    logout,
    getValidGoogleToken,
    setDriveFolderId,
    clearError,
  };
}

