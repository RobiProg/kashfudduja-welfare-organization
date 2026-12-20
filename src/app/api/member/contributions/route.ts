import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  getDhakaMonthStart,
  getDhakaToday,
  getDhakaYear,
  parseDhakaMonth,
} from '@/lib/dates';
import {
  getFeeAmount,
  getMonthlyFeeDue,
  getMonthlyPaidAmount,
  isMemberActiveForMonth,
} from '@/lib/finance';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { memberProfile: true },
    });

    if (!user?.memberProfile) {
      return NextResponse.json({ error: 'Member profile not found' }, { status: 404 });
    }

    const today = getDhakaToday();
    const currentYear = getDhakaYear(today);
    const currentMonth = getDhakaMonthStart(today);
    const yearParam = req.nextUrl.searchParams.get('year');
    const selectedYear = yearParam ? parseInt(yearParam, 10) : currentYear;

    if (Number.isNaN(selectedYear) || selectedYear < 2000 || selectedYear > 2100) {
      return NextResponse.json({ error: 'Invalid year' }, { status: 400 });
    }

    const membershipFeeAmount = await getFeeAmount('MEMBERSHIP_FEE', today);
    const startMonth = user.memberProfile.contributionStartMonth;

    // Build all 12 months of the selected year
    const months = [];
    for (let m = 0; m < 12; m++) {
      const monthKey = `${selectedYear}-${String(m + 1).padStart(2, '0')}`;
      const monthDate = parseDhakaMonth(monthKey);
      const label = `${MONTH_NAMES[m]} ${selectedYear}`;

      const isPreJoin = monthDate.getTime() < startMonth.getTime();
      if (isPreJoin) {
        months.push({
          month: monthKey,
          label,
          feeDue: 0,
          paid: 0,
          remaining: 0,
          status: 'PRE_JOIN' as const,
          selectable: false,
        });
        continue;
      }

      const active = await isMemberActiveForMonth(user.id, monthDate);
      const feeDue = active ? await getMonthlyFeeDue(user.id, monthDate) : 0;
      const paid = await getMonthlyPaidAmount(user.id, monthDate);
      const remaining = Math.max(0, feeDue - paid);

      let status: 'PAID' | 'PARTIAL' | 'DUE' | 'UPCOMING' | 'INACTIVE' = 'DUE';
      if (!active) {
        status = 'INACTIVE';
      } else if (feeDue > 0 && paid >= feeDue) {
        status = 'PAID';
      } else if (paid > 0) {
        status = 'PARTIAL';
      } else if (monthDate.getTime() > currentMonth.getTime()) {
        status = 'UPCOMING';
      } else {
        status = 'DUE';
      }

      months.push({
        month: monthKey,
        label,
        feeDue,
        paid,
        remaining,
        status,
        selectable: active && remaining > 0,
      });
    }

    const [activeFunds, payments] = await Promise.all([
      prisma.fund.findMany({
        where: { status: 'ACTIVE' },
        orderBy: [{ isSystem: 'desc' }, { createdAt: 'desc' }],
        select: { id: true, name: true, type: true },
      }),
      prisma.transaction.findMany({
        where: {
          memberUserId: user.id,
          kind: { in: ['MONTHLY_CONTRIBUTION', 'MEMBERSHIP_FEE', 'DONATION'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
        select: {
          id: true,
          receiptNo: true,
          kind: true,
          status: true,
          method: true,
          amount: true,
          occurredOn: true,
          note: true,
        },
      }),
    ]);

    return NextResponse.json({
      memberStatus: user.memberProfile.status,
      membershipFeePaid: Boolean(user.memberProfile.membershipFeeTxId),
      membershipFeeAmount,
      currentYear,
      selectedYear,
      activeFunds,
      months,
      payments: payments.map((p) => ({
        ...p,
        amount: Number(p.amount),
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load contributions' },
      { status: 500 }
    );
  }
}
