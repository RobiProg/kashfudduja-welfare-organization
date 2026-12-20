import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { finalizeOnlinePayment } from '@/lib/finance';
import { sendPaymentReceiptEmail } from '@/lib/email';
import { isPaymentSuccessful, queryPayment } from '@/lib/paystation';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const contentType = req.headers.get('content-type') || '';
    let rawPayload: Record<string, string> = {};

    if (contentType.includes('application/json')) {
      rawPayload = (await req.json()) as Record<string, string>;
    } else {
      const form = await req.formData();
      form.forEach((value, key) => {
        rawPayload[key] = String(value);
      });
    }

    const tranId = rawPayload.invoice_number || rawPayload.tran_id || rawPayload.transactionId;
    const sessionKey = rawPayload.sessionkey || rawPayload.sessionKey;

    if (!tranId && !sessionKey) {
      return NextResponse.json({ error: 'Missing transaction reference' }, { status: 400 });
    }

    const transaction = await prisma.transaction.findFirst({
      where: tranId ? { id: tranId } : { gatewayInvoice: sessionKey },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    if (transaction.status === 'COMPLETED') {
      return NextResponse.json({ received: true, status: 'COMPLETED' });
    }

    if (transaction.status !== 'PENDING') {
      return NextResponse.json({ received: true, status: transaction.status });
    }

    // Never trust webhook payload alone — re-verify directly against Paystation API
    const verified = await queryPayment(transaction.id);

    if (verified.status === 'PENDING') {
      return NextResponse.json({ received: true, status: 'PENDING' });
    }

    if (!isPaymentSuccessful(verified)) {
      await prisma.transaction.updateMany({
        where: { id: transaction.id, status: 'PENDING' },
        data: { status: 'FAILED', gatewayPayload: verified as unknown as object },
      });
      return NextResponse.json({ received: true, status: 'FAILED' });
    }

    if (verified.tran_id && verified.tran_id !== transaction.id) {
      return NextResponse.json({ error: 'Transaction reference mismatch' }, { status: 400 });
    }

    if (Math.abs(Number(verified.amount) - Number(transaction.amount)) > 0.01) {
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 });
    }

    const result = await finalizeOnlinePayment(
      transaction.id,
      verified.trx_id || verified.tran_id || transaction.id,
      verified as unknown as Record<string, unknown>
    );

    if (result.success && !result.alreadyCompleted) {
      const updated = await prisma.transaction.findUnique({
        where: { id: transaction.id },
        include: { member: true },
      });
      const recipientEmail = updated?.donorEmail || updated?.member?.email;
      if (updated && recipientEmail && updated.receiptNo) {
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

    return NextResponse.json({ received: true, status: 'COMPLETED' });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Webhook processing failed' },
      { status: 400 }
    );
  }
}
