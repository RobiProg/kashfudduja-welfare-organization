import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Globe2,
  GraduationCap,
  HandHeart,
  Heart,
  Quote,
  ShieldCheck,
  Sprout,
  Star,
  Users,
} from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getFundBalance } from '@/lib/finance';
import { getCmsSeoMetadata } from '@/lib/seo';
import { formatCurrency } from '@/lib/utils';
import { HeroSlider } from '@/components/public/hero-slider';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return getCmsSeoMetadata('/', {
    title: 'Kashfudduja Welfare Organization',
    description:
      'Serving humanity with compassion through transparent charitable programs and Shariah-compliant Zakat stewardship.',
  });
}

function getFundLabel(type: string) {
  if (type === 'GENERAL') return 'General Welfare Fund';
  if (type === 'ZAKAT') return 'Ring-Fenced Zakat (Asnaf Only)';
  return 'Targeted Relief Campaign';
}

const ACTION_BADGES = [
  { bg: 'bg-[#27793b]', icon: GraduationCap },
  { bg: 'bg-[#2577c8]', icon: Heart },
  { bg: 'bg-[#2f9e59]', icon: Sprout },
  { bg: 'bg-[#e09b1f]', icon: Users },
  { bg: 'bg-[#c93838]', icon: HandHeart },
];

const FALLBACK_ACTIONS = [
  {
    id: 'fallback-education',
    title: 'Education & Scholarships',
    description:
      'Providing school supplies, tuition support, and learning access so children can build a self-reliant future.',
    imageUrl: '/images/cms/hero-education.jpg',
    categoryName: 'Education',
  },
  {
    id: 'fallback-healthcare',
    title: 'Primary Healthcare',
    description:
      'Facilitating essential medical camps, maternal support, and urgent treatment grants for underserved families.',
    imageUrl: '/images/cms/hero-healthcare.jpg',
    categoryName: 'Healthcare',
  },
  {
    id: 'fallback-relief',
    title: 'Emergency & Zakat Relief',
    description:
      'Rapid food distribution, seasonal aid, and Shariah-compliant Zakat assistance delivered with full accountability.',
    imageUrl: '/images/cms/hero-relief.jpg',
    categoryName: 'Humanitarian Aid',
  },
  {
    id: 'fallback-empowerment',
    title: 'Community Empowerment',
    description:
      'Supporting widows, small family livelihoods, and local self-reliance initiatives backed by regular members.',
    imageUrl: '/images/cms/hero-education.jpg',
    categoryName: 'Empowerment',
  },
];

const COMMUNITY_VOICES = [
  {
    quote:
      'Every taka contributed by members and donors goes into a structured, verifiable ledger. Seeing official receipts gives real confidence.',
    author: 'Community Member',
    role: 'Monthly Contributor, Dhaka',
    initials: 'CM',
  },
  {
    quote:
      'Keeping Zakat funds strictly separated from administrative expenses makes it easy to fulfill charitable obligations with peace of mind.',
    author: 'Zakat Donor',
    role: 'Annual Supporter',
    initials: 'ZD',
  },
  {
    quote:
      'Our community healthcare and seasonal food drives reach families quickly because members collaborate consistently throughout the year.',
    author: 'Field Volunteer',
    role: 'Relief Coordinator',
    initials: 'FV',
  },
];

