import { NextRequest, NextResponse } from 'next/server';
import { rejectMembershipApplication } from '@/lib/finance';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { z } from 'zod';

const schema = z.object({ reason: z.string().min(1) });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  try {
    const { id } = await params;
    const sessionUser = (req as any).user;
    if (!sessionUser?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { reason } = schema.parse(body);

    await rejectMembershipApplication(id, reason, sessionUser.id);

    await createAuditLog({
      userId: sessionUser.id,
      action: AuditActions.APPLICATION_REJECT,
      entityType: 'MembershipApplication',
      entityId: id,
      newData: { reason },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}