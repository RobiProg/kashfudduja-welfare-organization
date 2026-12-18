import { prisma } from './prisma';
import { Prisma } from '@prisma/client';

export interface AuditLogInput {
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  oldData?: Prisma.InputJsonValue;
  newData?: Prisma.InputJsonValue;
  ipAddress?: string;
  userAgent?: string;
}

export async function createAuditLog(input: AuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        oldData: input.oldData,
        newData: input.newData,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
    });
  } catch (error) {
    console.error('Audit log creation failed:', error);
  }
}

export const AuditActions = {
  // Membership
  APPLICATION_SUBMIT: 'APPLICATION_SUBMIT',
  APPLICATION_APPROVE: 'APPLICATION_APPROVE',
  APPLICATION_REJECT: 'APPLICATION_REJECT',
  INVITE_SENT: 'INVITE_SENT',
  PASSWORD_SET: 'PASSWORD_SET',
  PASSWORD_RESET: 'PASSWORD_RESET',
  
  // Member Status
  MEMBER_SUSPEND: 'MEMBER_SUSPEND',
  MEMBER_RESIGN: 'MEMBER_RESIGN',
  MEMBER_REINSTATE: 'MEMBER_REINSTATE',
  
  // Admin Management
  ADMIN_PROMOTE: 'ADMIN_PROMOTE',
  ADMIN_DEMOTE: 'ADMIN_DEMOTE',
  ADMIN_INVITE: 'ADMIN_INVITE',
  
  // Funds
  FUND_CREATE: 'FUND_CREATE',
  FUND_UPDATE: 'FUND_UPDATE',
  FUND_CLOSE: 'FUND_CLOSE',
  FUND_REOPEN: 'FUND_REOPEN',
  
  // Finance
  PAYMENT_RECORD: 'PAYMENT_RECORD',
  EXPENSE_RECORD: 'EXPENSE_RECORD',
  DISTRIBUTION_RECORD: 'DISTRIBUTION_RECORD',
  TRANSACTION_REVERSE: 'TRANSACTION_REVERSE',
  FEE_SETTING_CREATE: 'FEE_SETTING_CREATE',
  FEE_SETTING_UPDATE: 'FEE_SETTING_UPDATE',
  
  // CMS
  CMS_CREATE: 'CMS_CREATE',
  CMS_UPDATE: 'CMS_UPDATE',
  CMS_PUBLISH: 'CMS_PUBLISH',
  CMS_UNPUBLISH: 'CMS_UNPUBLISH',
  
  // Settings
  SETTINGS_UPDATE: 'SETTINGS_UPDATE',
} as const;