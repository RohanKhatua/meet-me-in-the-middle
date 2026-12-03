/**
 * Place Photo Proxy
 *
 * GET /api/photo?ref=<photo_reference>&w=<maxWidth>
 *
 * Fetches a Google Places photo server-side so the API key is never embedded
 * in image URLs sent to the browser. Responses are cached by the browser.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerMapsKey } from '@/lib/google-maps';
import { rateLimit } from '@/lib/rateLimit';

const PHOTO_REF_PATTERN = /^[A-Za-z0-9_-]{10,2000}$/;
const MIN_WIDTH = 100;
const MAX_WIDTH = 1600;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const ref = searchParams.get('ref') ?? '';
  const width = Number.parseInt(searchParams.get('w') ?? '400', 10);

  if (!PHOTO_REF_PATTERN.test(ref) || !Number.isFinite(width)) {
    return NextResponse.json({ error: 'Invalid photo reference' }, { status: 400 });
  }

  const limited = await rateLimit(request, 'photo');
  if (limited) return limited;

  try {
    const url = new URL('https://maps.googleapis.com/maps/api/place/photo');
    url.searchParams.set('photo_reference', ref);
    url.searchParams.set('maxwidth', String(Math.min(Math.max(width, MIN_WIDTH), MAX_WIDTH)));
    url.searchParams.set('key', getServerMapsKey());

    // Google redirects to the image on googleusercontent.com; fetch follows it.
    const upstream = await fetch(url.toString());
    const contentType = upstream.headers.get('content-type') ?? '';

    if (!upstream.ok || !contentType.startsWith('image/')) {
      return NextResponse.json({ error: 'Photo not available' }, { status: 404 });
    }

    return new NextResponse(upstream.body, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });
  } catch (error) {
    console.error('Error fetching place photo:', error);
    return NextResponse.json({ error: 'Failed to fetch photo' }, { status: 502 });
  }
}
