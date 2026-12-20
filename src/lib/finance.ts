import {
  PrismaClient,
  Prisma,
  TransactionKind,
  LedgerDirection,
  FeeKind,
  MemberStatus,
} from '@prisma/client';
import { prisma } from './prisma';
import { createAuditLog } from './audit';
import {
  getDhakaMonthStart,
  formatDhakaDate,
  getDhakaToday,
  getDhakaYear,
  parseDhakaMonth,
} from './dates';
import { generateReceiptNumber, generateMemberId, hashSecureToken } from './utils';

type DbClient = PrismaClient | Prisma.TransactionClient;

export const ZAKAT_ASNAF_CATEGORIES = [
  'FAQIR',
  'MISKIN',
  'AMIL',
  'MUALLAF',
  'RIQAB',
  'GHARIMIN',
  'FISABILILLAH',
  'IBN_AS_SABIL',
] as const;

const client = prisma;

async function getNextCounter(tx: DbClient, key: string, year: number): Promise<number> {
  const counterKey = `${key}:${year}`;
  const counter = await tx.counter.upsert({
    where: { key: counterKey },
    update: { last: { increment: 1 } },
    create: { key: counterKey, last: 1 },
  });
  return counter.last;
}

export async function getFeeAmount(kind: FeeKind, date: Date, db: DbClient = client): Promise<number> {
  const fee = await db.feeSetting.findFirst({
    where: {
      kind,
      effectiveFrom: { lte: date },
    },
    orderBy: { effectiveFrom: 'desc' },
  });
  return fee ? Number(fee.amount) : 0;
}

export async function getActiveFunds(): Promise<string[]> {
  const funds = await client.fund.findMany({
    where: { status: 'ACTIVE' },
    select: { id: true },
  });
  return funds.map((f) => f.id);
}

export async function getGeneralFundId(db: DbClient = client): Promise<string> {
  const fund = await db.fund.findFirstOrThrow({
    where: { type: 'GENERAL', isSystem: true },
    select: { id: true },
  });
  return fund.id;
}

export async function getZakatFundId(db: DbClient = client): Promise<string> {
  const fund = await db.fund.findFirstOrThrow({
    where: { type: 'ZAKAT', isSystem: true },
    select: { id: true },
  });
  return fund.id;
}

export async function getFundBalance(fundId: string): Promise<number> {
  const result = await client.$queryRaw<[{ balance: Prisma.Decimal }]>`
    SELECT COALESCE(SUM(CASE WHEN direction = 'CREDIT' THEN amount ELSE -amount END), 0) as balance
    FROM "LedgerEntry"
    WHERE "fundId" = ${fundId}
  `;
  return Number(result[0]?.balance ?? 0);
}

export async function getFundBalanceLocked(tx: Prisma.TransactionClient, fundId: string): Promise<number> {
  const result = await tx.$queryRaw<[{ balance: Prisma.Decimal }]>`
    SELECT COALESCE(SUM(CASE WHEN direction = 'CREDIT' THEN amount ELSE -amount END), 0) as balance
    FROM "LedgerEntry"
    WHERE "fundId" = ${fundId}
  `;
  return Number(result[0]?.balance ?? 0);
}

export async function isMemberActiveForMonth(
  memberUserId: string,
  month: Date,
  db: DbClient = client
): Promise<boolean> {
  const monthStart = getDhakaMonthStart(month);

  const profile = await db.memberProfile.findUnique({
    where: { userId: memberUserId },
    select: { id: true, status: true, contributionStartMonth: true },
  });

  if (!profile) return false;
  if (profile.status !== 'ACTIVE') return false;
  if (profile.contributionStartMonth > monthStart) return false;

  const statusChange = await db.memberStatusChange.findFirst({
    where: {
      memberProfileId: profile.id,
      effectiveFrom: { lte: monthStart },
    },
    orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
  });

  if (statusChange && statusChange.status !== 'ACTIVE') return false;

  return true;
}

