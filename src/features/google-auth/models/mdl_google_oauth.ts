import type { SupabaseClient } from '@supabase/supabase-js';

export interface RefreshTokenInput {
  authHeader: string | null;
}

export interface GoogleTokenExchangeResult {
  accessToken: string;
  expiresIn: number;
  tokenType: string;
}

export interface RefreshTokenSuccessResponse {
  accessToken: string;
  expiresIn: number;
  tokenType: string;
}

export interface RefreshTokenErrorResponse {
  error: string;
}

export type RefreshServiceOutcome =
  | { ok: true; status: 200; data: RefreshTokenSuccessResponse }
  | { ok: false; status: 401 | 403 | 404 | 500 | 502; error: string };

export interface HealthCheckResponse {
  status: 'ok';
  service: string;
}

export interface GoogleAuthServiceDeps {
  createScopedClient?: (accessToken: string) => SupabaseClient;
  getServerEnv?: () => { clientId: string; clientSecret: string };
  getOwnerEmail?: () => string;
  fetchImpl?: typeof fetch;
}

