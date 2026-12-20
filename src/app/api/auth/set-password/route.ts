import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashSecureToken } from '@/lib/utils';
import bcrypt from 'bcryptjs';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { setPasswordSchema } from '@/lib/validations';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = await req.json();
    const validated = setPasswordSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json({ error: 'Invalid password' }, { status: 400 });
    }

    const { token, password } = validated.data;
    const tokenHash = hashSecureToken(token);
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const passwordToken = await tx.passwordToken.findUnique({
        where: { tokenHash },
      });

      if (!passwordToken || passwordToken.usedAt || passwordToken.expiresAt <= now) {
        return { ok: false as const, status: 400, error: 'Invalid or expired token' };
      }

      const user = await tx.user.findUnique({
        where: { id: passwordToken.userId },
      });

      if (!user) {
        return { ok: false as const, status: 404, error: 'User not found' };
      }

      if (passwordToken.purpose === 'INVITE' && user.passwordHash) {
        return { ok: false as const, status: 400, error: 'Password already set' };
      }

      const consumed = await tx.passwordToken.updateMany({
        where: {
          id: passwordToken.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (consumed.count !== 1) {
        return { ok: false as const, status: 400, error: 'Invalid or expired token' };
      }

      const passwordHash = await bcrypt.hash(password, 12);

      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      await tx.passwordToken.updateMany({
        where: {
          userId: user.id,
          usedAt: null,
          id: { not: passwordToken.id },
        },
        data: { usedAt: now },
      });

      return { ok: true as const, userId: user.id, purpose: passwordToken.purpose };
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await createAuditLog({
      userId: result.userId,
      action: result.purpose === 'RESET' ? AuditActions.PASSWORD_RESET : AuditActions.PASSWORD_SET,
      entityType: 'User',
      entityId: result.userId,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}
