import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getUploadConfig, uploadToCloudinary } from '@/lib/cloudinary';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const type = ((formData.get('type') as string) || 'attachment') as 'cms' | 'attachment';

    if (!file) {
      return NextResponse.json({ error: 'File required' }, { status: 400 });
    }
    if (type !== 'cms' && type !== 'attachment') {
      return NextResponse.json({ error: 'Invalid upload type' }, { status: 400 });
    }

    const config = getUploadConfig(type);
    const contentType = file.type || '';
    const format = contentType.split('/')[1] || '';
    const allowedFormats = config.allowedFormats || ['jpg', 'jpeg', 'png', 'pdf'];

    if (!allowedFormats.includes(format.toLowerCase())) {
      return NextResponse.json(
        { error: `Allowed formats: ${allowedFormats.join(', ')}` },
        { status: 400 }
      );
    }

    const maxBytes = (config.maxSizeMB ?? 10) * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File too large (max ${config.maxSizeMB}MB)` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadToCloudinary(buffer, config);

    return NextResponse.json({
      publicId: result.publicId,
      url: result.url,
      fileName: file.name,
      mimeType: contentType || null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 400 }
    );
  }
}
