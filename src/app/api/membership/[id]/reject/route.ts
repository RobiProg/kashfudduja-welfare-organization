import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { rejectMembershipApplication } from '@/lib/finance';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { sendApplicationRejectedEmail } from '@/lib/email';
import { z } from 'zod';

const schema = z.object({ reason: z.string().min(1) });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (session.user.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id } = await params;

    const body = await req.json();
    const { reason } = schema.parse(body);

    const result = await rejectMembershipApplication(id, reason, session.user.id);

    await createAuditLog({
      userId: session.user.id,
      action: AuditActions.APPLICATION_REJECT,
      entityType: 'MembershipApplication',
      entityId: id,
      newData: { reason },
    });

    await sendApplicationRejectedEmail(result.email, result.fullName, reason);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}