export async function getMonthlyFeeDue(
  memberUserId: string,
  month: Date,
  db: DbClient = client
): Promise<number> {
  const isActive = await isMemberActiveForMonth(memberUserId, month, db);
  if (!isActive) return 0;

  const monthStart = getDhakaMonthStart(month);
  const nextMonthStart = new Date(
    Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1)
  );

  // Preserve locked feeDue if a completed contribution row already exists for this month
  const existingRow = await db.contribution.findFirst({
    where: {
      memberUserId,
      periodMonth: { gte: monthStart, lt: nextMonthStart },
      transaction: { status: 'COMPLETED' },
    },
    orderBy: { createdAt: 'asc' },
    select: { feeDue: true },
  });

  if (existingRow) {
    return Number(existingRow.feeDue);
  }

  return getFeeAmount('MONTHLY_CONTRIBUTION', monthStart, db);
}

export async function getMonthlyPaidAmount(
  memberUserId: string,
  month: Date,
  db: DbClient = client
): Promise<number> {
  const monthStart = getDhakaMonthStart(month);
  const monthEnd = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1));

  const contributions = await db.contribution.aggregate({
    where: {
      memberUserId,
      periodMonth: { gte: monthStart, lt: monthEnd },
      transaction: { status: 'COMPLETED' },
    },
    _sum: { amount: true },
  });

  return Number(contributions._sum.amount ?? 0);
}

export async function getMembershipFeePaid(memberUserId: string): Promise<boolean> {
  const profile = await client.memberProfile.findUnique({
    where: { userId: memberUserId },
    select: { membershipFeeTxId: true },
  });
  return !!profile?.membershipFeeTxId;
}

export async function getMemberMonthlySummary(
  memberUserId: string,
  fromMonth: Date,
  toMonth: Date
): Promise<
  {
    month: string;
    feeDue: number;
    paid: number;
    status: 'PAID' | 'PARTIAL' | 'DUE';
  }[]
> {
  const months: Date[] = [];
  let current = getDhakaMonthStart(fromMonth);
  const end = getDhakaMonthStart(toMonth);

  while (current.getTime() <= end.getTime()) {
    months.push(new Date(current.getTime()));
    current = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 1));
  }

  const results = [];
  for (const month of months) {
    const isActive = await isMemberActiveForMonth(memberUserId, month);
    if (!isActive) continue;

    const feeDue = await getMonthlyFeeDue(memberUserId, month);
    const paid = await getMonthlyPaidAmount(memberUserId, month);

    let status: 'PAID' | 'PARTIAL' | 'DUE' = 'DUE';
    if (paid >= feeDue) status = 'PAID';
    else if (paid > 0) status = 'PARTIAL';

    results.push({
      month: formatDhakaDate(month),
      feeDue,
      paid,
      status,
    });
  }

  return results;
}

export async function createContributionRows(
  tx: Prisma.TransactionClient,
  memberUserId: string,
  transactionId: string,
  months: Date[],
  amountPerMonth: number
): Promise<void> {
  for (const month of months) {
    const normalizedMonth = getDhakaMonthStart(month);
    const feeDue = await getMonthlyFeeDue(memberUserId, normalizedMonth, tx);

    await tx.contribution.create({
      data: {
        memberUserId,
        transactionId,
        periodMonth: normalizedMonth,
        amount: amountPerMonth,
        feeDue,
      },
    });
  }
}

export async function recordLedgerEntry(
  tx: Prisma.TransactionClient,
  params: {
    transactionId: string;
    fundId: string;
    direction: LedgerDirection;
    amount: number;
    memberUserId?: string | null;
    entryDate: Date;
    description: string;
  }
): Promise<void> {
  await tx.ledgerEntry.create({
    data: {
      transactionId: params.transactionId,
      fundId: params.fundId,
      direction: params.direction,
      amount: params.amount,
      memberUserId: params.memberUserId,
      entryDate: params.entryDate,
      description: params.description,
    },
  });
}

