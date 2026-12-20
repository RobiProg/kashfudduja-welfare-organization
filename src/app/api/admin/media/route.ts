import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getSignedUrl } from '@/lib/cloudinary';

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const publicId = req.nextUrl.searchParams.get('publicId');
    if (!publicId || !publicId.startsWith('kwo/')) {
      return NextResponse.json({ error: 'Valid publicId required' }, { status: 400 });
    }

    const resourceType = publicId.toLowerCase().endsWith('.pdf') ? 'raw' : 'image';
    const url = getSignedUrl(publicId, 300, { resourceType, attachment: false });

    return NextResponse.json({ url });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to sign media URL' },
      { status: 400 }
    );
  }
}
