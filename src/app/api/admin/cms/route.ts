import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createAuditLog, AuditActions } from '@/lib/audit';
import { slugify } from '@/lib/utils';

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (session.user.role !== 'ADMIN') {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) };
  }
  return { userId: session.user.id };
}

export async function GET(): Promise<NextResponse> {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  try {
    const [siteContent, heroSlides, workCategories, workItems, teamMembers, coreValues, seoSettings] =
      await Promise.all([
        prisma.siteContent.findMany({ orderBy: { key: 'asc' } }),
        prisma.heroSlide.findMany({ orderBy: { sortOrder: 'asc' } }),
        prisma.workCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
        prisma.workItem.findMany({
          orderBy: [{ sortOrder: 'asc' }, { date: 'desc' }],
          include: { category: { select: { name: true } } },
        }),
        prisma.teamMember.findMany({ orderBy: { sortOrder: 'asc' } }),
        prisma.coreValue.findMany({ orderBy: { sortOrder: 'asc' } }),
        prisma.seoSetting.findMany({ orderBy: { pagePath: 'asc' } }),
      ]);

    return NextResponse.json({
      siteContent,
      heroSlides,
      workCategories,
      workItems,
      teamMembers,
      coreValues,
      seoSettings,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load CMS data' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const { entity, data } = body as { entity: string; data: Record<string, unknown> };

    if (entity === 'SiteContent') {
      const key = String(data.key || '').trim();
      if (!key) throw new Error('Key is required');
      const saved = await prisma.siteContent.upsert({
        where: { key },
        update: {
          title: (data.title as string) || null,
          content: (data.content ?? {}) as Prisma.InputJsonValue,
          isActive: data.isActive !== false,
        },
        create: {
          key,
          title: (data.title as string) || null,
          content: (data.content ?? {}) as Prisma.InputJsonValue,
          isActive: data.isActive !== false,
        },
      });
      await createAuditLog({
        userId: guard.userId,
        action: AuditActions.CMS_UPDATE,
        entityType: 'SiteContent',
        entityId: saved.id,
      });
      return NextResponse.json(saved);
    }

    if (entity === 'HeroSlide') {
      const created = await prisma.heroSlide.create({
        data: {
          imageUrl: String(data.imageUrl || ''),
          headline: (data.headline as string) || null,
          subHeadline: (data.subHeadline as string) || null,
          ctaText: (data.ctaText as string) || null,
          ctaLink: (data.ctaLink as string) || null,
          sortOrder: Number(data.sortOrder || 0),
          isActive: data.isActive !== false,
        },
      });
      await createAuditLog({
        userId: guard.userId,
        action: AuditActions.CMS_CREATE,
        entityType: 'HeroSlide',
        entityId: created.id,
      });
      return NextResponse.json(created);
    }

    if (entity === 'CoreValue') {
      const created = await prisma.coreValue.create({
        data: {
          title: String(data.title || ''),
          description: String(data.description || ''),
          iconName: (data.iconName as string) || null,
          sortOrder: Number(data.sortOrder || 0),
          isActive: data.isActive !== false,
        },
      });
      await createAuditLog({
        userId: guard.userId,
        action: AuditActions.CMS_CREATE,
        entityType: 'CoreValue',
        entityId: created.id,
      });
      return NextResponse.json(created);
    }

    if (entity === 'TeamMember') {
      const created = await prisma.teamMember.create({
        data: {
          name: String(data.name || ''),
          role: String(data.role || ''),
          bio: (data.bio as string) || null,
          imageUrl: (data.imageUrl as string) || null,
          sortOrder: Number(data.sortOrder || 0),
          isActive: data.isActive !== false,
        },
      });
      await createAuditLog({
        userId: guard.userId,
        action: AuditActions.CMS_CREATE,
        entityType: 'TeamMember',
        entityId: created.id,
      });
      return NextResponse.json(created);
    }

    if (entity === 'WorkCategory') {
      const name = String(data.name || '').trim();
      const created = await prisma.workCategory.create({
        data: {
          name,
          slug: slugify(String(data.slug || name)),
          sortOrder: Number(data.sortOrder || 0),
          isActive: data.isActive !== false,
        },
      });
      await createAuditLog({
        userId: guard.userId,
        action: AuditActions.CMS_CREATE,
        entityType: 'WorkCategory',
        entityId: created.id,
      });
      return NextResponse.json(created);
    }

    if (entity === 'WorkItem') {
      const title = String(data.title || '').trim();
      const created = await prisma.workItem.create({
        data: {
          categoryId: String(data.categoryId || ''),
          title,
          slug: slugify(String(data.slug || `${title}-${Date.now()}`)),
          description: String(data.description || ''),
          imageUrl: (data.imageUrl as string) || null,
          date: data.date ? new Date(String(data.date)) : new Date(),
          isFeatured: Boolean(data.isFeatured),
          isActive: data.isActive !== false,
          sortOrder: Number(data.sortOrder || 0),
          externalLink: (data.externalLink as string) || null,
        },
      });
      await createAuditLog({
        userId: guard.userId,
        action: AuditActions.CMS_CREATE,
        entityType: 'WorkItem',
        entityId: created.id,
      });
      return NextResponse.json(created);
    }

    if (entity === 'SeoSetting') {
      const pagePath = String(data.pagePath || '').trim();
      if (!pagePath) throw new Error('pagePath is required');
      const saved = await prisma.seoSetting.upsert({
        where: { pagePath },
        update: {
          metaTitle: (data.metaTitle as string) || null,
          metaDescription: (data.metaDescription as string) || null,
          ogTitle: (data.ogTitle as string) || null,
          ogDescription: (data.ogDescription as string) || null,
          ogImageUrl: (data.ogImageUrl as string) || null,
          canonicalUrl: (data.canonicalUrl as string) || null,
          robotsMeta: (data.robotsMeta as string) || null,
        },
        create: {
          pagePath,
          metaTitle: (data.metaTitle as string) || null,
          metaDescription: (data.metaDescription as string) || null,
          ogTitle: (data.ogTitle as string) || null,
          ogDescription: (data.ogDescription as string) || null,
          ogImageUrl: (data.ogImageUrl as string) || null,
          canonicalUrl: (data.canonicalUrl as string) || null,
          robotsMeta: (data.robotsMeta as string) || null,
        },
      });
      await createAuditLog({
        userId: guard.userId,
        action: AuditActions.CMS_UPDATE,
        entityType: 'SeoSetting',
        entityId: saved.id,
      });
      return NextResponse.json(saved);
    }

    return NextResponse.json({ error: 'Unknown CMS entity' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'CMS save failed' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const { entity, id, isActive } = body as { entity: string; id: string; isActive: boolean };

    if (entity === 'HeroSlide') {
      await prisma.heroSlide.update({ where: { id }, data: { isActive } });
    } else if (entity === 'CoreValue') {
      await prisma.coreValue.update({ where: { id }, data: { isActive } });
    } else if (entity === 'TeamMember') {
      await prisma.teamMember.update({ where: { id }, data: { isActive } });
    } else if (entity === 'WorkCategory') {
      await prisma.workCategory.update({ where: { id }, data: { isActive } });
    } else if (entity === 'WorkItem') {
      await prisma.workItem.update({ where: { id }, data: { isActive } });
    } else {
      return NextResponse.json({ error: 'Unknown CMS entity' }, { status: 400 });
    }

    await createAuditLog({
      userId: guard.userId,
      action: isActive ? AuditActions.CMS_PUBLISH : AuditActions.CMS_UNPUBLISH,
      entityType: entity,
      entityId: id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'CMS update failed' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest): Promise<NextResponse> {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  try {
    const entity = req.nextUrl.searchParams.get('entity');
    const id = req.nextUrl.searchParams.get('id');
    if (!entity || !id) {
      return NextResponse.json({ error: 'entity and id required' }, { status: 400 });
    }

    if (entity === 'HeroSlide') await prisma.heroSlide.delete({ where: { id } });
    else if (entity === 'CoreValue') await prisma.coreValue.delete({ where: { id } });
    else if (entity === 'TeamMember') await prisma.teamMember.delete({ where: { id } });
    else if (entity === 'WorkCategory') await prisma.workCategory.delete({ where: { id } });
    else if (entity === 'WorkItem') await prisma.workItem.delete({ where: { id } });
    else if (entity === 'SeoSetting') await prisma.seoSetting.delete({ where: { id } });
    else return NextResponse.json({ error: 'Unknown CMS entity' }, { status: 400 });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'CMS delete failed' },
      { status: 400 }
    );
  }
}
