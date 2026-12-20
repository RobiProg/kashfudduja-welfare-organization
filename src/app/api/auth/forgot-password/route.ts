import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashSecureToken } from '@/lib/utils';
import { forgotPasswordSchema } from '@/lib/validations';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { sendEmail, appUrl } from '@/lib/email';
import { checkRateLimit, loginRatelimit, getClientIdentifier } from '@/lib/ratelimit';
import { verifyTurnstileToken } from '@/lib/turnstile';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const identifier = getClientIdentifier(req);
    const rate = await checkRateLimit(loginRatelimit, `fpw:${identifier}`);
    if (!rate.success) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const body = await req.json();
    const validated = forgotPasswordSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json({ error: 'Invalid email' }, { status: 400 });
    }

    const { email, turnstileToken } = validated.data;

    const turnstile = await verifyTurnstileToken(turnstileToken, identifier);
    if (!turnstile.success) {
      return NextResponse.json(
        { error: 'Human verification failed. Please complete the verification challenge.' },
        { status: 400 }
      );
    }

    const lowerEmail = email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: lowerEmail },
    });

    if (!user) {
      // Always respond success to avoid email enumeration
      return NextResponse.json({ success: true });
    }

    // Create RESET password token (1 hour expiry)
    const token = crypto.randomUUID();
    const tokenHash = hashSecureToken(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.passwordToken.create({
      data: {
        userId: user.id,
        tokenHash,
        purpose: 'RESET',
        expiresAt,
      },
    });

    const resetLink = `${appUrl}/set-password/${token}`;

    const sent = await sendEmail({
      to: lowerEmail,
      subject: 'Password Reset - Kashfudduja Welfare Organization',
      html: `
        <h2>Password Reset</h2>
        <p>You have requested a password reset for your Kashfudduja Welfare Organization account.</p>
        <p>Please set your password here: <a href="${resetLink}">${resetLink}</a></p>
        <p>This link expires in 1 hour.</p>
        <p>If you did not request this, please ignore this email.</p>
      `,
    });

    if (!sent && process.env.NODE_ENV !== 'production') {
      console.info(`[DEV PASSWORD RESET LINK] (${lowerEmail}): ${resetLink}`);
    }

    await createAuditLog({
      userId: user.id,
      action: AuditActions.PASSWORD_RESET,
      entityType: 'User',
      entityId: user.id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}