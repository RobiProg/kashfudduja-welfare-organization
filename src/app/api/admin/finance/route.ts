import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseDhakaDate } from '@/lib/dates';
import {
  finalizeOnlinePayment,
  getFundBalance,
  recordDistribution,
  recordExpense,
  recordManualPayment,
  reverseTransaction,
} from '@/lib/finance';
import { createAuditLog, AuditActions } from '@/lib/audit';
import {
  recordDistributionSchema,
  recordExpenseSchema,
  recordPaymentSchema,
  reversalSchema,
} from '@/lib/validations';
import { z } from 'zod';

const attachmentMetaSchema = z.object({
  publicId: z.string().min(1),
  fileName: z.string().optional(),
  mimeType: z.string().optional(),
});

const adminExpenseBodySchema = recordExpenseSchema
  .omit({ attachmentIds: true })
  .extend({
    attachments: z.array(attachmentMetaSchema).min(1),
  });

const adminDistributionBodySchema = recordDistributionSchema
  .omit({ attachmentIds: true })
  .extend({
    attachments: z.array(attachmentMetaSchema).min(1),
  });

export async function GET(): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const [funds, members, transactions] = await Promise.all([
      prisma.fund.findMany({
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      }),
      prisma.memberProfile.findMany({
        orderBy: { memberId: 'asc' },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.transaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          fund: { select: { id: true, name: true, type: true } },
          member: {
            select: {
              id: true,
              name: true,
              email: true,
              memberProfile: { select: { memberId: true } },
            },
          },
          recordedBy: { select: { id: true, name: true } },
          reversedBy: { select: { id: true } },
          attachments: { select: { id: true, publicId: true, fileName: true } },
        },
      }),
    ]);

    const fundsWithBalance = await Promise.all(
      funds.map(async (f) => ({
        id: f.id,
        name: f.name,
        slug: f.slug,
        type: f.type,
        status: f.status,
        balance: await getFundBalance(f.id),
      }))
    );

    return NextResponse.json({
      funds: fundsWithBalance,
      members: members.map((m) => ({
        userId: m.userId,
        memberId: m.memberId,
        status: m.status,
        name: m.user.name || m.user.email,
        email: m.user.email,
      })),
      transactions: transactions.map((tx) => ({
        id: tx.id,
        receiptNo: tx.receiptNo,
        kind: tx.kind,
        status: tx.status,
        method: tx.method,
        fundId: tx.fundId,
        fundName: tx.fund.name,
        amount: Number(tx.amount),
        memberName: tx.member?.name || tx.member?.email || null,
        memberCode: tx.member?.memberProfile?.memberId || null,
        donorName: tx.donorName,
        donorEmail: tx.donorEmail,
        isAnonymous: tx.isAnonymous,
        counterpartyName: tx.counterpartyName,
        category: tx.category,
        purpose: tx.purpose,
        occurredOn: tx.occurredOn,
        note: tx.note,
        reversalOfId: tx.reversalOfId,
        isReversed: tx.status === 'REVERSED' || Boolean(tx.reversedBy),
        reversalReason: tx.reversalReason,
        attachments: tx.attachments,
        createdAt: tx.createdAt,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load finance data' },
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
    const action = body?.action as string;

    if (action === 'PAYMENT') {
      const validated = recordPaymentSchema.parse(body);
      const res = await recordManualPayment({
        kind: validated.kind,
        memberUserId: validated.memberUserId,
        donorName: validated.donorName,
        donorEmail: validated.donorEmail,
        donorPhone: validated.donorPhone,
        fundId: validated.fundId,
        amount: validated.amount,
        method: validated.method,
        occurredOn: parseDhakaDate(validated.occurredOn),
        note: validated.note,
        months: validated.months,
        recordedById: session.user.id,
      });

      await createAuditLog({
        userId: session.user.id,
        action: AuditActions.PAYMENT_RECORD,
        entityType: 'Transaction',
        entityId: res.transactionId,
        newData: validated,
      });

      return NextResponse.json({ success: true, ...res });
    }

    if (action === 'CONFIRM_PENDING') {
      const txId = z.string().cuid().parse(body?.transactionId);
      const result = await finalizeOnlinePayment(txId, `MANUAL-${txId}`, {
        confirmedById: session.user.id,
        confirmedAt: new Date().toISOString(),
      });
      if (!result.success) {
        return NextResponse.json({ error: result.error || 'Could not confirm' }, { status: 400 });
      }
      await createAuditLog({
        userId: session.user.id,
        action: AuditActions.PAYMENT_RECORD,
        entityType: 'Transaction',
        entityId: txId,
        newData: { confirmedPending: true },
      });
      return NextResponse.json({ success: true });
    }

    if (action === 'EXPENSE') {
      const validated = adminExpenseBodySchema.parse(body);
      const txId = await recordExpense({
        fundId: validated.fundId,
        amount: validated.amount,
        category: validated.category,
        counterpartyName: validated.counterpartyName,
        purpose: validated.purpose,
        occurredOn: parseDhakaDate(validated.occurredOn),
        attachments: validated.attachments,
        recordedById: session.user.id,
      });

      await createAuditLog({
        userId: session.user.id,
        action: AuditActions.EXPENSE_RECORD,
        entityType: 'Transaction',
        entityId: txId,
        newData: validated,
      });

      return NextResponse.json({ success: true, transactionId: txId });
    }

    if (action === 'DISTRIBUTION') {
      const validated = adminDistributionBodySchema.parse(body);
      const txId = await recordDistribution({
        fundId: validated.fundId,
        amount: validated.amount,
        beneficiaryName: validated.beneficiaryName,
        category: validated.category,
        purpose: validated.purpose,
        occurredOn: parseDhakaDate(validated.occurredOn),
        attachments: validated.attachments,
        recordedById: session.user.id,
      });

      await createAuditLog({
        userId: session.user.id,
        action: AuditActions.DISTRIBUTION_RECORD,
        entityType: 'Transaction',
        entityId: txId,
        newData: validated,
      });

      return NextResponse.json({ success: true, transactionId: txId });
    }

    if (action === 'REVERSE') {
      const validated = reversalSchema.parse(body);
      const result = await reverseTransaction(
        validated.transactionId,
        validated.reason,
        session.user.id
      );
      if (!result.success) {
        return NextResponse.json({ error: result.error || 'Reversal failed' }, { status: 400 });
      }

      await createAuditLog({
        userId: session.user.id,
        action: AuditActions.TRANSACTION_REVERSE,
        entityType: 'Transaction',
        entityId: validated.transactionId,
        newData: { reason: validated.reason },
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Unknown finance action' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Finance action failed' },
      { status: 400 }
    );
  }
}