export async function finalizeOnlinePayment(
  transactionId: string,
  gatewayTrxId: string,
  gatewayPayload: Record<string, unknown>
): Promise<{ success: boolean; alreadyCompleted?: boolean; error?: string }> {
  return await client.$transaction(async (tx) => {
    // Lock transaction row to avoid duplicate webhook/verify race conditions
    await tx.$queryRaw`SELECT id FROM "Transaction" WHERE id = ${transactionId} FOR UPDATE`;

    const transaction = await tx.transaction.findUnique({
      where: { id: transactionId },
      include: { fund: true },
    });

    if (!transaction) return { success: false, error: 'Transaction not found' };
    if (transaction.status === 'COMPLETED') {
      return { success: true, alreadyCompleted: true };
    }
    if (transaction.status !== 'PENDING') return { success: false, error: 'Transaction not pending' };
    if (transaction.fund.status !== 'ACTIVE') return { success: false, error: 'Fund not active' };

    const year = getDhakaYear();
    const receiptNumber = generateReceiptNumber(year, await getNextCounter(tx, 'receipt', year));

    const memberUserId = transaction.memberUserId;
    const occurredOn = transaction.occurredOn;

    const targetFundId =
      transaction.kind === 'MONTHLY_CONTRIBUTION' || transaction.kind === 'MEMBERSHIP_FEE'
        ? await getGeneralFundId(tx)
        : transaction.fundId;

    await tx.transaction.update({
      where: { id: transactionId },
      data: {
        status: 'COMPLETED',
        fundId: targetFundId,
        receiptNo: receiptNumber,
        gatewayTrxId,
        gatewayPayload: gatewayPayload as Prisma.InputJsonValue,
        receiptEmailedAt: null,
      },
    });

    if (transaction.kind === 'MONTHLY_CONTRIBUTION') {
      let parsedMonths: string[] = [];
      let monthlyAmount = Number(transaction.amount);
      let extraAmount = 0;
      let extraFundId = targetFundId;

      try {
        const parsedNote = JSON.parse(transaction.note || '[]') as
          | string[]
          | {
              months?: string[];
              monthlyAmount?: number;
              extraAmount?: number;
              extraFundId?: string;
            };
        if (Array.isArray(parsedNote)) {
          parsedMonths = parsedNote;
        } else if (parsedNote && typeof parsedNote === 'object') {
          parsedMonths = Array.isArray(parsedNote.months) ? parsedNote.months : [];
          if (typeof parsedNote.monthlyAmount === 'number') {
            monthlyAmount = parsedNote.monthlyAmount;
          }
          if (typeof parsedNote.extraAmount === 'number' && parsedNote.extraAmount > 0) {
            extraAmount = parsedNote.extraAmount;
          }
          if (parsedNote.extraFundId) {
            const extraFund = await tx.fund.findUnique({
              where: { id: parsedNote.extraFundId },
              select: { id: true, status: true },
            });
            if (extraFund && extraFund.status === 'ACTIVE') {
              extraFundId = extraFund.id;
            }
          }
        }
      } catch {
        parsedMonths = [];
      }

      if (monthlyAmount > 0) {
        await recordLedgerEntry(tx, {
          transactionId,
          fundId: targetFundId,
          direction: 'CREDIT',
          amount: monthlyAmount,
          memberUserId,
          entryDate: occurredOn,
          description: `${transaction.kind} - ${receiptNumber}`,
        });
      }

      if (extraAmount > 0) {
        await recordLedgerEntry(tx, {
          transactionId,
          fundId: extraFundId,
          direction: 'CREDIT',
          amount: extraAmount,
          memberUserId,
          entryDate: occurredOn,
          description: `Extra Voluntary Contribution - ${receiptNumber}`,
        });
      }

      if (memberUserId && parsedMonths.length > 0) {
        for (const m of parsedMonths) {
          const monthDate = parseDhakaMonth(m);
          const feeDue = await getMonthlyFeeDue(memberUserId, monthDate, tx);
          const paid = await getMonthlyPaidAmount(memberUserId, monthDate, tx);
          const remaining = Math.max(0, feeDue - paid);
          const rowAmount =
            extraAmount > 0 || monthlyAmount !== Number(transaction.amount)
              ? remaining
              : Number(transaction.amount) / parsedMonths.length;

          if (rowAmount > 0) {
            await tx.contribution.create({
              data: {
                memberUserId,
                transactionId,
                periodMonth: monthDate,
                amount: rowAmount,
                feeDue,
              },
            });
          }
        }
      }
    } else if (transaction.kind === 'MEMBERSHIP_FEE') {
      await recordLedgerEntry(tx, {
        transactionId,
        fundId: targetFundId,
        direction: 'CREDIT',
        amount: Number(transaction.amount),
        memberUserId,
        entryDate: occurredOn,
        description: `${transaction.kind} - ${receiptNumber}`,
      });

      if (memberUserId) {
        await tx.memberProfile.update({
          where: { userId: memberUserId },
          data: { membershipFeeTxId: transactionId },
        });
      }
    } else if (transaction.kind === 'DONATION') {
      await recordLedgerEntry(tx, {
        transactionId,
        fundId: targetFundId,
        direction: 'CREDIT',
        amount: Number(transaction.amount),
        memberUserId,
        entryDate: occurredOn,
        description: `Donation - ${receiptNumber}`,
      });
    }

    return { success: true };
  });
}

