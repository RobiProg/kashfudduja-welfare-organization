import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { finalizeOnlinePayment } from '@/lib/finance';
import { sendPaymentReceiptEmail } from '@/lib/email';
import { isPaymentSuccessful, queryPayment } from '@/lib/paystation';
import { z } from 'zod';

const verifySchema = z.object({
  transactionId: z.string().min(1).optional(),
  sessionKey: z.string().min(1).optional(),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json();
    const parsed = verifySchema.parse(body);

    if (!parsed.transactionId && !parsed.sessionKey) {
      return NextResponse.json({ error: 'transactionId or sessionKey required' }, { status: 400 });
    }

    const transaction = await prisma.transaction.findFirst({
      where: parsed.transactionId
        ? { id: parsed.transactionId }
        : { gatewayInvoice: parsed.sessionKey },
      include: { member: true },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    if (transaction.status === 'COMPLETED') {
      return NextResponse.json({
        success: true,
        status: 'COMPLETED',
        transactionId: transaction.id,
        receiptNo: transaction.receiptNo,
      });
    }

    if (transaction.status !== 'PENDING') {
      return NextResponse.json({
        success: false,
        status: transaction.status,
        transactionId: transaction.id,
      });
    }

    const verification = await queryPayment(transaction.id);

    if (verification.status === 'PENDING') {
      return NextResponse.json({
        success: false,
        status: 'PENDING',
        transactionId: transaction.id,
      });
    }

    if (!isPaymentSuccessful(verification)) {
      await prisma.transaction.updateMany({
        where: { id: transaction.id, status: 'PENDING' },
        data: { status: 'FAILED', gatewayPayload: verification as unknown as object },
      });
      return NextResponse.json({
        success: false,
        status: 'FAILED',
        transactionId: transaction.id,
      });
    }

    if (verification.tran_id && verification.tran_id !== transaction.id) {
      return NextResponse.json({ error: 'Transaction reference mismatch' }, { status: 400 });
    }

    if (Math.abs(Number(verification.amount) - Number(transaction.amount)) > 0.01) {
      return NextResponse.json({ error: 'Paid amount mismatch' }, { status: 400 });
    }

    const finalized = await finalizeOnlinePayment(
      transaction.id,
      verification.trx_id || verification.tran_id || transaction.id,
      verification as unknown as Record<string, unknown>
    );

    if (!finalized.success) {
      return NextResponse.json({ error: finalized.error || 'Finalization failed' }, { status: 400 });
    }

    const updated = await prisma.transaction.findUnique({
      where: { id: transaction.id },
      include: { member: true },
    });

    if (updated && !finalized.alreadyCompleted) {
      const recipientEmail = updated.donorEmail || updated.member?.email;
      if (recipientEmail && updated.receiptNo) {
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
        const sent = await sendPaymentReceiptEmail(
          recipientEmail,
          updated.receiptNo,
          Number(updated.amount),
          updated.kind,
          `${baseUrl}/api/receipts/${updated.id}`
        );
        if (sent) {
          await prisma.transaction.update({
            where: { id: updated.id },
            data: { receiptEmailedAt: new Date() },
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      status: 'COMPLETED',
      transactionId: transaction.id,
      receiptNo: updated?.receiptNo ?? null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Verification failed' },
      { status: 400 }
    );
  }
}
