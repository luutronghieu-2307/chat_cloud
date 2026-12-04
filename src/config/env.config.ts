export const APP_NAME = 'Personal Cloud Chat';
export const APP_SHORT_NAME = 'MyCloud';
export const PLACEHOLDER_SUPABASE_URL = 'https://placeholder.supabase.co';
export const PLACEHOLDER_SUPABASE_KEY = 'placeholder-anon-key';

export interface PublicEnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  ownerEmail: string;
}

export interface GoogleServerEnvConfig {
  clientId: string;
  clientSecret: string;
}

/**
 * Reads public environment variables used by client and server Supabase setup.
 */
export function getPublicEnv(): PublicEnvConfig {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '',
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '',
    ownerEmail: (process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim() ?? '').toLowerCase(),
  };
}

/**
 * Returns true when real Supabase URL and anon key are configured.
 */
export function isSupabaseConfigured(): boolean {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  return (
    supabaseUrl.length > 0 &&
    supabaseAnonKey.length > 0 &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseUrl.includes('placeholder.supabase.co') &&
    supabaseAnonKey !== 'your-supabase-anon-key' &&
    supabaseAnonKey !== PLACEHOLDER_SUPABASE_KEY
  );
}

/**
 * Reads server-only Google OAuth client credentials for token refresh route.
 */
export function getGoogleServerEnv(): GoogleServerEnvConfig {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? '',
  };
}

