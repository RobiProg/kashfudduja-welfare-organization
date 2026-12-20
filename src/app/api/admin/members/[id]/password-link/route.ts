import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { hashSecureToken } from '@/lib/utils';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { appUrl, sendApplicationApprovedEmail, sendEmail } from '@/lib/email';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const profile = await prisma.memberProfile.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, name: true, passwordHash: true } },
      },
    });

    if (!profile) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 });
    }

    const purpose = profile.user.passwordHash ? 'RESET' : 'INVITE';
    const token = crypto.randomUUID();
    const tokenHash = hashSecureToken(token);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    await prisma.passwordToken.create({
      data: {
        userId: profile.user.id,
        tokenHash,
        purpose,
        expiresAt,
      },
    });

    const setPasswordUrl = `${appUrl}/set-password/${token}`;
    let emailSent = false;

    if (purpose === 'INVITE') {
      emailSent = await sendApplicationApprovedEmail(
        profile.user.email,
        profile.user.name || 'Member',
        token
      );
    } else {
      emailSent = await sendEmail({
        to: profile.user.email,
        subject: 'Password Reset - Kashfudduja Welfare Organization',
        html: `
          <h2>Password Reset</h2>
          <p>An administrator generated a password reset link for your account.</p>
          <p>Set your new password here: <a href="${setPasswordUrl}">${setPasswordUrl}</a></p>
          <p>This link expires in 48 hours.</p>
        `,
      });
      if (!emailSent && process.env.NODE_ENV !== 'production') {
        console.info(`[DEV PASSWORD RESET LINK] (${profile.user.email}): ${setPasswordUrl}`);
      }
    }

    await createAuditLog({
      userId: session.user.id,
      action: purpose === 'INVITE' ? AuditActions.INVITE_SENT : AuditActions.PASSWORD_RESET,
      entityType: 'User',
      entityId: profile.user.id,
      newData: { emailSent, purpose },
    });

    return NextResponse.json({
      success: true,
      purpose,
      emailSent,
      setPasswordUrl,
      email: profile.user.email,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate password link' },
      { status: 400 }
    );
  }
}
