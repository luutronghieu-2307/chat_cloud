import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  getPublicEnv,
  PLACEHOLDER_SUPABASE_KEY,
  PLACEHOLDER_SUPABASE_URL,
} from './env.config';

function resolveSupabaseCredentials(): { url: string; anonKey: string } {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  return {
    url: supabaseUrl || PLACEHOLDER_SUPABASE_URL,
    anonKey: supabaseAnonKey || PLACEHOLDER_SUPABASE_KEY,
  };
}

const initialCredentials = resolveSupabaseCredentials();

/**
 * Shared browser/SSR Supabase client singleton with safe placeholder fallback.
 */
export const supabase: SupabaseClient = createClient(
  initialCredentials.url,
  initialCredentials.anonKey
);

/**
 * Creates a request-scoped Supabase client authenticated with the user's JWT
 * so server routes enforce PostgreSQL Row Level Security policies.
 */
export function createAuthenticatedSupabaseClient(
  accessToken: string
): SupabaseClient {
  const { url, anonKey } = resolveSupabaseCredentials();
  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

