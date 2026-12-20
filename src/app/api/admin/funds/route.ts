import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseDhakaDate } from '@/lib/dates';
import { getFundBalance } from '@/lib/finance';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { fundCreateSchema } from '@/lib/validations';

export async function GET(): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const funds = await prisma.fund.findMany({
      orderBy: [{ isSystem: 'desc' }, { createdAt: 'desc' }],
    });

    const withBalances = await Promise.all(
      funds.map(async (f) => ({
        ...f,
        targetAmount: f.targetAmount ? Number(f.targetAmount) : null,
        balance: await getFundBalance(f.id),
      }))
    );

    return NextResponse.json(withBalances);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load funds' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const validated = fundCreateSchema.parse(body);

    const existing = await prisma.fund.findUnique({ where: { slug: validated.slug } });
    if (existing) {
      return NextResponse.json({ error: 'Fund slug already exists' }, { status: 409 });
    }

    const fund = await prisma.fund.create({
      data: {
        name: validated.name,
        slug: validated.slug,
        type: validated.type,
        description: validated.description || null,
        targetAmount: validated.targetAmount ?? null,
        startDate: parseDhakaDate(validated.startDate),
        endDate: validated.endDate ? parseDhakaDate(validated.endDate) : null,
      },
    });

    await createAuditLog({
      userId: session.user.id,
      action: AuditActions.FUND_CREATE,
      entityType: 'Fund',
      entityId: fund.id,
      newData: validated,
    });

    return NextResponse.json({
      ...fund,
      targetAmount: fund.targetAmount ? Number(fund.targetAmount) : null,
      balance: 0,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create fund' },
      { status: 400 }
    );
  }
}
