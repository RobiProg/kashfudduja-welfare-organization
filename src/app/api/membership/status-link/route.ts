import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashSecureToken } from '@/lib/utils';
import { sendStatusLinkEmail } from '@/lib/email';

const schema = z.object({ email: z.string().email().toLowerCase() });

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json();
    const { email } = schema.parse(body);

    const application = await prisma.membershipApplication.findFirst({
      where: { email },
      orderBy: { createdAt: 'desc' },
    });

    if (!application) {
      return NextResponse.json({ success: true });
    }

    const token = crypto.randomUUID();
    const tokenHash = hashSecureToken(token);

    await prisma.membershipApplication.update({
      where: { id: application.id },
      data: { statusTokenHash: tokenHash },
    });

    await sendStatusLinkEmail(email, token);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}