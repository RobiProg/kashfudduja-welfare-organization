import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { MemberStatus } from '@prisma/client';

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const search = req.nextUrl.searchParams.get('search')?.trim() || '';
    const statusParam = req.nextUrl.searchParams.get('status') || '';
    const status =
      statusParam === 'ACTIVE' || statusParam === 'SUSPENDED' || statusParam === 'RESIGNED'
        ? (statusParam as MemberStatus)
        : undefined;

    const members = await prisma.memberProfile.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { memberId: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
                { user: { name: { contains: search, mode: 'insensitive' } } },
                { user: { email: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      orderBy: { joinDate: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json(
      members.map((m) => ({
        id: m.id,
        userId: m.userId,
        memberId: m.memberId,
        status: m.status,
        phone: m.phone,
        address: m.address,
        nidNumber: m.nidNumber,
        occupation: m.occupation,
        joinDate: m.joinDate,
        contributionStartMonth: m.contributionStartMonth,
        membershipFeePaid: Boolean(m.membershipFeeTxId),
        user: m.user,
      }))
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load members' },
      { status: 500 }
    );
  }
}
