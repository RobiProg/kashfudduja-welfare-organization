import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { promoteToAdmin, demoteFromAdmin, inviteAdmin } from '@/lib/finance';
import { sendInviteEmail, appUrl } from '@/lib/email';
import { adminInviteSchema, adminPromoteSchema } from '@/lib/validations';
import { prisma } from '@/lib/prisma';

async function getSessionUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  if (session.user.role !== 'ADMIN') return null;
  return session.user;
}

export async function GET(): Promise<NextResponse> {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const [admins, members] = await Promise.all([
      prisma.user.findMany({
        where: { role: 'ADMIN' },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          role: true,
          createdAt: true,
          memberProfile: { select: { memberId: true, status: true } },
        },
      }),
      prisma.user.findMany({
        where: { role: 'MEMBER' },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          role: true,
          createdAt: true,
          memberProfile: { select: { memberId: true, status: true } },
        },
      }),
    ]);

    return NextResponse.json({ admins, members, currentUserId: sessionUser.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const validated = adminInviteSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json({ error: 'Invalid invite data' }, { status: 400 });
    }

    const { email, role } = validated.data;
    const lowerEmail = email.toLowerCase();

    const existing = await prisma.user.findUnique({
      where: { email: lowerEmail },
    });
    if (existing) {
      return NextResponse.json({ error: 'User already exists' }, { status: 409 });
    }

    const token = await inviteAdmin(lowerEmail, sessionUser.id);
    const emailSent = await sendInviteEmail(lowerEmail, token, role);
    const setPasswordUrl = `${appUrl}/set-password/${token}`;

    return NextResponse.json({ success: true, emailSent, setPasswordUrl });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const validated = adminPromoteSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json({ error: 'Invalid promote data' }, { status: 400 });
    }

    const { userId, role } = validated.data;

    if (role === 'MEMBER' && userId === sessionUser.id) {
      return NextResponse.json({ error: 'Cannot demote yourself' }, { status: 400 });
    }

    if (role === 'ADMIN') {
      await promoteToAdmin(userId, sessionUser.id);
    } else {
      await demoteFromAdmin(userId, sessionUser.id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}
