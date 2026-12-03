/**
 * Per-client rate limiting for routes that call paid Google Maps APIs.
 *
 * Uses the Cloudflare Workers Rate Limiting binding (API_RATE_LIMITER in
 * wrangler.jsonc). When the binding is unavailable (e.g. plain `next start`)
 * requests are allowed through.
 */

import { NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';

function getLimiter(): RateLimit | undefined {
  try {
    return getCloudflareContext().env.API_RATE_LIMITER;
  } catch {
    return undefined;
  }
}

/**
 * Returns a 429 response if the caller is over the limit, otherwise null.
 * `bucket` separates limits for different kinds of requests.
 */
export async function rateLimit(
  request: Request,
  bucket: string
): Promise<NextResponse | null> {
  const limiter = getLimiter();
  if (!limiter) return null;

  // No accounts in this app, so the client IP is the only available identity.
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  const { success } = await limiter.limit({ key: `${bucket}:${ip}` });
  if (success) return null;

  return NextResponse.json(
    { error: 'Too many requests. Please wait a minute and try again.' },
    { status: 429, headers: { 'Retry-After': '60' } }
  );
}
