import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  handleGoogleRefreshPost,
  handleHealthGet,
} from '@/features/google-auth';
import * as oauthService from '@/features/google-auth/services/sv_google_oauth';

describe('rt_google_refresh', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 200 health status from handleHealthGet', async () => {
    const res = handleHealthGet();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      status: 'ok',
      service: 'personal-cloud-chat',
    });
  });

  it('returns 200 JSON with Cache-Control no-store on refresh success', async () => {
    vi.spyOn(oauthService, 'refreshGoogleAccessToken').mockResolvedValue({
      ok: true,
      status: 200,
      data: { accessToken: 'ya29.ok', expiresIn: 3600, tokenType: 'Bearer' },
    });

    const req = new NextRequest('http://localhost:3000/api/google/refresh', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-1' },
    });

    const res = await handleGoogleRefreshPost(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    await expect(res.json()).resolves.toEqual({
      accessToken: 'ya29.ok',
      expiresIn: 3600,
      tokenType: 'Bearer',
    });
  });

  it('returns error status and Cache-Control no-store on failure', async () => {
    vi.spyOn(oauthService, 'refreshGoogleAccessToken').mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Unauthorized',
    });

    const req = new NextRequest('http://localhost:3000/api/google/refresh', {
      method: 'POST',
    });

    const res = await handleGoogleRefreshPost(req);
    expect(res.status).toBe(401);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    await expect(res.json()).resolves.toEqual({ error: 'Unauthorized' });
  });
});

