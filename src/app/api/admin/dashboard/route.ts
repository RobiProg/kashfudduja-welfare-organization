import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatDhakaMonth, getDhakaYear } from '@/lib/dates';
import { getFundBalance, getGeneralFundId, getZakatFundId } from '@/lib/finance';

export async function GET(): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const currentYear = getDhakaYear();
    const yearStart = new Date(Date.UTC(currentYear, 0, 1));
    const yearEnd = new Date(Date.UTC(currentYear + 1, 0, 1));

    const [
      totalMembers,
      activeMembers,
      pendingApplications,
      tempFundsCount,
      generalFundId,
      zakatFundId,
      recentTransactions,
      yearLedgerEntries,
    ] = await Promise.all([
      prisma.memberProfile.count(),
      prisma.memberProfile.count({ where: { status: 'ACTIVE' } }),
      prisma.membershipApplication.count({ where: { status: 'PENDING' } }),
      prisma.fund.count({ where: { type: 'TEMPORARY', status: 'ACTIVE' } }),
      getGeneralFundId().catch(() => null),
      getZakatFundId().catch(() => null),
      prisma.transaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          fund: { select: { name: true, type: true } },
          member: { select: { name: true, email: true } },
        },
      }),
      prisma.ledgerEntry.findMany({
        where: { entryDate: { gte: yearStart, lt: yearEnd } },
        select: { direction: true, amount: true, entryDate: true },
      }),
    ]);

    const monthlyMap = new Map<string, { revenue: number; expense: number }>();
    for (let m = 0; m < 12; m++) {
      monthlyMap.set(`${currentYear}-${String(m + 1).padStart(2, '0')}`, { revenue: 0, expense: 0 });
    }
    for (const entry of yearLedgerEntries) {
      const bucket = monthlyMap.get(formatDhakaMonth(entry.entryDate));
      if (!bucket) continue;
      if (entry.direction === 'CREDIT') bucket.revenue += Number(entry.amount);
      else bucket.expense += Number(entry.amount);
    }
    const monthlySeries = Array.from(monthlyMap.entries()).map(([month, vals]) => ({
      month,
      revenue: vals.revenue,
      expense: vals.expense,
    }));

    const [generalFundBalance, zakatFundBalance] = await Promise.all([
      generalFundId ? getFundBalance(generalFundId) : Promise.resolve(0),
      zakatFundId ? getFundBalance(zakatFundId) : Promise.resolve(0),
    ]);

    return NextResponse.json({
      totalMembers,
      activeMembers,
      pendingApplications,
      tempFundsCount,
      generalFundBalance,
      zakatFundBalance,
      currentYear,
      monthlySeries,
      recentTransactions: recentTransactions.map((tx) => ({
        id: tx.id,
        receiptNo: tx.receiptNo,
        kind: tx.kind,
        status: tx.status,
        method: tx.method,
        amount: Number(tx.amount),
        fundName: tx.fund.name,
        memberName: tx.member?.name || tx.donorName || tx.counterpartyName || '-',
        occurredOn: tx.occurredOn,
        createdAt: tx.createdAt,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load admin dashboard' },
      { status: 500 }
    );
  }
}
