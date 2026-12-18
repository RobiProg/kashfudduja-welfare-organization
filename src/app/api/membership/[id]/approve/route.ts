import { NextRequest, NextResponse } from 'next/server';
import { approveMembershipApplication } from '@/lib/finance';
import { createAuditLog, AuditActions } from '@/lib/audit';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  try {
    const { id } = await params;
    const sessionUser = (req as any).user;
    if (!sessionUser?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const result = await approveMembershipApplication(id, sessionUser.id);

    await createAuditLog({
      userId: sessionUser.id,
      action: AuditActions.APPLICATION_APPROVE,
      entityType: 'MembershipApplication',
      entityId: id,
      newData: { memberUserId: result.userId },
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}