export default async function HomePage() {
  const [
    heroSlides,
    activeFunds,
    workItems,
    siteContents,
    activeMembersCount,
    completedTxCount,
  ] = await Promise.all([
    prisma.heroSlide.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }).catch(() => []),
    prisma.fund
      .findMany({
        where: { status: 'ACTIVE' },
        orderBy: [{ isSystem: 'desc' }, { createdAt: 'desc' }],
        take: 6,
      })
      .catch(() => []),
    prisma.workItem
      .findMany({
        where: { isActive: true },
        orderBy: [{ isFeatured: 'desc' }, { sortOrder: 'asc' }],
        take: 5,
        include: { category: true },
      })
      .catch(() => []),
    prisma.siteContent
      .findMany({ where: { isActive: true, key: { in: ['mission', 'vision'] } } })
      .catch(() => []),
    prisma.memberProfile.count({ where: { status: 'ACTIVE' } }).catch(() => 0),
    prisma.transaction.count({ where: { status: 'COMPLETED' } }).catch(() => 0),
  ]);

  const fundsWithBalance = await Promise.all(
    activeFunds.map(async (fund) => ({
      ...fund,
      targetAmount: fund.targetAmount ? Number(fund.targetAmount) : null,
      balance: await getFundBalance(fund.id).catch(() => 0),
    }))
  );

  const mission = siteContents.find((c) => c.key === 'mission');
  const vision = siteContents.find((c) => c.key === 'vision');

  const actionCards =
    workItems.length >= 3
      ? workItems.map((w) => ({
          id: w.id,
          title: w.title,
          description: w.description,
          imageUrl: w.imageUrl || '/images/cms/hero-relief.jpg',
          categoryName: w.category.name,
        }))
      : [
          ...workItems.map((w) => ({
            id: w.id,
            title: w.title,
            description: w.description,
            imageUrl: w.imageUrl || '/images/cms/hero-relief.jpg',
            categoryName: w.category.name,
          })),
          ...FALLBACK_ACTIONS.slice(0, Math.max(0, 4 - workItems.length)),
        ];

  const missionHeroImage =
    workItems.find((w) => w.imageUrl)?.imageUrl || '/images/cms/hero-healthcare.jpg';

  return (
    <div className="flex flex-col bg-white">
      {/* Section 1: Full-bleed Photo Hero + Quick Donate Card + Overlapping Action Strip */}
      <HeroSlider
        slides={heroSlides}
        funds={fundsWithBalance.map((f) => ({ id: f.id, name: f.name, type: f.type }))}
        activeMemberCount={activeMembersCount}
      />

      {/* Section 2: Our Areas of Action */}
      <section id="areas" className="pt-20 pb-16 lg:pt-24 lg:pb-20 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
            <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#163322]">
              Our areas of action
            </h2>
            <p className="text-sm sm:text-base text-[#4b5b51] leading-relaxed">
              We focus on essential humanitarian pillars to create lasting, dignified impact across vulnerable communities.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {actionCards.slice(0, 4).map((item, idx) => {
              const badge = ACTION_BADGES[idx % ACTION_BADGES.length];
              const IconComponent = badge.icon;
              return (
                <article
                  key={item.id}
                  className="group rounded-2xl border border-[#e3eae5] bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
                >
                  <div className="h-44 w-full overflow-hidden bg-[#eef2ee]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  </div>
                  <div className="px-5 pb-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div
                        className={`-mt-6 mb-3 relative z-10 inline-flex h-12 w-12 items-center justify-center rounded-xl ${badge.bg} text-white shadow-md ring-4 ring-white`}
                      >
                        <IconComponent className="h-5 w-5" />
                      </div>
                      <h3 className="text-base font-bold text-[#163322] mb-1.5">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4b5b51] leading-relaxed line-clamp-3">
                        {item.description}
                      </p>
                    </div>
                    <div className="pt-4 mt-2">
                      <Link
                        href="/donate"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#27793b] hover:text-[#163322] transition-colors"
                      >
                        <span>Support {item.categoryName}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: 50/50 Split Mission & Vision Band (Soft Sage Mist) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 border-y border-[#e3eae5]">
        <div className="relative min-h-[340px] lg:min-h-[500px] bg-[#163322]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={missionHeroImage}
            alt="Kashfudduja field stewardship"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="bg-[#eef2ee] px-6 py-12 sm:px-12 lg:px-16 lg:py-16 flex flex-col justify-center">
          <div className="max-w-xl space-y-6">
            <div className="space-y-2.5">
              <p className="text-xs font-bold tracking-wider uppercase text-[#27793b]">
                Our Mission &amp; Vision
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#163322] leading-[1.15]">
                Acting with heart,{' '}
                <span className="text-[#27793b]">transforming lives</span>
              </h2>
              <p className="text-sm sm:text-[15px] text-[#3d4d43] leading-relaxed">
                {(mission?.content as { text?: string } | undefined)?.text ||
                  'To uplift vulnerable families across Bangladesh through dignified humanitarian relief, accessible education, primary healthcare, and transparent Zakat stewardship.'}
              </p>
              <p className="text-sm text-[#4b5b51] leading-relaxed">
                <strong className="text-[#163322] font-semibold">Our Vision:</strong>{' '}
                {(vision?.content as { text?: string } | undefined)?.text ||
                  'A compassionate, self-reliant society where families live with dignity and charitable giving is accountable down to every taka.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#dce4de] text-[#27793b] shadow-2xs">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#163322]">Total Transparency</h3>
                  <p className="text-xs text-[#4b5b51] leading-relaxed mt-0.5">
                    Append-only fund ledger with numbered PDF receipts on every verified contribution.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#dce4de] text-[#27793b] shadow-2xs">
                  <BarChart3 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#163322]">Measurable Impact</h3>
                  <p className="text-xs text-[#4b5b51] leading-relaxed mt-0.5">
                    Track real-time fund balances and monthly member distributions clearly.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#dce4de] text-[#27793b] shadow-2xs">
                  <Sprout className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#163322]">Ring-Fenced Zakat</h3>
                  <p className="text-xs text-[#4b5b51] leading-relaxed mt-0.5">
                    Administrative expenses are blocked on Zakat funds; distributions require Asnaf verification.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#dce4de] text-[#27793b] shadow-2xs">
                  <Users className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#163322]">Engaged Members</h3>
                  <p className="text-xs text-[#4b5b51] leading-relaxed mt-0.5">
                    Committed members participate monthly to sustain continuous field relief.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Button
                asChild
                className="rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white px-6 font-semibold"
              >
                <Link href="/about">Learn more about our mission</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Our Impact in Numbers (Dark Canopy Band) */}
      <section className="relative overflow-hidden bg-[#163322] text-white py-16 lg:py-20">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-15"
          style={{ backgroundImage: "url('/images/cms/hero-relief.jpg')" }}
        />
        <div className="relative z-10 container mx-auto px-4">
          <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-center text-white mb-12">
            Our impact in numbers
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 max-w-5xl mx-auto text-center">
            <div className="space-y-2">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white mx-auto">
                <Users className="h-6 w-6" />
              </div>
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums">
                {activeMembersCount > 0 ? `${activeMembersCount}+` : 'Active'}
              </p>
              <p className="text-xs sm:text-sm text-white/80">Registered Members</p>
            </div>

            <div className="space-y-2">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white mx-auto">
                <Heart className="h-6 w-6 fill-current" />
              </div>
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums">
                {completedTxCount > 0 ? `${completedTxCount}+` : 'Verified'}
              </p>
              <p className="text-xs sm:text-sm text-white/80">Completed Receipts</p>
            </div>

            <div className="space-y-2">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white mx-auto">
                <Globe2 className="h-6 w-6" />
              </div>
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums">
                {fundsWithBalance.length}
              </p>
              <p className="text-xs sm:text-sm text-white/80">Active Charitable Funds</p>
            </div>

            <div className="space-y-2">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white mx-auto">
                <Sprout className="h-6 w-6" />
              </div>
              <p className="font-editorial text-3xl sm:text-4xl font-bold tabular-nums">
                {actionCards.length}
              </p>
              <p className="text-xs sm:text-sm text-white/80">Focus Areas</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Active Charitable Funds & Community Voices */}
      <section className="py-16 lg:py-20 bg-[#f6f8f6] border-b border-[#e3eae5]">
        <div className="container mx-auto px-4 space-y-16">
          {/* Active Funds */}
          <div>
            <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
              <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#163322]">
                Active charitable funds
              </h2>
              <p className="text-sm sm:text-base text-[#4b5b51]">
                Choose a ring-fenced fund to support directly online via Paystation or offline transfer.
              </p>
            </div>

            {fundsWithBalance.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
                {fundsWithBalance.map((fund) => {
                  const progress =
                    fund.targetAmount && fund.targetAmount > 0
                      ? Math.min(100, Math.round((fund.balance / fund.targetAmount) * 100))
                      : null;
                  return (
                    <div
                      key={fund.id}
                      className="rounded-2xl border border-[#e3eae5] bg-white p-6 shadow-xs flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-2.5">
                        <span className="inline-block rounded-md bg-[#eef4ef] px-2.5 py-1 text-[11px] font-bold text-[#27793b]">
                          {getFundLabel(fund.type)}
                        </span>
                        <h3 className="text-lg font-bold text-[#163322]">{fund.name}</h3>
                        <p className="text-xs sm:text-sm text-[#4b5b51] leading-relaxed">
                          {fund.description ||
                            'Supporting eligible recipients and transparent community welfare programs.'}
                        </p>
                      </div>

                      <div className="space-y-3 pt-4 border-t border-[#eef2ee]">
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs text-[#5c6d63]">Current balance</span>
                          <span className="text-lg font-bold text-[#163322] tabular-nums">
                            {formatCurrency(fund.balance)}
                          </span>
                        </div>

                        {fund.targetAmount !== null && progress !== null && (
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] text-[#5c6d63] tabular-nums">
                              <span>{progress}% funded</span>
                              <span>Target {formatCurrency(fund.targetAmount)}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#eef2ee] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#27793b]"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>
                        )}

                        <Button
                          asChild
                          variant="outline"
                          className="w-full rounded-lg border-[#d5dfd8] text-[#163322] hover:bg-[#eef4ef] hover:text-[#27793b] font-semibold"
                        >
                          <Link href={`/donate?fundId=${fund.id}`}>
                            Contribute to {fund.name}
                          </Link>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#e3eae5] bg-white p-8 text-center text-sm text-[#4b5b51] max-w-2xl mx-auto">
                Active funds will appear here once initialized by an administrator.
              </div>
            )}
          </div>

          {/* Community Voices Strip matching reference quote cards */}
          <div className="max-w-6xl mx-auto">
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-center text-[#163322] mb-8">
              Community trust &amp; stewardship
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {COMMUNITY_VOICES.map((voice) => (
                <div
                  key={voice.author}
                  className="rounded-2xl border border-[#e3eae5] bg-white p-6 shadow-xs flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <Quote className="h-5 w-5 text-[#27793b]/50" />
                    <p className="text-xs sm:text-sm text-[#3d4d43] leading-relaxed">
                      {voice.quote}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#eef4ef] text-xs font-bold text-[#27793b]">
                        {voice.initials}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#163322]">{voice.author}</p>
                        <p className="text-[11px] text-[#5c6d63]">{voice.role}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {[0, 1, 2, 3, 4].map((star) => (
                        <Star key={star} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Split Engagement Banner above Footer */}
      <section className="relative overflow-hidden bg-white border-b border-[#e3eae5]">
        <div className="relative container mx-auto px-4 py-14 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
            <div className="lg:col-span-6 relative z-10 space-y-4">
              <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-[#163322] leading-tight">
                Stay informed,{' '}
                <span className="text-[#27793b]">stay engaged</span>
              </h2>
              <p className="text-sm text-[#4b5b51] leading-relaxed max-w-md">
                Join our welfare community as an active member, check an application status, or contribute directly to seasonal relief drives.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  className="rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white px-6 font-semibold"
                >
                  <Link href="/membership/apply" className="inline-flex items-center gap-2">
                    <span>Become a Member</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="rounded-lg border-[#d5dfd8] text-[#163322] px-5 font-semibold"
                >
                  <Link href="/membership/status">Check Application Status</Link>
                </Button>
              </div>
              <p className="text-[11px] text-[#5c6d63]">
                Instant email confirmation, secure Paystation checkout, and numbered PDF receipts.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-56 sm:h-64 rounded-2xl overflow-hidden border border-[#e3eae5]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/cms/hero-education.jpg"
                  alt="Children supported by Kashfudduja Welfare Organization"
                  className="h-full w-full object-cover"
                />
                <div
                  className="hidden lg:block absolute inset-y-0 left-0 w-24"
                  style={{
                    background: 'linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 100%)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
