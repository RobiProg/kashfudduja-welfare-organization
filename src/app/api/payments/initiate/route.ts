import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getDhakaToday, parseDhakaMonth } from '@/lib/dates';
import { getFeeAmount, getGeneralFundId, getMonthlyFeeDue, getMonthlyPaidAmount } from '@/lib/finance';
import { getReturnUrls, initiatePayment } from '@/lib/paystation';
import { checkRateLimit, donationRatelimit, getClientIdentifier } from '@/lib/ratelimit';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { donationSchema, monthlyContributionSchema } from '@/lib/validations';
import { z } from 'zod';

const membershipFeePaymentSchema = z.object({
  kind: z.literal('MEMBERSHIP_FEE'),
  method: z.enum(['PAYSTATION', 'CASH', 'BANK_TRANSFER', 'MOBILE_BANKING']),
  idempotencyKey: z.string().uuid(),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const identifier = getClientIdentifier(req);
    const body = await req.json();
    const kind = (body?.kind as string | undefined) || 'DONATION';

    // 1. Authenticated Member Monthly Contribution or Membership Fee
    if (kind === 'MONTHLY_CONTRIBUTION' || kind === 'MEMBERSHIP_FEE') {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const member = await prisma.user.findUnique({
        where: { id: session.user.id },
        include: { memberProfile: true },
      });

      if (!member?.memberProfile) {
        return NextResponse.json({ error: 'Member profile not found' }, { status: 400 });
      }

      const idempotencyKey = String(body?.idempotencyKey || '');
      if (idempotencyKey) {
        const existing = await prisma.transaction.findUnique({
          where: { idempotencyKey },
        });
        if (existing) {
          const payload = (existing.gatewayPayload as Record<string, unknown> | null) ?? {};
          return NextResponse.json({
            transactionId: existing.id,
            gatewayUrl: payload.gatewayUrl ?? null,
            pendingConfirmation: existing.method !== 'PAYSTATION',
          });
        }
      }

      const generalFundId = await getGeneralFundId();
      const today = getDhakaToday();

      if (kind === 'MEMBERSHIP_FEE') {
        const parsed = membershipFeePaymentSchema.parse(body);
        if (member.memberProfile.membershipFeeTxId) {
          return NextResponse.json({ error: 'Membership fee already paid' }, { status: 400 });
        }

        const feeAmount = await getFeeAmount('MEMBERSHIP_FEE', today);
        if (feeAmount <= 0) {
          return NextResponse.json({ error: 'Membership fee not configured' }, { status: 400 });
        }

        const tx = await prisma.transaction.create({
          data: {
            kind: 'MEMBERSHIP_FEE',
            status: 'PENDING',
            method: parsed.method,
            fundId: generalFundId,
            amount: feeAmount,
            memberUserId: member.id,
            idempotencyKey: parsed.idempotencyKey,
            occurredOn: today,
          },
        });

        if (parsed.method !== 'PAYSTATION') {
          return NextResponse.json({
            transactionId: tx.id,
            pendingConfirmation: true,
            message: 'Offline membership fee pledge recorded. Pending admin verification.',
          });
        }

        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
        const urls = getReturnUrls(baseUrl);
        const initiated = await initiatePayment({
          tranId: tx.id,
          amount: feeAmount,
          currency: 'BDT',
          customerName: member.name || 'Member',
          customerEmail: member.email,
          customerPhone: member.memberProfile.phone || '01700000000',
          customerAddress: member.memberProfile.address || 'Dhaka, Bangladesh',
          productName: 'Membership Fee',
          successUrl: `${urls.successUrl}?transactionId=${tx.id}`,
          failUrl: `${urls.failUrl}?transactionId=${tx.id}`,
          cancelUrl: `${urls.cancelUrl}?transactionId=${tx.id}`,
          ipnUrl: urls.ipnUrl,
        });

        await prisma.transaction.update({
          where: { id: tx.id },
          data: {
            gatewayInvoice: initiated.sessionKey,
            gatewayPayload: {
              gatewayUrl: initiated.gatewayUrl,
              sessionKey: initiated.sessionKey,
            } as Prisma.InputJsonValue,
          },
        });

        return NextResponse.json({
          transactionId: tx.id,
          gatewayUrl: initiated.gatewayUrl,
        });
      }

      // MONTHLY_CONTRIBUTION (supports 1+ months and/or voluntary extra amount)
      const parsed = monthlyContributionSchema.parse(body);
      let expectedDue = 0;
      for (const monthStr of parsed.months) {
        const monthDate = parseDhakaMonth(monthStr);
        const feeDue = await getMonthlyFeeDue(member.id, monthDate);
        const paid = await getMonthlyPaidAmount(member.id, monthDate);
        const remaining = Math.max(0, feeDue - paid);
        expectedDue += remaining;
      }

      if (parsed.months.length > 0 && expectedDue <= 0) {
        return NextResponse.json({ error: 'Selected months have no balance due' }, { status: 400 });
      }

      const expectedTotal = expectedDue + parsed.extraAmount;
      if (expectedTotal <= 0) {
        return NextResponse.json({ error: 'Total payment amount must be positive' }, { status: 400 });
      }
      if (Math.abs(parsed.amount - expectedTotal) > 0.01) {
        return NextResponse.json(
          { error: `Amount must equal monthly due plus extra (${expectedTotal.toFixed(2)} BDT)` },
          { status: 400 }
        );
      }

      const extraTargetFundId = parsed.extraFundId || generalFundId;
      if (parsed.extraFundId) {
        const targetFund = await prisma.fund.findUnique({ where: { id: parsed.extraFundId } });
        if (!targetFund || targetFund.status !== 'ACTIVE') {
          return NextResponse.json({ error: 'Selected fund for extra contribution is not active' }, { status: 400 });
        }
      }

      const isExtraOnly = parsed.months.length === 0 && parsed.extraAmount > 0;

      const tx = await prisma.transaction.create({
        data: {
          kind: isExtraOnly ? 'DONATION' : 'MONTHLY_CONTRIBUTION',
          status: 'PENDING',
          method: parsed.method,
          fundId: isExtraOnly ? extraTargetFundId : generalFundId,
          amount: parsed.amount,
          memberUserId: member.id,
          donorName: isExtraOnly ? member.name || 'Member' : undefined,
          donorEmail: isExtraOnly ? member.email : undefined,
          idempotencyKey: parsed.idempotencyKey,
          occurredOn: today,
          note: isExtraOnly
            ? 'Member extra voluntary contribution'
            : JSON.stringify({
                months: parsed.months,
                monthlyAmount: expectedDue,
                extraAmount: parsed.extraAmount,
                extraFundId: extraTargetFundId,
              }),
        },
      });

      if (parsed.method !== 'PAYSTATION') {
        return NextResponse.json({
          transactionId: tx.id,
          pendingConfirmation: true,
          message: 'Offline contribution pledge recorded. Pending admin verification.',
        });
      }

      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
      const urls = getReturnUrls(baseUrl);
      const productName = isExtraOnly
        ? 'Extra Voluntary Contribution'
        : parsed.extraAmount > 0
          ? `Monthly Contribution (${parsed.months.join(', ')}) + Extra`
          : `Monthly Contribution (${parsed.months.join(', ')})`;

      const initiated = await initiatePayment({
        tranId: tx.id,
        amount: parsed.amount,
        currency: 'BDT',
        customerName: member.name || 'Member',
        customerEmail: member.email,
        customerPhone: member.memberProfile.phone || '01700000000',
        customerAddress: member.memberProfile.address || 'Dhaka, Bangladesh',
        productName,
        successUrl: `${urls.successUrl}?transactionId=${tx.id}`,
        failUrl: `${urls.failUrl}?transactionId=${tx.id}`,
        cancelUrl: `${urls.cancelUrl}?transactionId=${tx.id}`,
        ipnUrl: urls.ipnUrl,
      });

      await prisma.transaction.update({
        where: { id: tx.id },
        data: {
          gatewayInvoice: initiated.sessionKey,
          gatewayPayload: {
            gatewayUrl: initiated.gatewayUrl,
            sessionKey: initiated.sessionKey,
          } as Prisma.InputJsonValue,
        },
      });

      return NextResponse.json({
        transactionId: tx.id,
        gatewayUrl: initiated.gatewayUrl,
      });
    }

    // 2. Public / Anonymous Donation
    const rate = await checkRateLimit(donationRatelimit, `donate:${identifier}`);
    if (!rate.success) {
      return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429 });
    }

    const validated = donationSchema.parse(body);

    const turnstile = await verifyTurnstileToken(validated.turnstileToken, identifier);
    if (!turnstile.success) {
      return NextResponse.json(
        { error: 'Human verification failed. Please complete the verification challenge.' },
        { status: 400 }
      );
    }

    const existing = await prisma.transaction.findUnique({
      where: { idempotencyKey: validated.idempotencyKey },
    });
    if (existing) {
      const payload = (existing.gatewayPayload as Record<string, unknown> | null) ?? {};
      return NextResponse.json({
        transactionId: existing.id,
        gatewayUrl: payload.gatewayUrl ?? null,
        pendingConfirmation: existing.method !== 'PAYSTATION',
      });
    }

    const fund = await prisma.fund.findUnique({ where: { id: validated.fundId } });
    if (!fund || fund.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Selected fund is not active' }, { status: 400 });
    }

    if (!validated.isAnonymous && (!validated.donorName || !validated.donorEmail)) {
      return NextResponse.json(
        { error: 'Donor name and email are required unless donating anonymously' },
        { status: 400 }
      );
    }

    const session = await auth();
    const today = getDhakaToday();

    const tx = await prisma.transaction.create({
      data: {
        kind: 'DONATION',
        status: 'PENDING',
        method: validated.method,
        fundId: fund.id,
        amount: validated.amount,
        memberUserId: session?.user?.id ?? null,
        donorName: validated.isAnonymous ? 'Anonymous' : validated.donorName,
        donorEmail: validated.isAnonymous ? null : validated.donorEmail?.toLowerCase(),
        donorPhone: validated.isAnonymous ? null : validated.donorPhone,
        isAnonymous: validated.isAnonymous,
        idempotencyKey: validated.idempotencyKey,
        occurredOn: today,
      },
    });

    if (validated.method !== 'PAYSTATION') {
      return NextResponse.json({
        transactionId: tx.id,
        pendingConfirmation: true,
        message: 'Donation pledge recorded. An administrator will verify your transfer and issue a receipt.',
      });
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    const urls = getReturnUrls(baseUrl);
    const initiated = await initiatePayment({
      tranId: tx.id,
      amount: validated.amount,
      currency: 'BDT',
      customerName: validated.isAnonymous ? 'Anonymous Donor' : validated.donorName || 'Donor',
      customerEmail: validated.donorEmail || 'donor@kashfudduja.org',
      customerPhone: validated.donorPhone || '01700000000',
      customerAddress: 'Dhaka, Bangladesh',
      productName: `Donation - ${fund.name}`,
      successUrl: `${urls.successUrl}&transactionId=${tx.id}`,
      failUrl: `${urls.failUrl}&transactionId=${tx.id}`,
      cancelUrl: `${urls.cancelUrl}&transactionId=${tx.id}`,
      ipnUrl: urls.ipnUrl,
    });

    await prisma.transaction.update({
      where: { id: tx.id },
      data: {
        gatewayInvoice: initiated.sessionKey,
        gatewayPayload: {
          gatewayUrl: initiated.gatewayUrl,
          sessionKey: initiated.sessionKey,
        } as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json({
      transactionId: tx.id,
      gatewayUrl: initiated.gatewayUrl,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Payment initiation failed' },
      { status: 400 }
    );
  }
}
