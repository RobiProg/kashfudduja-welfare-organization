import { NextRequest, NextResponse } from 'next/server';
import { feeSettingSchema } from '@/lib/validations';
import { prisma } from '@/lib/prisma';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { auth } from '@/lib/auth';
import { parseDhakaDate } from '@/lib/dates';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const validated = feeSettingSchema.partial().parse(body);

    const existing = await prisma.feeSetting.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const feeSetting = await prisma.feeSetting.update({
      where: { id },
      data: {
        ...(validated.kind !== undefined ? { kind: validated.kind } : {}),
        ...(validated.amount !== undefined ? { amount: validated.amount } : {}),
        ...(validated.effectiveFrom !== undefined
          ? { effectiveFrom: parseDhakaDate(validated.effectiveFrom) }
          : {}),
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: AuditActions.FEE_SETTING_UPDATE,
      entityType: 'FeeSetting',
      entityId: id,
      oldData: existing,
      newData: validated,
    });

    return NextResponse.json(feeSetting);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await prisma.feeSetting.delete({ where: { id } });

    await createAuditLog({
      userId: session.user.id,
      action: 'FEE_SETTING_DELETE',
      entityType: 'FeeSetting',
      entityId: id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}