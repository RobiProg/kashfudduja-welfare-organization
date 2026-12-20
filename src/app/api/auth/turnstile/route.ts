import { NextResponse } from 'next/server';

export async function GET(): Promise<NextResponse> {
  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
    process.env.TURNSTILE_SITE_KEY ||
    null;

  return NextResponse.json({
    enabled: Boolean(siteKey),
    siteKey,
  });
}
