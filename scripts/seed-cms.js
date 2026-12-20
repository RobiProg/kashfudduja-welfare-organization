import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding CMS content as admin...');

  const admin = await prisma.user.findFirst({
    where: { role: 'ADMIN' },
    select: { id: true, email: true },
  });

  // 1. SiteContent (Mission, Vision, History, Donate Intro, Footer)
  const siteContents = [
    {
      key: 'mission',
      title: 'Our Mission',
      content: {
        text: 'To uplift vulnerable families and communities across Bangladesh through dignified humanitarian relief, accessible education, primary healthcare, and transparent, Shariah-compliant Zakat stewardship.',
      },
    },
    {
      key: 'vision',
      title: 'Our Vision',
      content: {
        text: 'A compassionate and self-reliant society where every family lives with dignity, every child has the opportunity to learn, and charitable giving is accountable down to every taka.',
      },
    },
    {
      key: 'about_history',
      title: 'Our History',
      content: {
        text: 'Founded by dedicated community members in Dhaka, Kashfudduja Welfare Organization brings together monthly member contributions, general donations, and ring-fenced Zakat funds under a transparent, audited financial ledger.',
      },
    },
    {
      key: 'donate_intro',
      title: 'Give with Confidence',
      content: {
        text: 'Choose between our General Fund, Shariah-compliant Zakat Fund, or active seasonal campaigns. Every verified contribution generates an official receipt.',
      },
    },
    {
      key: 'footer',
      title: 'Kashfudduja Welfare Organization',
      content: {
        text: 'Serving humanity with compassion, integrity, and full financial transparency.',
      },
    },
  ];

  for (const item of siteContents) {
    await prisma.siteContent.upsert({
      where: { key: item.key },
      update: { title: item.title, content: item.content, isActive: true },
      create: { key: item.key, title: item.title, content: item.content, isActive: true },
    });
  }

  // 2. Hero Slides (idempotent replace by imageUrl check)
  const heroSlidesData = [
    {
      imageUrl: '/images/cms/hero-relief.jpg',
      headline: 'Bringing Dignified Relief to Families in Need',
      subHeadline:
        'Your Zakat and Sadaqah deliver essential food packages, clean water, and emergency support across Bangladesh.',
      ctaText: 'Donate Now',
      ctaLink: '/donate',
      sortOrder: 1,
      isActive: true,
    },
    {
      imageUrl: '/images/cms/hero-education.jpg',
      headline: 'Empowering Young Minds Through Education',
      subHeadline:
        'Sustaining community learning centers, scholarships, and school supplies for underprivileged children.',
      ctaText: 'Support Education',
      ctaLink: '/donate',
      sortOrder: 2,
      isActive: true,
    },
    {
      imageUrl: '/images/cms/hero-healthcare.jpg',
      headline: 'Compassionate Healthcare Within Reach',
      subHeadline:
        'Free community medical camps, essential medicines, and health screenings for underserved elders and families.',
      ctaText: 'Explore Our Work',
      ctaLink: '/about',
      sortOrder: 3,
      isActive: true,
    },
  ];

  for (const slide of heroSlidesData) {
    const existing = await prisma.heroSlide.findFirst({
      where: { imageUrl: slide.imageUrl },
    });
    if (existing) {
      await prisma.heroSlide.update({ where: { id: existing.id }, data: slide });
    } else {
      await prisma.heroSlide.create({ data: slide });
    }
  }

  // 3. Core Values
  const coreValuesData = [
    {
      title: 'Compassion',
      description: 'Serving every family with warmth, empathy, and respect for human dignity.',
      sortOrder: 1,
      isActive: true,
    },
    {
      title: 'Transparency',
      description: 'Append-only ledger tracking across every fund with member-accessible monthly summaries.',
      sortOrder: 2,
      isActive: true,
    },
    {
      title: 'Shariah Stewardship',
      description: 'Zakat funds are strictly isolated from operational expenses and distributed only to eligible Asnaf.',
      sortOrder: 3,
      isActive: true,
    },
  ];

  for (const val of coreValuesData) {
    const existing = await prisma.coreValue.findFirst({ where: { title: val.title } });
    if (existing) {
      await prisma.coreValue.update({ where: { id: existing.id }, data: val });
    } else {
      await prisma.coreValue.create({ data: val });
    }
  }

  // 4. Work Categories & Featured Work Items
  const categories = [
    { name: 'Emergency Relief', slug: 'emergency-relief', sortOrder: 1 },
    { name: 'Education', slug: 'education', sortOrder: 2 },
    { name: 'Healthcare', slug: 'healthcare', sortOrder: 3 },
  ];

  const categoryMap = new Map();
  for (const cat of categories) {
    const saved = await prisma.workCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder, isActive: true },
      create: { name: cat.name, slug: cat.slug, sortOrder: cat.sortOrder, isActive: true },
    });
    categoryMap.set(cat.slug, saved.id);
  }

  const workItemsData = [
    {
      categoryId: categoryMap.get('emergency-relief'),
      title: 'Monthly Family Food & Relief Packs',
      slug: 'monthly-family-food-relief-packs',
      description:
        'Delivering staple groceries, cooking essentials, and emergency flood relief kits directly to vulnerable households.',
      imageUrl: '/images/cms/hero-relief.jpg',
      date: new Date('2026-11-01T00:00:00Z'),
      isFeatured: true,
      isActive: true,
      sortOrder: 1,
    },
    {
      categoryId: categoryMap.get('education'),
      title: 'Community Learning & Scholarship Support',
      slug: 'community-learning-scholarship-support',
      description:
        'Providing textbooks, uniforms, and tuition stipends so children from low-income families stay in school.',
      imageUrl: '/images/cms/hero-education.jpg',
      date: new Date('2026-11-15T00:00:00Z'),
      isFeatured: true,
      isActive: true,
      sortOrder: 2,
    },
    {
      categoryId: categoryMap.get('healthcare'),
      title: 'Rural Medical & Elder Care Camps',
      slug: 'rural-medical-elder-care-camps',
      description:
        'Organizing free primary health checkups, blood pressure and diabetes screenings, and essential medicine support.',
      imageUrl: '/images/cms/hero-healthcare.jpg',
      date: new Date('2026-12-01T00:00:00Z'),
      isFeatured: true,
      isActive: true,
      sortOrder: 3,
    },
  ];

  for (const item of workItemsData) {
    await prisma.workItem.upsert({
      where: { slug: item.slug },
      update: item,
      create: item,
    });
  }

  // 5. Team Members
  const teamData = [
    {
      name: 'Board of Trustees',
      role: 'Governance & Shariah Oversight',
      bio: 'Oversees fund stewardship, annual budgeting, and strict Zakat distribution compliance.',
      sortOrder: 1,
      isActive: true,
    },
    {
      name: 'Program Operations Committee',
      role: 'Field Relief & Education',
      bio: 'Coordinates volunteer teams, school partnerships, and regional medical camps.',
      sortOrder: 2,
      isActive: true,
    },
    {
      name: 'Finance & Audit Desk',
      role: 'Transparent Ledger & Reporting',
      bio: 'Maintains receipted transaction records, monthly member reporting, and supporting documentation.',
      sortOrder: 3,
      isActive: true,
    },
  ];

  for (const tm of teamData) {
    const existing = await prisma.teamMember.findFirst({ where: { name: tm.name } });
    if (existing) {
      await prisma.teamMember.update({ where: { id: existing.id }, data: tm });
    } else {
      await prisma.teamMember.create({ data: tm });
    }
  }

  // 6. SEO Settings
  await prisma.seoSetting.upsert({
    where: { pagePath: '/' },
    update: {
      metaTitle: 'Kashfudduja Welfare Organization — Relief, Education & Zakat Stewardship',
      metaDescription:
        'Support community relief, education, healthcare, and Shariah-compliant Zakat distribution in Bangladesh with full financial transparency.',
    },
    create: {
      pagePath: '/',
      metaTitle: 'Kashfudduja Welfare Organization — Relief, Education & Zakat Stewardship',
      metaDescription:
        'Support community relief, education, healthcare, and Shariah-compliant Zakat distribution in Bangladesh with full financial transparency.',
    },
  });

  await prisma.seoSetting.upsert({
    where: { pagePath: '/about' },
    update: {
      metaTitle: 'About Us — Kashfudduja Welfare Organization',
      metaDescription:
        'Read our mission, vision, history, and core values guiding humanitarian relief and Zakat stewardship.',
    },
    create: {
      pagePath: '/about',
      metaTitle: 'About Us — Kashfudduja Welfare Organization',
      metaDescription:
        'Read our mission, vision, history, and core values guiding humanitarian relief and Zakat stewardship.',
    },
  });

  if (admin) {
    await prisma.auditLog.create({
      data: {
        userId: admin.id,
        action: 'CMS_UPDATE',
        entityType: 'SiteContent',
        newData: { seededHomepageCms: true, slides: 3, workItems: 3 },
      },
    });
  }

  console.log('CMS seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('CMS seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
