import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyCronSecret } from '@/lib/cron';
import { sendPaymentReceiptEmail } from '@/lib/email';

async function handleReceiptRetry(req: NextRequest): Promise<NextResponse> {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const pendingReceipts = await prisma.transaction.findMany({
      where: {
        status: 'COMPLETED',
        kind: { in: ['DONATION', 'MONTHLY_CONTRIBUTION', 'MEMBERSHIP_FEE'] },
        receiptEmailedAt: null,
        receiptNo: { not: null },
      },
      take: 25,
      orderBy: { createdAt: 'asc' },
      include: {
        member: { select: { email: true } },
      },
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    let sentCount = 0;
    let skippedCount = 0;

    for (const tx of pendingReceipts) {
      const recipientEmail = tx.donorEmail || tx.member?.email;
      if (!recipientEmail || !tx.receiptNo) {
        skippedCount++;
        continue;
      }

      const sent = await sendPaymentReceiptEmail(
        recipientEmail,
        tx.receiptNo,
        Number(tx.amount),
        tx.kind,
        `${baseUrl}/api/receipts/${tx.id}`
      );

      if (sent) {
        await prisma.transaction.update({
          where: { id: tx.id },
          data: { receiptEmailedAt: new Date() },
        });
        sentCount++;
      } else {
        skippedCount++;
      }
    }

    return NextResponse.json({
      processed: pendingReceipts.length,
      sent: sentCount,
      skipped: skippedCount,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Cron failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  return handleReceiptRetry(req);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  return handleReceiptRetry(req);
}
