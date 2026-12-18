import { DefaultSession } from 'next-auth';
import { JWT, DefaultJWT } from 'next-auth/jwt';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      role: string;
    } & DefaultSession['user'];
  }
  
  interface User {
    id: string;
    role: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id: string;
    role: string;
  }
}

export type UserRole = 'ADMIN' | 'MEMBER';
export type MembershipStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type MemberStatus = 'ACTIVE' | 'SUSPENDED' | 'RESIGNED';
export type FundType = 'GENERAL' | 'ZAKAT' | 'TEMPORARY';
export type FundStatus = 'ACTIVE' | 'CLOSED';
export type PaymentMethod = 'PAYSTATION' | 'CASH' | 'BANK_TRANSFER' | 'MOBILE_BANKING';
export type TransactionKind = 
  | 'DONATION' 
  | 'MEMBERSHIP_FEE' 
  | 'MONTHLY_CONTRIBUTION' 
  | 'EXPENSE' 
  | 'DISTRIBUTION' 
  | 'FUND_CLOSURE_TRANSFER';
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';
export type LedgerDirection = 'CREDIT' | 'DEBIT';
export type FeeKind = 'MONTHLY_CONTRIBUTION' | 'MEMBERSHIP_FEE';

export interface MemberWithProfile {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  image: string | null;
  memberProfile: {
    id: string;
    memberId: string;
    status: MemberStatus;
    phone: string | null;
    address: string | null;
    nidNumber: string | null;
    occupation: string | null;
    photoPublicId: string | null;
    joinDate: Date;
    contributionStartMonth: Date;
    membershipFeeTxId: string | null;
  } | null;
}

export interface ApplicationWithDetails {
  id: string;
  status: MembershipStatus;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  nidNumber: string;
  occupation: string;
  reason: string | null;
  nidPhotoPublicId: string | null;
  photoPublicId: string | null;
  rejectionReason: string | null;
  reviewedById: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TransactionWithRelations {
  id: string;
  receiptNo: string | null;
  kind: TransactionKind;
  status: TransactionStatus;
  method: PaymentMethod;
  fundId: string;
  fund: {
    id: string;
    name: string;
    type: FundType;
  };
  counterFundId: string | null;
  counterFund: {
    id: string;
    name: string;
  } | null;
  amount: number;
  memberUserId: string | null;
  member: {
    id: string;
    name: string | null;
    email: string;
    memberProfile: {
      memberId: string;
    } | null;
  } | null;
  donorName: string | null;
  donorEmail: string | null;
  donorPhone: string | null;
  isAnonymous: boolean;
  counterpartyName: string | null;
  category: string | null;
  purpose: string | null;
  gatewayInvoice: string | null;
  gatewayTrxId: string | null;
  gatewayPayload: Record<string, unknown> | null;
  idempotencyKey: string | null;
  recordedById: string | null;
  recordedBy: {
    id: string;
    name: string | null;
  } | null;
  occurredOn: Date;
  note: string | null;
  reversalOfId: string | null;
  reversalOf: TransactionWithRelations | null;
  reversedBy: TransactionWithRelations | null;
  reversalReason: string | null;
  receiptEmailedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  contributions: {
    id: string;
    periodMonth: Date;
    amount: number;
    feeDue: number;
  }[];
  ledgerEntries: {
    id: string;
    direction: LedgerDirection;
    amount: number;
    fundId: string;
    entryDate: Date;
    description: string;
  }[];
  attachments: {
    id: string;
    publicId: string;
    fileName: string | null;
    mimeType: string | null;
  }[];
}

export interface FundWithBalance {
  id: string;
  slug: string;
  name: string;
  type: FundType;
  status: FundStatus;
  isSystem: boolean;
  description: string | null;
  targetAmount: number | null;
  startDate: Date;
  endDate: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  balance: number;
}

export interface MonthlySummary {
  month: string;
  revenue: number;
  expense: number;
  net: number;
}

export interface YearlySummary {
  year: number;
  months: MonthlySummary[];
  totalRevenue: number;
  totalExpense: number;
  totalNet: number;
}

export interface MemberContributionSummary {
  memberUserId: string;
  memberName: string;
  memberId: string;
  months: {
    month: string;
    feeDue: number;
    amountPaid: number;
    status: 'PAID' | 'PARTIAL' | 'DUE';
  }[];
  totalPaid: number;
  totalDue: number;
}

export interface DashboardStats {
  totalMembers: number;
  activeMembers: number;
  pendingApplications: number;
  generalFundBalance: number;
  zakatFundBalance: number;
  tempFundsCount: number;
  recentTransactions: TransactionWithRelations[];
}