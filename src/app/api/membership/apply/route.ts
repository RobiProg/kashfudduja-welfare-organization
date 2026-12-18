import { NextRequest, NextResponse } from 'next/server';
import { approveMembershipApplication, rejectMembershipApplication } from '@/lib/finance';
import { membershipApplicationSchema } from '@/lib/validations';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { prisma } from '@/lib/prisma';
import { sendApplicationConfirmationEmail } from '@/lib/email';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json();
    const validated = membershipApplicationSchema.parse(body);

    const application = await prisma.membershipApplication.create({
      data: {
        ...validated,
        statusTokenHash: crypto.randomUUID(),
      },
    });

    await createAuditLog({
      action: AuditActions.APPLICATION_SUBMIT,
      entityType: 'MembershipApplication',
      entityId: application.id,
      newData: { email: validated.email },
    });

    await sendApplicationConfirmationEmail(validated.email, application.statusTokenHash);

    return NextResponse.json({ success: true, applicationId: application.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Submission failed' }, { status: 400 });
  }
}