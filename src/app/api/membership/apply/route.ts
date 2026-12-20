import { NextRequest, NextResponse } from 'next/server';
import { membershipApplicationSchema } from '@/lib/validations';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { prisma } from '@/lib/prisma';
import { sendApplicationConfirmationEmail } from '@/lib/email';
import { hashSecureToken } from '@/lib/utils';
import { checkRateLimit, applicationRatelimit, getClientIdentifier } from '@/lib/ratelimit';
import { verifyTurnstileToken } from '@/lib/turnstile';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const identifier = getClientIdentifier(req);
    const rate = await checkRateLimit(applicationRatelimit, `application:${identifier}`);
    if (!rate.success) {
      return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 });
    }

    const body = await req.json();
    const { turnstileToken, ...applicationData } = membershipApplicationSchema.parse(body);

    const turnstile = await verifyTurnstileToken(turnstileToken, identifier);
    if (!turnstile.success) {
      return NextResponse.json(
        { error: 'Human verification failed. Please complete the verification challenge.' },
        { status: 400 }
      );
    }

    const validated = applicationData;

    const existingUser = await prisma.user.findUnique({
      where: { email: validated.email.toLowerCase() },
      select: { id: true },
    });
    if (existingUser) {
      return NextResponse.json({ error: 'An account already exists with this email. Please log in instead.' }, { status: 409 });
    }

    const existingApplication = await prisma.membershipApplication.findFirst({
      where: {
        email: validated.email.toLowerCase(),
        status: { in: ['PENDING', 'APPROVED'] },
      },
    });
    if (existingApplication) {
      return NextResponse.json({ error: 'An active application already exists for this email.' }, { status: 409 });
    }

    const statusToken = crypto.randomUUID();
    const statusTokenHash = hashSecureToken(statusToken);

    const application = await prisma.membershipApplication.create({
      data: {
        ...validated,
        email: validated.email.toLowerCase(),
        statusTokenHash,
      },
    });

    await createAuditLog({
      action: AuditActions.APPLICATION_SUBMIT,
      entityType: 'MembershipApplication',
      entityId: application.id,
      newData: { email: validated.email },
    });

    await sendApplicationConfirmationEmail(validated.email.toLowerCase(), statusToken);

    return NextResponse.json({ success: true, applicationId: application.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Submission failed' }, { status: 400 });
  }
}