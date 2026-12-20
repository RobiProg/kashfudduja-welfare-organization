import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getDhakaMonthStart, getDhakaToday } from '@/lib/dates';
import { getFeeAmount, getMemberMonthlySummary } from '@/lib/finance';

export async function GET(): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { memberProfile: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const today = getDhakaToday();
    const currentMonth = getDhakaMonthStart(today);
    const membershipFeeAmount = await getFeeAmount('MEMBERSHIP_FEE', today);

    let monthlySummary: { month: string; feeDue: number; paid: number; status: 'PAID' | 'PARTIAL' | 'DUE' }[] = [];
    if (user.memberProfile) {
      const startMonth =
        user.memberProfile.contributionStartMonth > currentMonth
          ? currentMonth
          : user.memberProfile.contributionStartMonth;
      monthlySummary = await getMemberMonthlySummary(user.id, startMonth, currentMonth);
    }

    const totalPaid = monthlySummary.reduce((sum, item) => sum + item.paid, 0);
    const dueMonths = monthlySummary.filter((item) => item.status !== 'PAID');
    const totalDue = dueMonths.reduce((sum, item) => sum + Math.max(0, item.feeDue - item.paid), 0);

    const recentTransactions = await prisma.transaction.findMany({
      where: {
        memberUserId: user.id,
        status: { in: ['COMPLETED', 'PENDING', 'REVERSED'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        fund: { select: { name: true } },
      },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      profile: user.memberProfile
        ? {
            id: user.memberProfile.id,
            memberId: user.memberProfile.memberId,
            status: user.memberProfile.status,
            joinDate: user.memberProfile.joinDate,
            contributionStartMonth: user.memberProfile.contributionStartMonth,
            membershipFeePaid: Boolean(user.memberProfile.membershipFeeTxId),
            membershipFeeAmount,
          }
        : null,
      stats: {
        totalPaid,
        dueMonthsCount: dueMonths.length,
        totalDue,
      },
      recentTransactions: recentTransactions.map((tx) => ({
        id: tx.id,
        receiptNo: tx.receiptNo,
        kind: tx.kind,
        status: tx.status,
        method: tx.method,
        amount: Number(tx.amount),
        fundName: tx.fund.name,
        occurredOn: tx.occurredOn,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load dashboard' },
      { status: 500 }
    );
  }
}
