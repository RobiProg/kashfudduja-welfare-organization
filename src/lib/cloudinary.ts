import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export type UploadType = 'cms' | 'applicant' | 'attachment';

export interface UploadOptions {
  type: UploadType;
  maxSizeMB?: number;
  allowedFormats?: string[];
  folder?: string;
  tags?: string[];
}

const uploadConfigs: Record<UploadType, UploadOptions> = {
  cms: {
    type: 'cms',
    maxSizeMB: 5,
    allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
    folder: 'kwo/cms',
  },
  applicant: {
    type: 'applicant',
    maxSizeMB: 5,
    allowedFormats: ['jpg', 'jpeg', 'png'],
    folder: 'kwo/applications',
  },
  attachment: {
    type: 'attachment',
    maxSizeMB: 10,
    allowedFormats: ['jpg', 'jpeg', 'png', 'pdf'],
    folder: 'kwo/attachments',
  },
};

export function getUploadConfig(type: UploadType): UploadOptions {
  return uploadConfigs[type];
}

export async function uploadToCloudinary(
  file: Buffer,
  options: UploadOptions,
  publicId?: string
): Promise<{ publicId: string; url: string; format: string; width: number; height: number }> {
  const isPublicAsset = options.type === 'cms';

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder,
        public_id: publicId,
        resource_type: 'auto',
        allowed_formats: options.allowedFormats,
        max_file_size: (options.maxSizeMB ?? 10) * 1024 * 1024,
        type: isPublicAsset ? 'upload' : 'authenticated',
        access_mode: isPublicAsset ? 'public' : 'authenticated',
        tags: options.tags,
      },
      (error, result) => {
        if (error || !result) {
          reject(error || new Error('Upload failed'));
          return;
        }
        resolve({
          publicId: result.public_id,
          url: result.secure_url,
          format: result.format,
          width: result.width,
          height: result.height,
        });
      }
    );
    uploadStream.end(file);
  });
}

export async function deleteFromCloudinary(
  publicId: string,
  deliveryType: 'upload' | 'authenticated' = 'authenticated'
): Promise<boolean> {
  try {
    await cloudinary.uploader.destroy(publicId, { type: deliveryType });
    return true;
  } catch (error) {
    console.error('Cloudinary delete failed:', error);
    return false;
  }
}

export function getSignedUrl(
  publicId: string,
  expiresIn: number = 3600,
  options?: { format?: string; resourceType?: 'image' | 'raw' | 'video'; attachment?: boolean }
): string {
  const format = options?.format ?? '';
  return cloudinary.utils.private_download_url(publicId, format, {
    type: 'authenticated',
    resource_type: options?.resourceType ?? 'image',
    attachment: options?.attachment ?? false,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
  });
}

export function getAuthenticatedUrl(
  publicId: string,
  resourceType: 'image' | 'raw' | 'video' = 'image'
): string {
  return cloudinary.url(publicId, {
    type: 'authenticated',
    sign_url: true,
    secure: true,
    resource_type: resourceType,
  });
}
