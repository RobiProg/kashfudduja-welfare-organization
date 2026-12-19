import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

describe('Finance Core', () => {
  let testMemberId: string;
  let testMemberProfileId: string;
  let generalFundId: string;
  let zakatFundId: string;
  let adminId: string;

  beforeAll(async () => {
    generalFundId = (await prisma.fund.findFirstOrThrow({ where: { type: 'GENERAL' } })).id;
    zakatFundId = (await prisma.fund.findFirstOrThrow({ where: { type: 'ZAKAT' } })).id;
    
    const admin = await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } });
    adminId = admin.id;

    const user = await prisma.user.create({
      data: {
        email: `test-member-${Date.now()}@example.com`,
        name: 'Test Member',
        passwordHash: 'hashed',
        role: 'MEMBER',
      },
    });
    
    const member = await prisma.memberProfile.create({
      data: {
        userId: user.id,
        memberId: `KWO-TEST-${Date.now()}`,
        phone: '+8801234567890',
        address: 'Test Address',
        nidNumber: '1234567890',
        occupation: 'Engineer',
        contributionStartMonth: new Date('2024-01-01'),
      },
    });
    testMemberId = user.id;
    testMemberProfileId = member.id;
  });

  afterAll(async () => {
    await prisma.contribution.deleteMany({ where: { memberUserId: testMemberId } });
    await prisma.memberProfile.delete({ where: { id: testMemberProfileId } });
    await prisma.user.delete({ where: { id: testMemberId } });
    await prisma.$disconnect();
  });

  describe('getFeeAmount', () => {
    it('should return fee amount for valid kind and date', async () => {
      const { getFeeAmount } = await import('@/lib/finance');
      const amount = await getFeeAmount('MONTHLY_CONTRIBUTION', new Date('2024-01-01'));
      expect(amount).toBe(100);
    });

    it('should return 0 for non-existent fee', async () => {
      const { getFeeAmount } = await import('@/lib/finance');
      const amount = await getFeeAmount('MONTHLY_CONTRIBUTION', new Date('2020-01-01'));
      expect(amount).toBe(0);
    });
  });

  describe('getFundBalance', () => {
    it('should return balance for fund', async () => {
      const { getFundBalance } = await import('@/lib/finance');
      const balance = await getFundBalance(generalFundId);
      expect(typeof balance).toBe('number');
    });
  });

  describe('Monthly contributions', () => {
    it('should calculate fee due correctly for active member', async () => {
      const { getMonthlyFeeDue } = await import('@/lib/finance');
      const feeDue = await getMonthlyFeeDue(testMemberId, new Date('2024-01-15'));
      expect(feeDue).toBe(100);
    });

    it('should return 0 for inactive member', async () => {
      const { getMonthlyFeeDue } = await import('@/lib/finance');
      
      await prisma.memberProfile.update({
        where: { userId: testMemberId },
        data: { status: 'SUSPENDED' },
      });

      const feeDue = await getMonthlyFeeDue(testMemberId, new Date('2024-01-15'));
      expect(feeDue).toBe(0);
      
      await prisma.memberProfile.update({
        where: { userId: testMemberId },
        data: { status: 'ACTIVE' },
      });
    });

    it('should return 0 for months before contribution start', async () => {
      const { getMonthlyFeeDue } = await import('@/lib/finance');
      const feeDue = await getMonthlyFeeDue(testMemberId, new Date('2023-01-15'));
      expect(feeDue).toBe(0);
    });
  });

  describe('Record manual payment', () => {
    it('should record monthly contribution and create contribution rows', async () => {
      const { recordManualPayment, getMonthlyPaidAmount } = await import('@/lib/finance');
      
      const result = await recordManualPayment({
        kind: 'MONTHLY_CONTRIBUTION',
        memberUserId: testMemberId,
        fundId: generalFundId,
        amount: 300,
        method: 'CASH',
        occurredOn: new Date('2024-01-15'),
        months: ['2024-01', '2024-02', '2024-03'],
        recordedById: adminId,
      });

      expect(result.transactionId).toBeDefined();
      expect(result.receiptNumber).toMatch(/^KWO-R-\d{4}-\d{6}$/);

      const paidJan = await getMonthlyPaidAmount(testMemberId, new Date('2024-01-15'));
      const paidFeb = await getMonthlyPaidAmount(testMemberId, new Date('2024-02-15'));
      const paidMar = await getMonthlyPaidAmount(testMemberId, new Date('2024-03-15'));
      
      expect(paidJan).toBe(100);
      expect(paidFeb).toBe(100);
      expect(paidMar).toBe(100);
    });

    it('should record membership fee', async () => {
      const { recordManualPayment, getMembershipFeePaid } = await import('@/lib/finance');
      
      const result = await recordManualPayment({
        kind: 'MEMBERSHIP_FEE',
        memberUserId: testMemberId,
        fundId: generalFundId,
        amount: 100,
        method: 'BANK_TRANSFER',
        occurredOn: new Date('2024-01-15'),
        recordedById: adminId,
      });

      expect(result.transactionId).toBeDefined();
      
      const feePaid = await getMembershipFeePaid(testMemberId);
      expect(feePaid).toBe(true);
    });

    it('should record donation to specific fund', async () => {
      const { recordManualPayment, getFundBalance } = await import('@/lib/finance');
      
      await recordManualPayment({
        kind: 'DONATION',
        donorName: 'Test Donor',
        donorEmail: 'donor@example.com',
        fundId: zakatFundId,
        amount: 500,
        method: 'CASH',
        occurredOn: new Date('2024-01-15'),
        recordedById: adminId,
      });

      const balance = await getFundBalance(zakatFundId);
      expect(balance).toBe(500);
    });
  });

  describe('Reversals', () => {
    it('should reverse monthly contribution and restore balance', async () => {
      const { recordManualPayment, reverseTransaction, getFundBalance, getMonthlyPaidAmount } = await import('@/lib/finance');
      
      const payment = await recordManualPayment({
        kind: 'MONTHLY_CONTRIBUTION',
        memberUserId: testMemberId,
        fundId: generalFundId,
        amount: 200,
        method: 'CASH',
        occurredOn: new Date('2024-01-15'),
        months: ['2024-01', '2024-02'],
        recordedById: adminId,
      });

      const balanceAfterPayment = await getFundBalance(generalFundId);
      expect(balanceAfterPayment).toBe(200);

      const paidBefore = await getMonthlyPaidAmount(testMemberId, new Date('2024-01-15'));
      expect(paidBefore).toBe(100);

      await reverseTransaction(payment.transactionId, 'Test reversal', adminId);

      const balanceAfterReversal = await getFundBalance(generalFundId);
      expect(balanceAfterReversal).toBe(0);

      const paidAfter = await getMonthlyPaidAmount(testMemberId, new Date('2024-01-15'));
      expect(paidAfter).toBe(0);
    });

    it('should reverse membership fee and clear membershipFeeTxId', async () => {
      const { recordManualPayment, reverseTransaction, getMembershipFeePaid } = await import('@/lib/finance');
      
      const payment = await recordManualPayment({
        kind: 'MEMBERSHIP_FEE',
        memberUserId: testMemberId,
        fundId: generalFundId,
        amount: 100,
        method: 'CASH',
        occurredOn: new Date('2024-01-15'),
        recordedById: adminId,
      });

      expect(await getMembershipFeePaid(testMemberId)).toBe(true);

      await reverseTransaction(payment.transactionId, 'Test reversal', adminId);

      expect(await getMembershipFeePaid(testMemberId)).toBe(false);
    });

    it('should reverse donation and restore fund balance', async () => {
      const { recordManualPayment, reverseTransaction, getFundBalance } = await import('@/lib/finance');
      
      const payment = await recordManualPayment({
        kind: 'DONATION',
        donorName: 'Test Donor',
        donorEmail: 'donor@example.com',
        fundId: zakatFundId,
        amount: 500,
        method: 'CASH',
        occurredOn: new Date('2024-01-15'),
        recordedById: adminId,
      });

      expect(await getFundBalance(zakatFundId)).toBe(500);

      await reverseTransaction(payment.transactionId, 'Test reversal', adminId);

      expect(await getFundBalance(zakatFundId)).toBe(0);
    });
  });

  describe('Dhaka month edge cases', () => {
    it('should handle month boundaries correctly', async () => {
      const { getMonthlyFeeDue, isMemberActiveForMonth } = await import('@/lib/finance');
      
      const jan15 = new Date('2024-01-15T00:00:00+06:00');
      const feb1 = new Date('2024-02-01T00:00:00+06:00');
      
      const janFee = await getMonthlyFeeDue(testMemberId, jan15);
      const febFee = await getMonthlyFeeDue(testMemberId, feb1);
      
      expect(janFee).toBe(100);
      expect(febFee).toBe(100);
    });

    it('should respect contribution start month', async () => {
      const { getMonthlyFeeDue } = await import('@/lib/finance');
      
      const dec2023 = new Date('2023-12-15');
      const feeDue = await getMonthlyFeeDue(testMemberId, dec2023);
      
      expect(feeDue).toBe(0);
    });
  });
});