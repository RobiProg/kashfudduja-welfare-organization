import { NextRequest, NextResponse } from 'next/server';
import { membershipStatusQuerySchema } from '@/lib/validations';
import { prisma } from '@/lib/prisma';
import { hashSecureToken } from '@/lib/utils';

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const searchParams = req.nextUrl.searchParams;
    const email = searchParams.get('email');
    const token = searchParams.get('token');

    if (token) {
      const tokenHash = hashSecureToken(token);
      const application = await prisma.membershipApplication.findUnique({
        where: { statusTokenHash: tokenHash },
        select: {
          status: true,
          fullName: true,
          rejectionReason: true,
          memberUserId: true,
        },
      });
      if (!application) return NextResponse.json({ error: 'Invalid token' }, { status: 404 });
      return NextResponse.json(application);
    }

    if (email) {
      const validated = membershipStatusQuerySchema.parse({ email });
      const application = await prisma.membershipApplication.findFirst({
        where: { email: validated.email },
        orderBy: { createdAt: 'desc' },
        select: {
          status: true,
          fullName: true,
          rejectionReason: true,
          memberUserId: true,
        },
      });
      if (!application) return NextResponse.json({ error: 'Not found' }, { status: 404 });
      return NextResponse.json(application);
    }

    return NextResponse.json({ error: 'Email or token required' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}