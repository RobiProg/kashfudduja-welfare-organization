import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { auth } from '@/lib/auth';
import { uploadTokenSchema } from '@/lib/validations';
import { uploadRatelimit, checkRateLimit, getClientIdentifier } from '@/lib/ratelimit';
import { verifyTurnstileToken } from '@/lib/turnstile';

const UPLOAD_TOKEN_SECRET = process.env.UPLOAD_TOKEN_SECRET;

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json().catch(() => null);
    const validated = uploadTokenSchema.parse(body ?? { type: 'applicant' });

    const identifier = getClientIdentifier(req);
    const rate = await checkRateLimit(uploadRatelimit, `token:${identifier}`);
    if (!rate.success) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    if (!UPLOAD_TOKEN_SECRET) {
      return NextResponse.json({ error: 'Upload service not configured' }, { status: 500 });
    }

    if (validated.type === 'cms' || validated.type === 'attachment') {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      if (session.user.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    } else {
      // Public applicant upload token: protect with Turnstile
      const turnstile = await verifyTurnstileToken(validated.turnstileToken, identifier);
      if (!turnstile.success) {
        return NextResponse.json(
          { error: 'Human verification failed. Please complete the verification challenge.' },
          { status: 400 }
        );
      }
    }

    const maxFiles = validated.maxFiles ?? (validated.type === 'applicant' ? 2 : 5);
    const maxSizeMB = validated.maxSizeMB ?? (validated.type === 'applicant' ? 5 : 10);

    const token = jwt.sign(
      {
        type: validated.type,
        maxFiles,
        maxSizeMB,
        iat: Math.floor(Date.now() / 1000),
      },
      UPLOAD_TOKEN_SECRET,
      { expiresIn: '30m' }
    );

    return NextResponse.json({ token, expiresIn: 1800, maxFiles, maxSizeMB });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}
