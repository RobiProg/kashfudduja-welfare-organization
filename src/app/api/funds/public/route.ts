import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(): Promise<NextResponse> {
  try {
    const funds = await prisma.fund.findMany({
      where: { status: 'ACTIVE' },
      orderBy: [{ isSystem: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        type: true,
        description: true,
        targetAmount: true,
        endDate: true,
      },
    });

    return NextResponse.json(
      funds.map((f) => ({
        ...f,
        targetAmount: f.targetAmount ? Number(f.targetAmount) : null,
      }))
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load funds' },
      { status: 500 }
    );
  }
}
