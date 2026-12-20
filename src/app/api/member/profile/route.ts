import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createAuditLog } from '@/lib/audit';
import { z } from 'zod';

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100),
  phone: z.string().min(6).max(20).optional().or(z.literal('')),
  address: z.string().min(5).max(500).optional().or(z.literal('')),
  occupation: z.string().min(2).max(100).optional().or(z.literal('')),
});

export async function GET(): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        memberProfile: {
          select: {
            id: true,
            memberId: true,
            status: true,
            phone: true,
            address: true,
            nidNumber: true,
            occupation: true,
            joinDate: true,
            contributionStartMonth: true,
            membershipFeeTxId: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load profile' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const validated = updateProfileSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { memberProfile: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: session.user.id },
        data: { name: validated.name.trim() },
      });

      if (existing.memberProfile) {
        await tx.memberProfile.update({
          where: { userId: session.user.id },
          data: {
            phone: validated.phone || null,
            address: validated.address || null,
            occupation: validated.occupation || null,
          },
        });
      }
    });

    await createAuditLog({
      userId: session.user.id,
      action: 'PROFILE_UPDATE',
      entityType: 'User',
      entityId: session.user.id,
      newData: validated,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update profile' },
      { status: 400 }
    );
  }
}