export async function recordManualPayment(params: {
  kind: TransactionKind;
  memberUserId?: string;
  donorName?: string;
  donorEmail?: string;
  donorPhone?: string;
  fundId: string;
  amount: number;
  method: 'CASH' | 'BANK_TRANSFER' | 'MOBILE_BANKING';
  occurredOn: Date;
  note?: string;
  months?: string[];
  recordedById: string;
}): Promise<{ transactionId: string; receiptNumber: string }> {
  return await client.$transaction(async (tx) => {
    const targetFundId =
      params.kind === 'MONTHLY_CONTRIBUTION' || params.kind === 'MEMBERSHIP_FEE'
        ? await getGeneralFundId(tx)
        : params.fundId;

    const fund = await tx.fund.findUniqueOrThrow({ where: { id: targetFundId } });
    if (fund.status !== 'ACTIVE') throw new Error('Fund not active');

    const year = getDhakaYear();
    const receiptNumber = generateReceiptNumber(year, await getNextCounter(tx, 'receipt', year));

    const transaction = await tx.transaction.create({
      data: {
        receiptNo: receiptNumber,
        kind: params.kind,
        status: 'COMPLETED',
        method: params.method,
        fundId: targetFundId,
        amount: params.amount,
        memberUserId: params.memberUserId,
        donorName: params.donorName,
        donorEmail: params.donorEmail?.toLowerCase(),
        donorPhone: params.donorPhone,
        recordedById: params.recordedById,
        occurredOn: params.occurredOn,
        note: params.note,
      },
    });

    if (params.kind === 'MONTHLY_CONTRIBUTION' || params.kind === 'MEMBERSHIP_FEE') {
      await recordLedgerEntry(tx, {
        transactionId: transaction.id,
        fundId: targetFundId,
        direction: 'CREDIT',
        amount: params.amount,
        memberUserId: params.memberUserId,
        entryDate: params.occurredOn,
        description: `${params.kind} - ${receiptNumber}`,
      });
    } else if (params.kind === 'DONATION') {
      await recordLedgerEntry(tx, {
        transactionId: transaction.id,
        fundId: targetFundId,
        direction: 'CREDIT',
        amount: params.amount,
        memberUserId: params.memberUserId,
        entryDate: params.occurredOn,
        description: `Donation - ${receiptNumber}`,
      });
    }

    if (params.kind === 'MONTHLY_CONTRIBUTION' && params.memberUserId && params.months?.length) {
      const monthDates = params.months.map((m) => parseDhakaMonth(m));
      const amountPerMonth = params.amount / monthDates.length;
      await createContributionRows(tx, params.memberUserId, transaction.id, monthDates, amountPerMonth);
    } else if (params.kind === 'MEMBERSHIP_FEE' && params.memberUserId) {
      await tx.memberProfile.update({
        where: { userId: params.memberUserId },
        data: { membershipFeeTxId: transaction.id },
      });
    }

    return { transactionId: transaction.id, receiptNumber };
  });
}

