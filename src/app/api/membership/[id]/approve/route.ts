import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { approveMembershipApplication } from '@/lib/finance';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { sendApplicationApprovedEmail, appUrl } from '@/lib/email';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (session.user.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id } = await params;

    const result = await approveMembershipApplication(id, session.user.id);

    await createAuditLog({
      userId: session.user.id,
      action: AuditActions.APPLICATION_APPROVE,
      entityType: 'MembershipApplication',
      entityId: id,
      newData: { memberUserId: result.userId },
    });

    const emailSent = await sendApplicationApprovedEmail(result.email, result.fullName, result.inviteToken);
    const setPasswordUrl = `${appUrl}/set-password/${result.inviteToken}`;

    return NextResponse.json({
      success: true,
      memberId: result.memberId,
      userId: result.userId,
      emailSent,
      setPasswordUrl,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}