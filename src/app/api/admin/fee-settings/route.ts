import { NextRequest, NextResponse } from 'next/server';
import { feeSettingSchema } from '@/lib/validations';
import { prisma } from '@/lib/prisma';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { auth } from '@/lib/auth';
import { parseDhakaDate } from '@/lib/dates';

export async function GET(): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const feeSettings = await prisma.feeSetting.findMany({
      orderBy: [{ kind: 'asc' }, { effectiveFrom: 'desc' }],
    });

    return NextResponse.json(feeSettings);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const validated = feeSettingSchema.parse(body);

    const feeSetting = await prisma.feeSetting.create({
      data: {
        kind: validated.kind,
        amount: validated.amount,
        effectiveFrom: parseDhakaDate(validated.effectiveFrom),
        createdById: session.user.id,
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: AuditActions.FEE_SETTING_CREATE,
      entityType: 'FeeSetting',
      entityId: feeSetting.id,
      newData: validated,
    });

    return NextResponse.json(feeSetting);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}