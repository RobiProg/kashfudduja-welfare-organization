import { describe, it, expect, vi, beforeEach } from 'vitest';
import { adminPromoteSchema, monthlyContributionSchema, recordDistributionSchema } from '@/lib/validations';

const mockTx = {
  $queryRaw: vi.fn(),
  fund: { findUniqueOrThrow: vi.fn(), findFirstOrThrow: vi.fn(), findUnique: vi.fn() },
  transaction: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  ledgerEntry: { create: vi.fn() },
  attachment: { updateMany: vi.fn(), createMany: vi.fn() },
  counter: { upsert: vi.fn() },
  contribution: { create: vi.fn(), findFirst: vi.fn(), aggregate: vi.fn() },
  memberProfile: { update: vi.fn(), findUnique: vi.fn() },
  memberStatusChange: { findFirst: vi.fn() },
  feeSetting: { findFirst: vi.fn() },
};

vi.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
  },
}));

describe('Finance Rules & Validations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows ADMIN and MEMBER in adminPromoteSchema', () => {
    expect(
      adminPromoteSchema.safeParse({ userId: 'ckx1234567890abcdef123456', role: 'ADMIN' }).success
    ).toBe(true);
    expect(
      adminPromoteSchema.safeParse({ userId: 'ckx1234567890abcdef123456', role: 'MEMBER' }).success
    ).toBe(true);
  });

  it('enforces Zakat Asnaf category on ZAKAT fund distributions', async () => {
    const { recordDistribution } = await import('@/lib/finance');

    mockTx.fund.findUniqueOrThrow.mockResolvedValue({
      id: 'fund-zakat',
      type: 'ZAKAT',
      status: 'ACTIVE',
    });

    await expect(
      recordDistribution({
        fundId: 'fund-zakat',
        amount: 500,
        beneficiaryName: 'Beneficiary A',
        purpose: 'Food aid',
        occurredOn: new Date('2026-03-01T00:00:00.000Z'),
        attachments: [{ publicId: 'kwo/attachments/doc1' }],
        recordedById: 'admin-1',
      })
    ).rejects.toThrow(/Asnaf category/i);

    mockTx.$queryRaw.mockResolvedValue([{ balance: 1000 }]);
    mockTx.transaction.create.mockResolvedValue({ id: 'tx-zakat-1' });

    const id = await recordDistribution({
      fundId: 'fund-zakat',
      amount: 500,
      beneficiaryName: 'Beneficiary A',
      category: 'FAQIR',
      purpose: 'Food aid',
      occurredOn: new Date('2026-03-01T00:00:00.000Z'),
      attachments: [{ publicId: 'kwo/attachments/doc1' }],
      recordedById: 'admin-1',
    });

    expect(id).toBe('tx-zakat-1');
    expect(mockTx.ledgerEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fundId: 'fund-zakat',
          direction: 'DEBIT',
          amount: 500,
        }),
      })
    );
  });

  it('blocks expenses on ZAKAT fund', async () => {
    const { recordExpense } = await import('@/lib/finance');

    mockTx.fund.findUniqueOrThrow.mockResolvedValue({
      id: 'fund-zakat',
      type: 'ZAKAT',
      status: 'ACTIVE',
    });

    await expect(
      recordExpense({
        fundId: 'fund-zakat',
        amount: 100,
        category: 'Admin',
        counterpartyName: 'Vendor',
        purpose: 'Office',
        occurredOn: new Date('2026-03-01T00:00:00.000Z'),
        attachments: [{ publicId: 'kwo/attachments/doc1' }],
        recordedById: 'admin-1',
      })
    ).rejects.toThrow(/Cannot record expense on Zakat fund/i);
  });

  it('makes finalizeOnlinePayment idempotent when already COMPLETED', async () => {
    const { finalizeOnlinePayment } = await import('@/lib/finance');

    mockTx.$queryRaw.mockResolvedValue([{ id: 'tx-1' }]);
    mockTx.transaction.findUnique.mockResolvedValue({
      id: 'tx-1',
      status: 'COMPLETED',
      fund: { status: 'ACTIVE' },
    });

    const result = await finalizeOnlinePayment('tx-1', 'gw-1', {});
    expect(result).toEqual({ success: true, alreadyCompleted: true });
    expect(mockTx.transaction.update).not.toHaveBeenCalled();
    expect(mockTx.ledgerEntry.create).not.toHaveBeenCalled();
  });

  it('accepts optional category in recordDistributionSchema', () => {
    expect(
      recordDistributionSchema.safeParse({
        fundId: 'ckx1234567890abcdef123456',
        amount: 500,
        beneficiaryName: 'John Doe',
        category: 'MISKIN',
        purpose: 'Monthly food support',
        occurredOn: '2026-03-01',
        attachmentIds: ['ckx1234567890abcdef123457'],
      }).success
    ).toBe(true);
  });

  it('validates monthlyContributionSchema with months, extraAmount, or both', () => {
    const idempotencyKey = '550e8400-e29b-41d4-a716-446655440000';

    expect(
      monthlyContributionSchema.safeParse({
        months: ['2026-12'],
        extraAmount: 500,
        amount: 600,
        method: 'PAYSTATION',
        idempotencyKey,
      }).success
    ).toBe(true);

    expect(
      monthlyContributionSchema.safeParse({
        months: [],
        extraAmount: 250,
        amount: 250,
        method: 'PAYSTATION',
        idempotencyKey,
      }).success
    ).toBe(true);

    expect(
      monthlyContributionSchema.safeParse({
        months: [],
        extraAmount: 0,
        amount: 100,
        method: 'PAYSTATION',
        idempotencyKey,
      }).success
    ).toBe(false);
  });

  it('splits monthlyContribution and extraAmount into separate ledger entries on finalize', async () => {
    const { finalizeOnlinePayment } = await import('@/lib/finance');

    mockTx.$queryRaw.mockResolvedValue([{ id: 'tx-extra-1' }]);
    mockTx.transaction.findUnique.mockResolvedValue({
      id: 'tx-extra-1',
      kind: 'MONTHLY_CONTRIBUTION',
      status: 'PENDING',
      fundId: 'fund-general',
      amount: 600,
      memberUserId: 'user-1',
      occurredOn: new Date('2026-12-20T00:00:00.000Z'),
      note: JSON.stringify({
        months: ['2026-12'],
        monthlyAmount: 100,
        extraAmount: 500,
        extraFundId: 'fund-zakat',
      }),
      fund: { status: 'ACTIVE' },
    });
    mockTx.fund.findFirstOrThrow.mockResolvedValue({ id: 'fund-general' });
    mockTx.fund.findUnique.mockResolvedValue({ id: 'fund-zakat', status: 'ACTIVE' });
    mockTx.counter.upsert.mockResolvedValue({ last: 42 });
    mockTx.memberProfile.findUnique.mockResolvedValue({
      id: 'prof-1',
      status: 'ACTIVE',
      contributionStartMonth: new Date('2026-01-01T00:00:00.000Z'),
    });
    mockTx.memberStatusChange.findFirst.mockResolvedValue(null);
    mockTx.contribution.findFirst.mockResolvedValue(null);
    mockTx.feeSetting.findFirst.mockResolvedValue({ amount: 100 });
    mockTx.contribution.aggregate.mockResolvedValue({ _sum: { amount: 0 } });

    const res = await finalizeOnlinePayment('tx-extra-1', 'gw-extra', {});
    expect(res).toEqual({ success: true });
    expect(mockTx.ledgerEntry.create).toHaveBeenCalledTimes(2);
    expect(mockTx.ledgerEntry.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          fundId: 'fund-general',
          amount: 100,
        }),
      })
    );
    expect(mockTx.ledgerEntry.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          fundId: 'fund-zakat',
          amount: 500,
        }),
      })
    );
    expect(mockTx.contribution.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          amount: 100,
          feeDue: 100,
        }),
      })
    );
  });
});
