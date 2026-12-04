import { describe, expect, it, vi } from 'vitest';
import { GOOGLE_AUTH_ERRORS } from '@/features/google-auth/config/cfg_google_oauth';
import {
  exchangeGoogleRefreshToken,
  extractBearerToken,
  refreshGoogleAccessToken,
} from '@/features/google-auth/services/sv_google_oauth';

describe('sv_google_oauth', () => {
  describe('extractBearerToken', () => {
    it('extracts token from valid Bearer header case-insensitively', () => {
      expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
      expect(extractBearerToken('bearer  xyz-123  ')).toBe('xyz-123');
    });

    it('returns null for missing or malformed headers', () => {
      expect(extractBearerToken(null)).toBeNull();
      expect(extractBearerToken('')).toBeNull();
      expect(extractBearerToken('Basic abc')).toBeNull();
      expect(extractBearerToken('Bearer   ')).toBeNull();
    });
  });

  describe('exchangeGoogleRefreshToken', () => {
    it('exchanges refresh token for access token', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: 'ya29.fresh',
          expires_in: 3599,
          token_type: 'Bearer',
        }),
      }) as unknown as typeof fetch;

      const result = await exchangeGoogleRefreshToken(
        'refresh-123',
        'cid',
        'csec',
        mockFetch
      );

      expect(result).toEqual({
        accessToken: 'ya29.fresh',
        expiresIn: 3599,
        tokenType: 'Bearer',
      });
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('falls back to default expiresIn/tokenType and throws when token missing or non-ok', async () => {
      const fallbackFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ access_token: 'ya29.only' }),
      }) as unknown as typeof fetch;

      await expect(
        exchangeGoogleRefreshToken('r', 'id', 'sec', fallbackFetch)
      ).resolves.toEqual({
        accessToken: 'ya29.only',
        expiresIn: 3600,
        tokenType: 'Bearer',
      });

      const missingTokenFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      }) as unknown as typeof fetch;

      await expect(
        exchangeGoogleRefreshToken('r', 'id', 'sec', missingTokenFetch)
      ).rejects.toThrow(GOOGLE_AUTH_ERRORS.googleExchangeFailed);

      const errorFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
      }) as unknown as typeof fetch;

      await expect(
        exchangeGoogleRefreshToken('r', 'id', 'sec', errorFetch)
      ).rejects.toThrow('(400)');
    });
  });

  describe('refreshGoogleAccessToken', () => {
    const createScopedMock = (options: {
      user?: { id: string; email?: string } | null;
      userError?: Error | null;
      refreshToken?: string | null;
      tokenError?: Error | null;
    }) => {
      return () =>
        ({
          auth: {
            getUser: vi.fn().mockResolvedValue({
              data: { user: options.user ?? null },
              error: options.userError ?? null,
            }),
          },
          from: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: options.refreshToken
                    ? { google_refresh_token: options.refreshToken }
                    : null,
                  error: options.tokenError ?? null,
                }),
              }),
            }),
          }),
        }) as never;
    };

    it('returns 401 when Authorization header is missing', async () => {
      const outcome = await refreshGoogleAccessToken({ authHeader: null });
      expect(outcome).toEqual({
        ok: false,
        status: 401,
        error: GOOGLE_AUTH_ERRORS.missingAuthHeader,
      });
    });

    it('returns 500 when Google server credentials are missing', async () => {
      const outcome = await refreshGoogleAccessToken(
        { authHeader: 'Bearer jwt' },
        { getServerEnv: () => ({ clientId: '', clientSecret: '' }) }
      );
      expect(outcome).toEqual({
        ok: false,
        status: 500,
        error: GOOGLE_AUTH_ERRORS.missingServerConfig,
      });
    });

    it('returns 401 when Supabase session is invalid', async () => {
      const outcome = await refreshGoogleAccessToken(
        { authHeader: 'Bearer bad-jwt' },
        {
          getServerEnv: () => ({ clientId: 'cid', clientSecret: 'csec' }),
          createScopedClient: createScopedMock({
            user: null,
            userError: new Error('Invalid JWT'),
          }),
        }
      );
      expect(outcome).toEqual({
        ok: false,
        status: 401,
        error: GOOGLE_AUTH_ERRORS.invalidSession,
      });
    });

    it('returns 403 when email does not match configured owner email', async () => {
      const outcome = await refreshGoogleAccessToken(
        { authHeader: 'Bearer valid-jwt' },
        {
          getServerEnv: () => ({ clientId: 'cid', clientSecret: 'csec' }),
          getOwnerEmail: () => 'owner@gmail.com',
          createScopedClient: createScopedMock({
            user: { id: 'u1', email: 'intruder@gmail.com' },
          }),
        }
      );
      expect(outcome).toEqual({
        ok: false,
        status: 403,
        error: GOOGLE_AUTH_ERRORS.forbiddenUser,
      });
    });

    it('returns 404 when user_tokens has no refresh token', async () => {
      const outcome = await refreshGoogleAccessToken(
        { authHeader: 'Bearer valid-jwt' },
        {
          getServerEnv: () => ({ clientId: 'cid', clientSecret: 'csec' }),
          getOwnerEmail: () => 'owner@gmail.com',
          createScopedClient: createScopedMock({
            user: { id: 'u1', email: 'owner@gmail.com' },
            refreshToken: null,
          }),
        }
      );
      expect(outcome).toEqual({
        ok: false,
        status: 404,
        error: GOOGLE_AUTH_ERRORS.missingRefreshToken,
      });
    });

    it('returns 502 when Google OAuth endpoint fails or throws', async () => {
      const outcome = await refreshGoogleAccessToken(
        { authHeader: 'Bearer valid-jwt' },
        {
          getServerEnv: () => ({ clientId: 'cid', clientSecret: 'csec' }),
          getOwnerEmail: () => '',
          createScopedClient: createScopedMock({
            user: { id: 'u1', email: 'owner@gmail.com' },
            refreshToken: 'rt-1',
          }),
          fetchImpl: vi.fn().mockRejectedValue(new Error('Network down')) as unknown as typeof fetch,
        }
      );
      expect(outcome).toEqual({
        ok: false,
        status: 502,
        error: 'Network down',
      });
    });

    it('returns 200 with fresh access token on valid request', async () => {
      const outcome = await refreshGoogleAccessToken(
        { authHeader: 'Bearer valid-jwt' },
        {
          getServerEnv: () => ({ clientId: 'cid', clientSecret: 'csec' }),
          getOwnerEmail: () => 'owner@gmail.com',
          createScopedClient: createScopedMock({
            user: { id: 'u1', email: 'owner@gmail.com' },
            refreshToken: 'rt-1',
          }),
          fetchImpl: vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
              access_token: 'ya29.new-token',
              expires_in: 3600,
              token_type: 'Bearer',
            }),
          }) as unknown as typeof fetch,
        }
      );

      expect(outcome).toEqual({
        ok: true,
        status: 200,
        data: {
          accessToken: 'ya29.new-token',
          expiresIn: 3600,
          tokenType: 'Bearer',
        },
      });
    });
  });
});

