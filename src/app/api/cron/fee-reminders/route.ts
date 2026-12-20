import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyCronSecret } from '@/lib/cron';
import { sendMembershipFeeReminderEmail } from '@/lib/email';

async function handleFeeReminders(req: NextRequest): Promise<NextResponse> {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const unpaidMembers = await prisma.memberProfile.findMany({
      where: {
        status: 'ACTIVE',
        membershipFeeTxId: null,
      },
      take: 50,
      include: {
        user: { select: { email: true, name: true } },
      },
    });

    let sentCount = 0;
    for (const m of unpaidMembers) {
      if (!m.user.email) continue;
      const ok = await sendMembershipFeeReminderEmail(m.user.email, m.user.name || 'Member');
      if (ok) sentCount++;
    }

    return NextResponse.json({
      eligible: unpaidMembers.length,
      sent: sentCount,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Cron failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handleFeeReminders(req);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handleFeeReminders(req);
}
