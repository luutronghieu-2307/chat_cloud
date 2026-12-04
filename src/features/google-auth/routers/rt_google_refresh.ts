import { NextResponse, type NextRequest } from 'next/server';
import { HEALTH_SERVICE_NAME } from '../config/cfg_google_oauth';
import type { HealthCheckResponse } from '../models/mdl_google_oauth';
import { refreshGoogleAccessToken } from '../services/sv_google_oauth';

/**
 * Handles POST /api/google/refresh by exchanging the authenticated user's
 * stored Google refresh token for a fresh access token.
 */
export async function handleGoogleRefreshPost(
  request: NextRequest
): Promise<NextResponse> {
  const authHeader = request.headers.get('authorization');
  const outcome = await refreshGoogleAccessToken({ authHeader });

  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error },
      {
        status: outcome.status,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }

  return NextResponse.json(outcome.data, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}

/**
 * Handles GET /api/health for Docker and uptime health checks.
 */
export function handleHealthGet(): NextResponse<HealthCheckResponse> {
  return NextResponse.json(
    {
      status: 'ok',
      service: HEALTH_SERVICE_NAME,
    },
    { status: 200 }
  );
}

