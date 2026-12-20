import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatDhakaMonth, getDhakaYear } from '@/lib/dates';

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const yearParam = req.nextUrl.searchParams.get('year');
    const fundId = req.nextUrl.searchParams.get('fundId');
    const year = yearParam ? parseInt(yearParam, 10) : getDhakaYear();

    if (Number.isNaN(year) || year < 2000 || year > 2100) {
      return NextResponse.json({ error: 'Invalid year' }, { status: 400 });
    }

    const startDate = new Date(Date.UTC(year, 0, 1));
    const endDate = new Date(Date.UTC(year + 1, 0, 1));

    const [funds, entries] = await Promise.all([
      prisma.fund.findMany({
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
        select: { id: true, name: true, type: true, status: true },
      }),
      prisma.ledgerEntry.findMany({
        where: {
          entryDate: { gte: startDate, lt: endDate },
          ...(fundId && fundId !== 'ALL' ? { fundId } : {}),
        },
        select: {
          direction: true,
          amount: true,
          entryDate: true,
        },
      }),
    ]);

    const monthlyMap = new Map<string, { revenue: number; expense: number }>();
    for (let m = 0; m < 12; m++) {
      const key = `${year}-${String(m + 1).padStart(2, '0')}`;
      monthlyMap.set(key, { revenue: 0, expense: 0 });
    }

    for (const entry of entries) {
      const key = formatDhakaMonth(entry.entryDate);
      const bucket = monthlyMap.get(key);
      if (!bucket) continue;
      const amt = Number(entry.amount);
      if (entry.direction === 'CREDIT') {
        bucket.revenue += amt;
      } else {
        bucket.expense += amt;
      }
    }

    const months = Array.from(monthlyMap.entries()).map(([month, vals]) => ({
      month,
      revenue: vals.revenue,
      expense: vals.expense,
      net: vals.revenue - vals.expense,
    }));

    const totalRevenue = months.reduce((s, m) => s + m.revenue, 0);
    const totalExpense = months.reduce((s, m) => s + m.expense, 0);

    return NextResponse.json({
      year,
      funds,
      months,
      totalRevenue,
      totalExpense,
      totalNet: totalRevenue - totalExpense,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load ledger' },
      { status: 500 }
    );
  }
}