export async function recordExpense(params: {
  fundId: string;
  amount: number;
  category: string;
  counterpartyName: string;
  purpose: string;
  occurredOn: Date;
  attachmentIds?: string[];
  attachments?: { publicId: string; fileName?: string; mimeType?: string }[];
  recordedById: string;
}): Promise<string> {
  return await client.$transaction(async (tx) => {
    const fund = await tx.fund.findUniqueOrThrow({ where: { id: params.fundId } });
    if (fund.status !== 'ACTIVE') throw new Error('Fund not active');
    if (fund.type === 'ZAKAT') throw new Error('Cannot record expense on Zakat fund');
    const attachmentIds = params.attachmentIds ?? [];
    const attachments = params.attachments ?? [];
    if (attachmentIds.length === 0 && attachments.length === 0) {
      throw new Error('At least one attachment is required');
    }

    const balance = await getFundBalanceLocked(tx, params.fundId);
    if (balance < params.amount) throw new Error('Insufficient fund balance');

    const transaction = await tx.transaction.create({
      data: {
        kind: 'EXPENSE',
        status: 'COMPLETED',
        method: 'BANK_TRANSFER',
        fundId: params.fundId,
        amount: params.amount,
        counterpartyName: params.counterpartyName,
        category: params.category,
        purpose: params.purpose,
        recordedById: params.recordedById,
        occurredOn: params.occurredOn,
      },
    });

    await recordLedgerEntry(tx, {
      transactionId: transaction.id,
      fundId: params.fundId,
      direction: 'DEBIT',
      amount: params.amount,
      entryDate: params.occurredOn,
      description: `Expense: ${params.category} - ${params.counterpartyName}`,
    });

    if (attachmentIds.length > 0) {
      await tx.attachment.updateMany({
        where: { id: { in: attachmentIds } },
        data: { transactionId: transaction.id },
      });
    }
    if (attachments.length > 0) {
      await tx.attachment.createMany({
        data: attachments.map((att) => ({
          transactionId: transaction.id,
          publicId: att.publicId,
          fileName: att.fileName ?? null,
          mimeType: att.mimeType ?? null,
        })),
      });
    }

    return transaction.id;
  });
}

export async function recordDistribution(params: {
  fundId: string;
  amount: number;
  beneficiaryName: string;
  category?: string;
  purpose: string;
  occurredOn: Date;
  attachmentIds?: string[];
  attachments?: { publicId: string; fileName?: string; mimeType?: string }[];
  recordedById: string;
}): Promise<string> {
  return await client.$transaction(async (tx) => {
    const fund = await tx.fund.findUniqueOrThrow({ where: { id: params.fundId } });
    if (fund.status !== 'ACTIVE') throw new Error('Fund not active');
    if (!params.beneficiaryName.trim()) throw new Error('Beneficiary name is required');
    if (!params.purpose.trim()) throw new Error('Distribution purpose is required');
    const attachmentIds = params.attachmentIds ?? [];
    const attachments = params.attachments ?? [];
    if (attachmentIds.length === 0 && attachments.length === 0) {
      throw new Error('At least one attachment is required');
    }

    if (fund.type === 'ZAKAT') {
      const normalizedCategory = params.category?.trim().toUpperCase();
      if (
        !normalizedCategory ||
        !ZAKAT_ASNAF_CATEGORIES.includes(normalizedCategory as (typeof ZAKAT_ASNAF_CATEGORIES)[number])
      ) {
        throw new Error(
          `Zakat distribution requires an eligible Asnaf category (${ZAKAT_ASNAF_CATEGORIES.join(', ')})`
        );
      }
    }

    const balance = await getFundBalanceLocked(tx, params.fundId);
    if (balance < params.amount) throw new Error('Insufficient fund balance');

    const normalizedCategory = params.category?.trim().toUpperCase();

    const transaction = await tx.transaction.create({
      data: {
        kind: 'DISTRIBUTION',
        status: 'COMPLETED',
        method: 'BANK_TRANSFER',
        fundId: params.fundId,
        amount: params.amount,
        counterpartyName: params.beneficiaryName.trim(),
        category: normalizedCategory,
        purpose: params.purpose.trim(),
        recordedById: params.recordedById,
        occurredOn: params.occurredOn,
      },
    });

    await recordLedgerEntry(tx, {
      transactionId: transaction.id,
      fundId: params.fundId,
      direction: 'DEBIT',
      amount: params.amount,
      entryDate: params.occurredOn,
      description:
        fund.type === 'ZAKAT'
          ? `Zakat (${normalizedCategory}) distribution to ${params.beneficiaryName}: ${params.purpose}`
          : `Distribution to ${params.beneficiaryName}: ${params.purpose}`,
    });

    if (attachmentIds.length > 0) {
      await tx.attachment.updateMany({
        where: { id: { in: attachmentIds } },
        data: { transactionId: transaction.id },
      });
    }
    if (attachments.length > 0) {
      await tx.attachment.createMany({
        data: attachments.map((att) => ({
          transactionId: transaction.id,
          publicId: att.publicId,
          fileName: att.fileName ?? null,
          mimeType: att.mimeType ?? null,
        })),
      });
    }

    return transaction.id;
  });
}

