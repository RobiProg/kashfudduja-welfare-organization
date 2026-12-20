import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { MembershipStatus } from '@prisma/client';

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const searchParams = new URL(req.url).searchParams;
    const statusParam = searchParams.get('status');
    const status =
      statusParam === 'PENDING' || statusParam === 'APPROVED' || statusParam === 'REJECTED'
        ? (statusParam as MembershipStatus)
        : undefined;

    const where = status ? { status } : {};

    const applications = await prisma.membershipApplication.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        fullName: true,
        email: true,
        phone: true,
        address: true,
        nidNumber: true,
        occupation: true,
        reason: true,
        nidPhotoPublicId: true,
        photoPublicId: true,
        rejectionReason: true,
        reviewedById: true,
        reviewedAt: true,
        memberUserId: true,
        createdAt: true,
      },
    });

    return NextResponse.json(applications);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}