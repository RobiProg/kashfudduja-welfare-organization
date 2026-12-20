import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseDhakaDate } from '@/lib/dates';
import { closeTemporaryFund } from '@/lib/finance';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { fundUpdateSchema } from '@/lib/validations';

export async function PATCH(
  req: NextRequest,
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
    const body = await req.json();

    const existing = await prisma.fund.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Fund not found' }, { status: 404 });
    }

    if (body?.action === 'CLOSE') {
      if (existing.isSystem || existing.type !== 'TEMPORARY') {
        return NextResponse.json({ error: 'System funds cannot be closed' }, { status: 400 });
      }
      const result = await closeTemporaryFund(id, session.user.id);
      if (!result.success) {
        return NextResponse.json({ error: result.error || 'Failed to close fund' }, { status: 400 });
      }
      await createAuditLog({
        userId: session.user.id,
        action: AuditActions.FUND_CLOSE,
        entityType: 'Fund',
        entityId: id,
      });
      return NextResponse.json({ success: true });
    }

    if (body?.action === 'REOPEN') {
      if (existing.type !== 'TEMPORARY') {
        return NextResponse.json({ error: 'Only temporary funds can be reopened' }, { status: 400 });
      }
      await prisma.fund.update({
        where: { id },
        data: { status: 'ACTIVE', closedAt: null },
      });
      await createAuditLog({
        userId: session.user.id,
        action: AuditActions.FUND_REOPEN,
        entityType: 'Fund',
        entityId: id,
      });
      return NextResponse.json({ success: true });
    }

    const validated = fundUpdateSchema.parse(body);
    const updated = await prisma.fund.update({
      where: { id },
      data: {
        ...(validated.name !== undefined ? { name: validated.name } : {}),
        ...(validated.description !== undefined ? { description: validated.description } : {}),
        ...(validated.targetAmount !== undefined ? { targetAmount: validated.targetAmount } : {}),
        ...(validated.endDate !== undefined ? { endDate: parseDhakaDate(validated.endDate) } : {}),
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: AuditActions.FUND_UPDATE,
      entityType: 'Fund',
      entityId: id,
      oldData: { name: existing.name, description: existing.description },
      newData: validated,
    });

    return NextResponse.json({
      ...updated,
      targetAmount: updated.targetAmount ? Number(updated.targetAmount) : null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update fund' },
      { status: 400 }
    );
  }
}