export async function reverseTransaction(
  transactionId: string,
  reason: string,
  reversedById: string
): Promise<{ success: boolean; error?: string }> {
  return await client.$transaction(async (tx) => {
    const original = await tx.transaction.findUnique({
      where: { id: transactionId },
      include: { fund: true, reversalOf: true, reversedBy: true },
    });

    if (!original) return { success: false, error: 'Transaction not found' };
    if (original.status !== 'COMPLETED') return { success: false, error: 'Transaction not completed' };
    if (original.reversalOfId) return { success: false, error: 'Cannot reverse a reversal' };
    if (original.reversedBy) return { success: false, error: 'Already reversed' };
    if (original.kind === 'FUND_CLOSURE_TRANSFER') {
      return { success: false, error: 'Cannot reverse fund closure transfer' };
    }

    const creditFundId =
      original.kind === 'MONTHLY_CONTRIBUTION' || original.kind === 'MEMBERSHIP_FEE'
        ? await getGeneralFundId(tx)
        : original.fundId;

    if (
      original.kind === 'DONATION' ||
      original.kind === 'MEMBERSHIP_FEE' ||
      original.kind === 'MONTHLY_CONTRIBUTION'
    ) {
      const balance = await getFundBalanceLocked(tx, creditFundId);
      if (balance < Number(original.amount)) {
        return { success: false, error: 'Reversal would overdraw fund' };
      }
    }

    await tx.transaction.update({
      where: { id: transactionId },
      data: { status: 'REVERSED', reversalReason: reason },
    });

    const today = getDhakaToday();
    const reversal = await tx.transaction.create({
      data: {
        kind: original.kind,
        status: 'COMPLETED',
        method: original.method,
        fundId: creditFundId,
        amount: original.amount,
        memberUserId: original.memberUserId,
        donorName: original.donorName,
        donorEmail: original.donorEmail,
        donorPhone: original.donorPhone,
        isAnonymous: original.isAnonymous,
        counterpartyName: original.counterpartyName,
        category: original.category,
        purpose: original.purpose,
        recordedById: reversedById,
        occurredOn: today,
        reversalOfId: original.id,
        reversalReason: reason,
      },
    });

    if (original.kind === 'MONTHLY_CONTRIBUTION' || original.kind === 'MEMBERSHIP_FEE') {
      await recordLedgerEntry(tx, {
        transactionId: reversal.id,
        fundId: creditFundId,
        direction: 'DEBIT',
        amount: Number(original.amount),
        memberUserId: original.memberUserId,
        entryDate: today,
        description: `Reversal of ${original.kind} - ${original.receiptNo}`,
      });
    } else if (original.kind === 'DONATION') {
      await recordLedgerEntry(tx, {
        transactionId: reversal.id,
        fundId: creditFundId,
        direction: 'DEBIT',
        amount: Number(original.amount),
        memberUserId: original.memberUserId,
        entryDate: today,
        description: `Reversal of Donation - ${original.receiptNo}`,
      });
    } else if (original.kind === 'EXPENSE' || original.kind === 'DISTRIBUTION') {
      await recordLedgerEntry(tx, {
        transactionId: reversal.id,
        fundId: original.fundId,
        direction: 'CREDIT',
        amount: Number(original.amount),
        entryDate: today,
        description: `Reversal of ${original.kind} - ${original.receiptNo ?? original.id}`,
      });
    }

    if (original.kind === 'MEMBERSHIP_FEE' && original.memberUserId) {
      await tx.memberProfile.update({
        where: { userId: original.memberUserId },
        data: { membershipFeeTxId: null },
      });
    }

    if (original.kind === 'MONTHLY_CONTRIBUTION' && original.memberUserId) {
      await tx.contribution.deleteMany({
        where: { transactionId: original.id },
      });
    }

    return { success: true };
  });
}

