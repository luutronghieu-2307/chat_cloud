import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  APP_NAME,
  APP_SHORT_NAME,
  getGoogleServerEnv,
  getPublicEnv,
  isSupabaseConfigured,
  PLACEHOLDER_SUPABASE_KEY,
  PLACEHOLDER_SUPABASE_URL,
} from '@/config/env.config';
import {
  createAuthenticatedSupabaseClient,
  supabase,
} from '@/config/supabase.config';

describe('env.config and supabase.config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('exports expected application metadata constants', () => {
    expect(APP_NAME).toBe('Personal Cloud Chat');
    expect(APP_SHORT_NAME).toBe('MyCloud');
    expect(PLACEHOLDER_SUPABASE_URL).toContain('placeholder');
    expect(PLACEHOLDER_SUPABASE_KEY).toContain('placeholder');
  });

  it('reads and normalizes public and server env variables', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', ' https://abc.supabase.co ');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', ' anon-123 ');
    vi.stubEnv('NEXT_PUBLIC_OWNER_EMAIL', ' Owner@Gmail.com ');
    vi.stubEnv('GOOGLE_CLIENT_ID', ' client-id ');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', ' client-secret ');

    expect(getPublicEnv()).toEqual({
      supabaseUrl: 'https://abc.supabase.co',
      supabaseAnonKey: 'anon-123',
      ownerEmail: 'owner@gmail.com',
    });
    expect(getGoogleServerEnv()).toEqual({
      clientId: 'client-id',
      clientSecret: 'client-secret',
    });
    expect(isSupabaseConfigured()).toBe(true);
  });

  it('returns false when env values are missing or placeholders', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
    expect(isSupabaseConfigured()).toBe(false);

    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://your-project-ref.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'your-supabase-anon-key');
    expect(isSupabaseConfigured()).toBe(false);
  });

  it('creates shared and authenticated supabase clients cleanly', () => {
    expect(supabase).toBeDefined();
    const scopedClient = createAuthenticatedSupabaseClient('jwt-token');
    expect(scopedClient).toBeDefined();
    expect(scopedClient).not.toBe(supabase);
  });
});

