import { NextRequest, NextResponse } from 'next/server';
import { getUploadConfig, uploadToCloudinary } from '@/lib/cloudinary';
import { checkRateLimit, getClientIdentifier, uploadRatelimit } from '@/lib/ratelimit';
import jwt from 'jsonwebtoken';

const UPLOAD_TOKEN_SECRET = process.env.UPLOAD_TOKEN_SECRET;

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const identifier = getClientIdentifier(req);
    const rate = await checkRateLimit(uploadRatelimit, `upload:${identifier}`);
    if (!rate.success) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    if (!UPLOAD_TOKEN_SECRET) {
      return NextResponse.json({ error: 'Upload service not configured' }, { status: 500 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const token = (formData.get('token') as string) || null;

    if (!file || !token) {
      return NextResponse.json({ error: 'File and token required' }, { status: 400 });
    }

    let payload: { type: string; maxFiles: number; maxSizeMB: number };
    try {
      payload = jwt.verify(token, UPLOAD_TOKEN_SECRET) as { type: string; maxFiles: number; maxSizeMB: number };
    } catch {
      return NextResponse.json({ error: 'Invalid upload token' }, { status: 401 });
    }

    if (payload.type !== 'applicant') {
      return NextResponse.json({ error: 'Invalid upload token type' }, { status: 401 });
    }

    const config = getUploadConfig('applicant');
    const contentType = file.type || '';
    const format = contentType.split('/')[1] || '';
    const allowedFormats = config.allowedFormats || ['jpg', 'jpeg', 'png'];
    if (!allowedFormats.includes(format)) {
      return NextResponse.json({ error: 'Only JPG, PNG allowed' }, { status: 400 });
    }

    if (file.size > payload.maxSizeMB * 1024 * 1024) {
      return NextResponse.json({ error: `File too large (max ${payload.maxSizeMB}MB)` }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await uploadToCloudinary(buffer, {
      type: 'applicant',
      folder: 'kwo/applications/pending',
      maxSizeMB: payload.maxSizeMB,
      allowedFormats: allowedFormats,
      tags: ['pending'],
    });

    return NextResponse.json({
      publicId: result.publicId,
      url: result.url,
      fileName: file.name,
      mimeType: contentType || null,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed' }, { status: 400 });
  }
}