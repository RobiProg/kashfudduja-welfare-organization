import { z } from 'zod';

export const membershipApplicationSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email().toLowerCase(),
  phone: z.string().min(10).max(20),
  address: z.string().min(10).max(500),
  nidNumber: z.string().min(10).max(20),
  occupation: z.string().min(2).max(100),
  reason: z.string().max(1000).optional(),
  nidPhotoPublicId: z.string().max(255).optional(),
  photoPublicId: z.string().max(255).optional(),
  turnstileToken: z.string().optional(),
});

export const membershipStatusQuerySchema = z.object({
  email: z.string().email().toLowerCase(),
});

export const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email().toLowerCase(),
  turnstileToken: z.string().optional(),
});

export const setPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8).max(100),
  confirmPassword: z.string().min(8).max(100),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const donationSchema = z.object({
  fundId: z.string().cuid(),
  amount: z.number().positive().max(1000000),
  donorName: z.string().min(2).max(100).optional(),
  donorEmail: z.string().email().toLowerCase().optional(),
  donorPhone: z.string().max(20).optional(),
  isAnonymous: z.boolean().default(false),
  method: z.enum(['PAYSTATION', 'CASH', 'BANK_TRANSFER', 'MOBILE_BANKING']),
  idempotencyKey: z.string().uuid(),
  turnstileToken: z.string().optional(),
});

export const monthlyContributionSchema = z
  .object({
    months: z.array(z.string().regex(/^\d{4}-\d{2}$/)).max(24).default([]),
    extraAmount: z.number().min(0).max(1000000).default(0),
    extraFundId: z.string().cuid().optional(),
    amount: z.number().positive().max(1000000),
    method: z.enum(['PAYSTATION', 'CASH', 'BANK_TRANSFER', 'MOBILE_BANKING']),
    idempotencyKey: z.string().uuid(),
  })
  .refine((data) => data.months.length > 0 || data.extraAmount > 0, {
    message: 'Select at least one month or enter an extra amount to pay',
  });

export const recordPaymentSchema = z.object({
  kind: z.enum(['MONTHLY_CONTRIBUTION', 'MEMBERSHIP_FEE', 'DONATION']),
  memberUserId: z.string().cuid().optional(),
  donorName: z.string().min(2).max(100).optional(),
  donorEmail: z.string().email().toLowerCase().optional(),
  donorPhone: z.string().max(20).optional(),
  fundId: z.string().cuid(),
  amount: z.number().positive().max(1000000),
  method: z.enum(['CASH', 'BANK_TRANSFER', 'MOBILE_BANKING']),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(500).optional(),
  months: z.array(z.string().regex(/^\d{4}-\d{2}$/)).optional(),
});

export const recordExpenseSchema = z.object({
  fundId: z.string().cuid(),
  amount: z.number().positive().max(1000000),
  category: z.string().min(2).max(100),
  counterpartyName: z.string().min(2).max(100),
  purpose: z.string().min(2).max(500),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  attachmentIds: z.array(z.string().cuid()).min(1),
});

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

export const recordDistributionSchema = z.object({
  fundId: z.string().cuid(),
  amount: z.number().positive().max(1000000),
  beneficiaryName: z.string().min(2).max(100),
  category: z.string().min(2).max(100).optional(),
  purpose: z.string().min(2).max(500),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  attachmentIds: z.array(z.string().cuid()).min(1),
});

export const reversalSchema = z.object({
  transactionId: z.string().cuid(),
  reason: z.string().min(5).max(500),
});

export const fundCreateSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(50).regex(/^[a-z0-9-]+$/),
  type: z.enum(['TEMPORARY']),
  description: z.string().max(2000).optional(),
  targetAmount: z.number().positive().max(10000000).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const fundUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(2000).optional(),
  targetAmount: z.number().positive().max(10000000).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(['ACTIVE', 'CLOSED']).optional(),
});

export const feeSettingSchema = z.object({
  kind: z.enum(['MONTHLY_CONTRIBUTION', 'MEMBERSHIP_FEE']),
  amount: z.number().positive().max(10000),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const memberStatusChangeSchema = z.object({
  memberProfileId: z.string().cuid(),
  status: z.enum(['SUSPENDED', 'RESIGNED', 'ACTIVE']),
  reason: z.string().min(5).max(500),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const adminInviteSchema = z.object({
  email: z.string().email().toLowerCase(),
  role: z.enum(['ADMIN']),
});

export const adminPromoteSchema = z.object({
  userId: z.string().cuid(),
  role: z.enum(['ADMIN', 'MEMBER']),
});

export const uploadTokenSchema = z.object({
  type: z.enum(['cms', 'applicant', 'attachment']),
  maxFiles: z.number().positive().max(5).optional(),
  maxSizeMB: z.number().positive().max(10).optional(),
  turnstileToken: z.string().optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().positive().default(1),
  limit: z.coerce.number().positive().max(100).default(20),
  search: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type MembershipApplicationInput = z.infer<typeof membershipApplicationSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type SetPasswordInput = z.infer<typeof setPasswordSchema>;
export type DonationInput = z.infer<typeof donationSchema>;
export type MonthlyContributionInput = z.infer<typeof monthlyContributionSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type RecordExpenseInput = z.infer<typeof recordExpenseSchema>;
export type RecordDistributionInput = z.infer<typeof recordDistributionSchema>;
export type ReversalInput = z.infer<typeof reversalSchema>;
export type FundCreateInput = z.infer<typeof fundCreateSchema>;
export type FundUpdateInput = z.infer<typeof fundUpdateSchema>;
export type FeeSettingInput = z.infer<typeof feeSettingSchema>;
export type MemberStatusChangeInput = z.infer<typeof memberStatusChangeSchema>;
export type AdminInviteInput = z.infer<typeof adminInviteSchema>;
export type AdminPromoteInput = z.infer<typeof adminPromoteSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;