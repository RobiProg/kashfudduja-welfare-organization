import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatDhakaDate } from '@/lib/dates';
import { generateReceiptPdf } from '@/lib/pdf';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const transaction = await prisma.transaction.findUnique({
      where: { id },
      include: {
        fund: true,
        member: {
          include: { memberProfile: true },
        },
      },
    });

    if (!transaction) {
      return NextResponse.json({ error: 'Receipt not found' }, { status: 404 });
    }

    const isAdmin = session.user.role === 'ADMIN';
    const isOwner = transaction.memberUserId === session.user.id;
    if (!isAdmin && !isOwner) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (transaction.status !== 'COMPLETED' && transaction.status !== 'REVERSED') {
      return NextResponse.json({ error: 'Receipt only available for completed transactions' }, { status: 400 });
    }

    const receiptNumber = transaction.receiptNo || `TX-${transaction.id.slice(-8).toUpperCase()}`;

    const pdfBytes = await generateReceiptPdf({
      receiptNumber,
      date: formatDhakaDate(transaction.occurredOn),
      kind: transaction.kind.replace(/_/g, ' '),
      status: transaction.status,
      donorName: transaction.donorName ?? undefined,
      donorEmail: isAdmin ? (transaction.donorEmail ?? undefined) : undefined,
      donorPhone: isAdmin ? (transaction.donorPhone ?? undefined) : undefined,
      memberName: transaction.member?.name ?? undefined,
      memberId: transaction.member?.memberProfile?.memberId ?? undefined,
      amount: Number(transaction.amount),
      method: transaction.method.replace(/_/g, ' '),
      fundName: transaction.fund.name,
      purpose: transaction.purpose ?? undefined,
      category: transaction.category ?? undefined,
      counterpartyName: transaction.counterpartyName ?? undefined,
      isReversed: transaction.status === 'REVERSED' || Boolean(transaction.reversalOfId),
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${receiptNumber}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to generate receipt' },
      { status: 500 }
    );
  }
}