export async function closeTemporaryFund(
  fundId: string,
  transferredById: string
): Promise<{ success: boolean; error?: string }> {
  return await client.$transaction(async (tx) => {
    const fund = await tx.fund.findUniqueOrThrow({ where: { id: fundId } });
    if (fund.type !== 'TEMPORARY') return { success: false, error: 'Only temporary funds can be closed' };
    if (fund.status === 'CLOSED') return { success: false, error: 'Fund already closed' };

    const balance = await getFundBalanceLocked(tx, fundId);
    if (balance > 0) {
      const generalFundId = await getGeneralFundId(tx);
      const today = getDhakaToday();

      const transfer = await tx.transaction.create({
        data: {
          kind: 'FUND_CLOSURE_TRANSFER',
          status: 'COMPLETED',
          method: 'BANK_TRANSFER',
          fundId: fundId,
          counterFundId: generalFundId,
          amount: balance,
          recordedById: transferredById,
          occurredOn: today,
          note: `Transfer remainder from ${fund.name} to General Fund`,
        },
      });

      await recordLedgerEntry(tx, {
        transactionId: transfer.id,
        fundId: fundId,
        direction: 'DEBIT',
        amount: balance,
        entryDate: today,
        description: 'Fund closure transfer to General Fund',
      });

      await recordLedgerEntry(tx, {
        transactionId: transfer.id,
        fundId: generalFundId,
        direction: 'CREDIT',
        amount: balance,
        entryDate: today,
        description: `Fund closure transfer from ${fund.name}`,
      });
    }

    await tx.fund.update({
      where: { id: fundId },
      data: { status: 'CLOSED', closedAt: new Date() },
    });

    return { success: true };
  });
}

