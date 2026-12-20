import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { changeMemberStatus } from '@/lib/finance';
import { parseDhakaDate } from '@/lib/dates';
import { createAuditLog } from '@/lib/audit';
import { z } from 'zod';

const schema = z.object({
  status: z.enum(['SUSPENDED', 'RESIGNED', 'ACTIVE']),
  reason: z.string().min(5).max(500),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (session.user.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id } = await params;

    const body = await req.json();
    const { success, data } = schema.safeParse(body);
    if (!success) {
      return NextResponse.json({ error: 'Invalid data' }, { status: 400 });
    }

    const { status, reason, effectiveFrom } = data;

    await changeMemberStatus(id, status, reason, parseDhakaDate(effectiveFrom), session.user.id);

    const action = status === 'SUSPENDED'
      ? 'MEMBER_SUSPEND'
      : status === 'RESIGNED'
        ? 'MEMBER_RESIGN'
        : 'MEMBER_REINSTATE';

    await createAuditLog({
      userId: session.user.id,
      action,
      entityType: 'MemberProfile',
      entityId: id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}