import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';

export async function getCmsSeoMetadata(
  pagePath: string,
  fallback: { title: string; description: string }
): Promise<Metadata> {
  try {
    const seo = await prisma.seoSetting.findUnique({
      where: { pagePath },
    });

    if (!seo) {
      return {
        title: fallback.title,
        description: fallback.description,
      };
    }

    return {
      title: seo.metaTitle || fallback.title,
      description: seo.metaDescription || fallback.description,
      alternates: seo.canonicalUrl ? { canonical: seo.canonicalUrl } : undefined,
      robots: seo.robotsMeta || undefined,
      openGraph: {
        title: seo.ogTitle || seo.metaTitle || fallback.title,
        description: seo.ogDescription || seo.metaDescription || fallback.description,
        images: seo.ogImageUrl ? [seo.ogImageUrl] : undefined,
      },
    };
  } catch {
    return {
      title: fallback.title,
      description: fallback.description,
    };
  }
}