export async function approveMembershipApplication(
  applicationId: string,
  approvedById: string
): Promise<{ userId: string; memberId: string; inviteToken: string; email: string; fullName: string }> {
  return await client.$transaction(async (tx) => {
    const application = await tx.membershipApplication.findUniqueOrThrow({
      where: { id: applicationId },
    });

    if (application.status !== 'PENDING') {
      throw new Error('Application not pending');
    }

    const year = getDhakaYear();
    const memberSequence = await getNextCounter(tx, 'member', year);
    const memberId = generateMemberId(year, memberSequence);
    const monthStart = getDhakaMonthStart();

    const user = await tx.user.create({
      data: {
        email: application.email.toLowerCase(),
        name: application.fullName,
        passwordHash: null,
        role: 'MEMBER',
      },
    });

    const profile = await tx.memberProfile.create({
      data: {
        userId: user.id,
        memberId,
        phone: application.phone,
        address: application.address,
        nidNumber: application.nidNumber,
        occupation: application.occupation,
        photoPublicId: application.photoPublicId,
        contributionStartMonth: monthStart,
      },
    });

    await tx.memberStatusChange.create({
      data: {
        memberProfileId: profile.id,
        status: 'ACTIVE',
        effectiveFrom: monthStart,
        changedById: approvedById,
      },
    });

    await tx.membershipApplication.update({
      where: { id: applicationId },
      data: {
        status: 'APPROVED',
        reviewedById: approvedById,
        reviewedAt: new Date(),
        memberUserId: user.id,
      },
    });

    const token = crypto.randomUUID();
    const tokenHash = hashSecureToken(token);
    await tx.passwordToken.create({
      data: {
        userId: user.id,
        tokenHash,
        purpose: 'INVITE',
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
    });

    return {
      userId: user.id,
      memberId,
      inviteToken: token,
      email: application.email.toLowerCase(),
      fullName: application.fullName,
    };
  });
}

export async function rejectMembershipApplication(
  applicationId: string,
  reason: string,
  rejectedById: string
): Promise<{ email: string; fullName: string }> {
  const application = await client.membershipApplication.findUniqueOrThrow({
    where: { id: applicationId },
  });

  await client.membershipApplication.update({
    where: { id: applicationId },
    data: {
      status: 'REJECTED',
      rejectionReason: reason,
      reviewedById: rejectedById,
      reviewedAt: new Date(),
    },
  });

  return { email: application.email.toLowerCase(), fullName: application.fullName };
}

export async function changeMemberStatus(
  memberProfileId: string,
  status: MemberStatus,
  reason: string,
  effectiveFrom: Date,
  changedById: string
): Promise<void> {
  await client.$transaction(async (tx) => {
    await tx.memberProfile.update({
      where: { id: memberProfileId },
      data: { status },
    });

    await tx.memberStatusChange.create({
      data: {
        memberProfileId,
        status,
        effectiveFrom,
        reason,
        changedById,
      },
    });
  });
}

export async function promoteToAdmin(userId: string, promotedById: string): Promise<void> {
  await client.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { role: 'ADMIN' },
    });

    await tx.auditLog.create({
      data: {
        userId: promotedById,
        action: 'ADMIN_PROMOTE',
        entityType: 'User',
        entityId: userId,
      },
    });
  });
}

export async function demoteFromAdmin(userId: string, demotedById: string): Promise<void> {
  await client.$transaction(async (tx) => {
    const adminCount = await tx.user.count({ where: { role: 'ADMIN' } });
    if (adminCount <= 1) throw new Error('Cannot demote the last admin');

    await tx.user.update({
      where: { id: userId },
      data: { role: 'MEMBER' },
    });

    await tx.auditLog.create({
      data: {
        userId: demotedById,
        action: 'ADMIN_DEMOTE',
        entityType: 'User',
        entityId: userId,
      },
    });
  });
}

export async function inviteAdmin(email: string, invitedById: string): Promise<string> {
  return await client.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) throw new Error('User already exists');

    const user = await tx.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash: null,
        role: 'ADMIN',
      },
    });

    const token = crypto.randomUUID();
    const tokenHash = hashSecureToken(token);
    await tx.passwordToken.create({
      data: {
        userId: user.id,
        tokenHash,
        purpose: 'INVITE',
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
    });

    await tx.auditLog.create({
      data: {
        userId: invitedById,
        action: 'ADMIN_INVITE',
        entityType: 'User',
        entityId: user.id,
      },
    });

    return token;
  });
}

export async function addMemberProfileForAdmin(
  userId: string,
  data: {
    phone?: string;
    address?: string;
    nidNumber?: string;
    occupation?: string;
  },
  addedById: string
): Promise<string> {
  return await client.$transaction(async (tx) => {
    await tx.user.findUniqueOrThrow({ where: { id: userId } });

    const year = getDhakaYear();
    const memberSequence = await getNextCounter(tx, 'member', year);
    const memberId = generateMemberId(year, memberSequence);
    const monthStart = getDhakaMonthStart();

    const profile = await tx.memberProfile.create({
      data: {
        userId,
        memberId,
        phone: data.phone,
        address: data.address,
        nidNumber: data.nidNumber,
        occupation: data.occupation,
        contributionStartMonth: monthStart,
      },
    });

    await tx.memberStatusChange.create({
      data: {
        memberProfileId: profile.id,
        status: 'ACTIVE',
        effectiveFrom: monthStart,
        changedById: addedById,
      },
    });

    await createAuditLog({
      userId: addedById,
      action: 'MEMBER_PROFILE_ADD',
      entityType: 'MemberProfile',
      entityId: profile.id,
    });

    return memberId;
  });
}
