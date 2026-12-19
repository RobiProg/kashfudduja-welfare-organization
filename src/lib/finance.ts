import { PrismaClient, Prisma, TransactionKind, TransactionStatus, LedgerDirection, FundType, FundStatus, FeeKind, MemberStatus, MembershipStatus } from '@prisma/client';
import { prisma } from './prisma';
import { getDhakaMonthStart, formatDhakaDate, getDhakaToday } from './dates';
import { generateReceiptNumber, generateMemberId } from './utils';

const client = prisma as PrismaClient;

async function getNextCounter(key: string, year: number): Promise<number> {
  const counterKey = `${key}:${year}`;
  const counter = await client.counter.upsert({
    where: { key: counterKey },
    update: { last: { increment: 1 } },
    create: { key: counterKey, last: 1 },
  });
  return counter.last;
}

export async function getFeeAmount(kind: FeeKind, date: Date): Promise<number> {
  const fee = await client.feeSetting.findFirst({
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
  return funds.map(f => f.id);
}

export async function getGeneralFundId(): Promise<string> {
  const fund = await client.fund.findFirstOrThrow({
    where: { type: 'GENERAL', isSystem: true },
    select: { id: true },
  });
  return fund.id;
}

export async function getZakatFundId(): Promise<string> {
  const fund = await client.fund.findFirstOrThrow({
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

export async function isMemberActiveForMonth(memberUserId: string, month: Date): Promise<boolean> {
  const monthStart = getDhakaMonthStart(month);
  
  const profile = await client.memberProfile.findUnique({
    where: { userId: memberUserId },
    select: { id: true, status: true, contributionStartMonth: true },
  });
  
  if (!profile) return false;
  if (profile.status !== 'ACTIVE') return false;
  if (profile.contributionStartMonth > monthStart) return false;
  
  const statusChange = await client.memberStatusChange.findFirst({
    where: {
      memberProfileId: profile.id,
      effectiveFrom: { lte: monthStart },
    },
    orderBy: { effectiveFrom: 'desc' },
  });
  
  if (statusChange && statusChange.status !== 'ACTIVE') return false;
  
  return true;
}

export async function getMonthlyFeeDue(memberUserId: string, month: Date): Promise<number> {
  const isActive = await isMemberActiveForMonth(memberUserId, month);
  if (!isActive) return 0;
  
  const feeAmount = await getFeeAmount('MONTHLY_CONTRIBUTION', month);
  return feeAmount;
}

export async function getMonthlyPaidAmount(memberUserId: string, month: Date): Promise<number> {
  const monthStart = getDhakaMonthStart(month);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);
  
  const contributions = await client.contribution.aggregate({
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

export async function getMemberMonthlySummary(memberUserId: string, fromMonth: Date, toMonth: Date): Promise<{
  month: string;
  feeDue: number;
  paid: number;
  status: 'PAID' | 'PARTIAL' | 'DUE';
}[]> {
  const months: Date[] = [];
  let current = getDhakaMonthStart(fromMonth);
  const end = getDhakaMonthStart(toMonth);
  
  while (current <= end) {
    months.push(new Date(current));
    current.setMonth(current.getMonth() + 1);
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
    const feeDue = await getMonthlyFeeDue(memberUserId, month);
    const paid = await getMonthlyPaidAmount(memberUserId, month);
    const remainingDue = Math.max(0, feeDue - paid);
    const actualAmount = Math.min(amountPerMonth, remainingDue + (amountPerMonth - remainingDue));
    
    await tx.contribution.create({
      data: {
        memberUserId,
        transactionId,
        periodMonth: month,
        amount: actualAmount,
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
): Promise<{ success: boolean; error?: string }> {
  return await client.$transaction(async (tx) => {
    const transaction = await tx.transaction.findUnique({
      where: { id: transactionId },
      include: { fund: true },
    });
    
    if (!transaction) return { success: false, error: 'Transaction not found' };
    if (transaction.status !== 'PENDING') return { success: false, error: 'Transaction not pending' };
    if (transaction.fund.status !== 'ACTIVE') return { success: false, error: 'Fund not active' };
    
    const year = new Date().getFullYear();
    const receiptNumber = generateReceiptNumber(year, await getNextCounter('receipt', year));
    
    const memberUserId = transaction.memberUserId;
    const occurredOn = transaction.occurredOn;
    
    await tx.transaction.update({
      where: { id: transactionId },
      data: {
        status: 'COMPLETED',
        receiptNo: receiptNumber,
        gatewayTrxId,
        gatewayPayload: gatewayPayload as Prisma.InputJsonValue,
        receiptEmailedAt: null,
      },
    });
    
    if (transaction.kind === 'MONTHLY_CONTRIBUTION' || transaction.kind === 'MEMBERSHIP_FEE') {
      const generalFundId = await getGeneralFundId();
      
      await recordLedgerEntry(tx, {
        transactionId,
        fundId: generalFundId,
        direction: 'CREDIT',
        amount: Number(transaction.amount),
        memberUserId,
        entryDate: occurredOn,
        description: `${transaction.kind} - ${receiptNumber}`,
      });
    } else if (transaction.kind === 'DONATION') {
      await recordLedgerEntry(tx, {
        transactionId,
        fundId: transaction.fundId,
        direction: 'CREDIT',
        amount: Number(transaction.amount),
        memberUserId,
        entryDate: occurredOn,
        description: `Donation - ${receiptNumber}`,
      });
    }
    
    if (transaction.kind === 'MONTHLY_CONTRIBUTION' && memberUserId) {
      const months = JSON.parse(transaction.note || '[]') as string[];
      const monthDates = months.map(m => new Date(`${m}-01`));
      const amountPerMonth = Number(transaction.amount) / monthDates.length;
      await createContributionRows(tx, memberUserId, transactionId, monthDates, amountPerMonth);
    } else if (transaction.kind === 'MEMBERSHIP_FEE' && memberUserId) {
      await tx.memberProfile.update({
        where: { userId: memberUserId },
        data: { membershipFeeTxId: transactionId },
      });
    }
    
    return { success: true };
  });
}

export async function recordManualPayment(
  params: {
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
  }
): Promise<{ transactionId: string; receiptNumber: string }> {
  return await client.$transaction(async (tx) => {
    const year = new Date().getFullYear();
    const receiptNumber = generateReceiptNumber(year, await getNextCounter('receipt', year));
    
    const transaction = await tx.transaction.create({
      data: {
        receiptNo: receiptNumber,
        kind: params.kind,
        status: 'COMPLETED',
        method: params.method,
        fundId: params.fundId,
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
      const generalFundId = await getGeneralFundId();
      
      await recordLedgerEntry(tx, {
        transactionId: transaction.id,
        fundId: generalFundId,
        direction: 'CREDIT',
        amount: params.amount,
        memberUserId: params.memberUserId,
        entryDate: params.occurredOn,
        description: `${params.kind} - ${receiptNumber}`,
      });
    } else if (params.kind === 'DONATION') {
      await recordLedgerEntry(tx, {
        transactionId: transaction.id,
        fundId: params.fundId,
        direction: 'CREDIT',
        amount: params.amount,
        memberUserId: params.memberUserId,
        entryDate: params.occurredOn,
        description: `Donation - ${receiptNumber}`,
      });
    }
    
    if (params.kind === 'MONTHLY_CONTRIBUTION' && params.memberUserId && params.months) {
      const monthDates = params.months.map(m => new Date(`${m}-01`));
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

export async function recordExpense(
  params: {
    fundId: string;
    amount: number;
    category: string;
    counterpartyName: string;
    purpose: string;
    occurredOn: Date;
    attachmentIds: string[];
    recordedById: string;
  }
): Promise<string> {
  return await client.$transaction(async (tx) => {
    const fund = await tx.fund.findUniqueOrThrow({ where: { id: params.fundId } });
    if (fund.status !== 'ACTIVE') throw new Error('Fund not active');
    if (fund.type === 'ZAKAT') throw new Error('Cannot record expense on Zakat fund');
    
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
    
    await tx.attachment.updateMany({
      where: { id: { in: params.attachmentIds } },
      data: { transactionId: transaction.id },
    });
    
    return transaction.id;
  });
}

export async function recordDistribution(
  params: {
    fundId: string;
    amount: number;
    beneficiaryName: string;
    purpose: string;
    occurredOn: Date;
    attachmentIds: string[];
    recordedById: string;
  }
): Promise<string> {
  return await client.$transaction(async (tx) => {
    const fund = await tx.fund.findUniqueOrThrow({ where: { id: params.fundId } });
    if (fund.status !== 'ACTIVE') throw new Error('Fund not active');
    if (fund.type === 'ZAKAT') {
    }
    
    const balance = await getFundBalanceLocked(tx, params.fundId);
    if (balance < params.amount) throw new Error('Insufficient fund balance');
    
    const transaction = await tx.transaction.create({
      data: {
        kind: 'DISTRIBUTION',
        status: 'COMPLETED',
        method: 'BANK_TRANSFER',
        fundId: params.fundId,
        amount: params.amount,
        counterpartyName: params.beneficiaryName,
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
      description: `Distribution to ${params.beneficiaryName}: ${params.purpose}`,
    });
    
    await tx.attachment.updateMany({
      where: { id: { in: params.attachmentIds } },
      data: { transactionId: transaction.id },
    });
    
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
    if (original.kind === 'FUND_CLOSURE_TRANSFER') return { success: false, error: 'Cannot reverse fund closure transfer' };
    
    if (original.kind === 'DONATION' || original.kind === 'MEMBERSHIP_FEE' || original.kind === 'MONTHLY_CONTRIBUTION') {
      const balance = await getFundBalanceLocked(tx, original.fundId);
      if (balance < Number(original.amount)) {
        return { success: false, error: 'Reversal would overdraw fund' };
      }
    }
    
    await tx.transaction.update({
      where: { id: transactionId },
      data: { status: 'REVERSED', reversalReason: reason },
    });
    
    const reversal = await tx.transaction.create({
      data: {
        kind: original.kind,
        status: 'COMPLETED',
        method: original.method,
        fundId: original.fundId,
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
        occurredOn: new Date(),
        reversalOfId: original.id,
        reversalReason: reason,
      },
    });
    
    if (original.kind === 'MONTHLY_CONTRIBUTION' || original.kind === 'MEMBERSHIP_FEE') {
      const generalFundId = await getGeneralFundId();
      
      await recordLedgerEntry(tx, {
        transactionId: reversal.id,
        fundId: generalFundId,
        direction: 'DEBIT',
        amount: Number(original.amount),
        memberUserId: original.memberUserId,
        entryDate: new Date(),
        description: `Reversal of ${original.kind} - ${original.receiptNo}`,
      });
    } else if (original.kind === 'DONATION') {
      await recordLedgerEntry(tx, {
        transactionId: reversal.id,
        fundId: original.fundId,
        direction: 'DEBIT',
        amount: Number(original.amount),
        memberUserId: original.memberUserId,
        entryDate: new Date(),
        description: `Reversal of Donation - ${original.receiptNo}`,
      });
    } else if (original.kind === 'EXPENSE' || original.kind === 'DISTRIBUTION') {
      await recordLedgerEntry(tx, {
        transactionId: reversal.id,
        fundId: original.fundId,
        direction: 'CREDIT',
        amount: Number(original.amount),
        entryDate: new Date(),
        description: `Reversal of ${original.kind} - ${original.receiptNo}`,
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
      const generalFundId = await getGeneralFundId();
      
      const transfer = await tx.transaction.create({
        data: {
          kind: 'FUND_CLOSURE_TRANSFER',
          status: 'COMPLETED',
          method: 'BANK_TRANSFER',
          fundId: fundId,
          counterFundId: generalFundId,
          amount: balance,
          recordedById: transferredById,
          occurredOn: new Date(),
          note: `Transfer remainder from ${fund.name} to General Fund`,
        },
      });
      
      await recordLedgerEntry(tx, {
        transactionId: transfer.id,
        fundId: fundId,
        direction: 'DEBIT',
        amount: balance,
        entryDate: new Date(),
        description: `Fund closure transfer to General Fund`,
      });
      
      await recordLedgerEntry(tx, {
        transactionId: transfer.id,
        fundId: generalFundId,
        direction: 'CREDIT',
        amount: balance,
        entryDate: new Date(),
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
): Promise<{ userId: string; memberId: string; inviteToken: string }> {
  return await client.$transaction(async (tx) => {
    const application = await tx.membershipApplication.findUniqueOrThrow({
      where: { id: applicationId },
    });
    
    if (application.status !== 'PENDING') {
      throw new Error('Application not pending');
    }
    
    const year = new Date().getFullYear();
    const memberSequence = await getNextCounter('member', year);
    const memberId = generateMemberId(year, memberSequence);
    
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
        contributionStartMonth: getDhakaMonthStart(new Date()),
      },
    });
    
    await tx.memberStatusChange.create({
      data: {
        memberProfileId: profile.id,
        status: 'ACTIVE',
        effectiveFrom: getDhakaMonthStart(new Date()),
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
    const tokenHash = Buffer.from(token).toString('base64url');
    await tx.passwordToken.create({
      data: {
        userId: user.id,
        tokenHash,
        purpose: 'INVITE',
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      },
    });
    
    return { userId: user.id, memberId, inviteToken: token };
  });
}

export async function rejectMembershipApplication(
  applicationId: string,
  reason: string,
  rejectedById: string
): Promise<void> {
  await client.membershipApplication.update({
    where: { id: applicationId },
    data: {
      status: 'REJECTED',
      rejectionReason: reason,
      reviewedById: rejectedById,
      reviewedAt: new Date(),
    },
  });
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
    
    await createAuditLog({
      userId: promotedById,
      action: 'ADMIN_PROMOTE',
      entityType: 'User',
      entityId: userId,
    });
  });
}

export async function demoteFromAdmin(userId: string, demotedById: string): Promise<void> {
  const adminCount = await client.user.count({ where: { role: 'ADMIN' } });
  if (adminCount <= 1) throw new Error('Cannot demote the last admin');
  
  await client.user.update({
    where: { id: userId },
    data: { role: 'MEMBER' },
  });
  
  await createAuditLog({
    userId: demotedById,
    action: 'ADMIN_DEMOTE',
    entityType: 'User',
    entityId: userId,
  });
}

export async function inviteAdmin(email: string, invitedById: string): Promise<string> {
  const existing = await client.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) throw new Error('User already exists');
  
  const user = await client.user.create({
    data: {
      email: email.toLowerCase(),
      passwordHash: null,
      role: 'ADMIN',
    },
  });
  
  const token = crypto.randomUUID();
  const tokenHash = Buffer.from(token).toString('base64url');
  await client.passwordToken.create({
    data: {
      userId: user.id,
      tokenHash,
      purpose: 'INVITE',
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    },
  });
  
  await createAuditLog({
    userId: invitedById,
    action: 'ADMIN_INVITE',
    entityType: 'User',
    entityId: user.id,
  });
  
  return token;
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
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    
    const year = new Date().getFullYear();
    const memberSequence = await getNextCounter('member', year);
    const memberId = generateMemberId(year, memberSequence);
    
    const profile = await tx.memberProfile.create({
      data: {
        userId,
        memberId,
        phone: data.phone,
        address: data.address,
        nidNumber: data.nidNumber,
        occupation: data.occupation,
        contributionStartMonth: getDhakaMonthStart(new Date()),
      },
    });
    
    await tx.memberStatusChange.create({
      data: {
        memberProfileId: profile.id,
        status: 'ACTIVE',
        effectiveFrom: getDhakaMonthStart(new Date()),
        changedById: addedById,
      },
    });
    
    return memberId;
  });
}

import { createAuditLog } from './audit';