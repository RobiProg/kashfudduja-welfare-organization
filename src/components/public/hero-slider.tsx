"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  HandHeart,
  Heart,
  Lock,
  Sprout,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface HeroSlideItem {
  id: string;
  imageUrl: string;
  headline: string | null;
  subHeadline: string | null;
  ctaText: string | null;
  ctaLink: string | null;
}

export interface HeroFundOption {
  id: string;
  name: string;
  type: string;
}

interface HeroSliderProps {
  slides: HeroSlideItem[];
  funds?: HeroFundOption[];
  activeMemberCount?: number;
}

const QUICK_AMOUNTS = [500, 1000, 2500, 5000];
const BAR_AMOUNTS = [500, 1000, 2500, 5000, 10000];

function splitHeadline(text: string): { lead: string; accent: string } {
  const words = text.trim().split(/\s+/);
  if (words.length <= 2) {
    return { lead: '', accent: text };
  }
  const splitAt = Math.max(words.length - 2, 1);
  return {
    lead: words.slice(0, splitAt).join(' '),
    accent: words.slice(splitAt).join(' '),
  };
}

export function HeroSlider({ slides, funds = [], activeMemberCount = 0 }: HeroSliderProps) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [cardAmount, setCardAmount] = useState<number>(1000);
  const [activeTab, setActiveTab] = useState<'donate' | 'sponsor' | 'member'>('donate');
  const [selectedFundId, setSelectedFundId] = useState<string>(funds[0]?.id || '');
  const [barAmount, setBarAmount] = useState<number>(1000);
  const [frequency, setFrequency] = useState<'ONE_TIME' | 'ZAKAT'>('ONE_TIME');

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const effectiveFundId =
    activeTab === 'sponsor'
      ? funds.find((f) => f.type === 'ZAKAT')?.id || selectedFundId || funds[0]?.id || ''
      : selectedFundId || funds[0]?.id || '';

  const effectiveSlides: HeroSlideItem[] =
    slides.length > 0
      ? slides
      : [
          {
            id: 'default-hero',
            imageUrl: '/images/cms/hero-relief.jpg',
            headline: 'Together, let us build a better world',
            subHeadline:
              'Every day we work to uplift vulnerable families across Bangladesh through education, primary healthcare, community welfare, and ring-fenced Zakat stewardship.',
            ctaText: 'Explore our programs',
            ctaLink: '#areas',
          },
        ];

  const current = effectiveSlides[index % effectiveSlides.length];
  const rawHeadline = current?.headline || 'Together, let us build a better world';
  const { lead, accent } = splitHeadline(rawHeadline);

  const handleBarSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === 'member') {
      router.push('/membership/apply');
      return;
    }
    const params = new URLSearchParams();
    if (effectiveFundId) params.set('fundId', effectiveFundId);
    if (barAmount > 0) params.set('amount', String(barAmount));
    router.push(`/donate?${params.toString()}`);
  };

  return (
    <div className="relative">
      {/* Full-Bleed Atmospheric Photography Hero */}
      <section className="relative min-h-[540px] lg:min-h-[600px] overflow-hidden bg-[#13261b] text-white">
        {/* Background Slides */}
        <div className="absolute inset-0">
          {effectiveSlides.map((slide, i) => (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ${
                i === index % effectiveSlides.length ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.imageUrl}
                alt={slide.headline || 'Kashfudduja Welfare Organization'}
                className="h-full w-full object-cover object-center"
              />
            </div>
          ))}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(14, 34, 22, 0.9) 0%, rgba(14, 34, 22, 0.68) 46%, rgba(14, 34, 22, 0.35) 100%)',
            }}
          />
        </div>

        {/* Hero Foreground Grid */}
        <div className="relative z-10 container mx-auto px-4 pt-12 pb-24 lg:pt-16 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Copy & Action Cluster */}
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/12 backdrop-blur-sm border border-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide uppercase text-white">
                <Heart className="h-3.5 w-3.5 text-[#5ac46e] fill-current" />
                <span>Humanitarian NGO &amp; Welfare</span>
              </div>

              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] text-white max-w-xl">
                {lead ? `${lead} ` : ''}
                <span className="text-[#4eb85f]">{accent}</span>
              </h1>

              <p className="text-sm sm:text-base text-white/85 max-w-[54ch] leading-relaxed">
                {current?.subHeadline ||
                  'We work every day to improve living conditions for vulnerable families through accessible education, healthcare, seasonal relief, and accountable charity.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  size="lg"
                  className="rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white px-6 font-semibold shadow-sm"
                >
                  <Link href={current?.ctaLink || '#areas'}>
                    {current?.ctaText || 'Explore our programs'}
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="rounded-lg bg-white hover:bg-[#f4f7f4] text-[#163322] border-white px-6 font-semibold"
                >
                  <Link href="/donate" className="inline-flex items-center gap-2">
                    <span>Support us</span>
                    <Heart className="h-4 w-4 text-[#27793b]" />
                  </Link>
                </Button>
              </div>

              {/* Community Social Proof + Optional Slide Controls */}
              <div className="pt-3 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#163322] bg-[#27793b] text-[11px] font-bold text-white">
                      KW
                    </span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#163322] bg-[#3a8d4e] text-[11px] font-bold text-white">
                      ZK
                    </span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#163322] bg-[#4da462] text-[11px] font-bold text-white">
                      +
                    </span>
                  </div>
                  <p className="text-xs text-white/85 leading-snug max-w-[260px]">
                    Join{' '}
                    <span className="font-semibold text-white">
                      {activeMemberCount > 0 ? `${activeMemberCount.toLocaleString()}+ members` : 'donors & members'}
                    </span>{' '}
                    making a lasting difference across communities.
                  </p>
                </div>

                {effectiveSlides.length > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Previous slide"
                      onClick={() =>
                        setIndex((prev) => (prev - 1 + effectiveSlides.length) % effectiveSlides.length)
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <div className="flex items-center gap-1.5">
                      {effectiveSlides.map((slide, i) => (
                        <button
                          key={slide.id}
                          type="button"
                          aria-label={`Slide ${i + 1}`}
                          onClick={() => setIndex(i)}
                          className={`h-2 rounded-full transition-all ${
                            i === index % effectiveSlides.length
                              ? 'w-5 bg-[#4eb85f]'
                              : 'w-2 bg-white/40 hover:bg-white/70'
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      aria-label="Next slide"
                      onClick={() => setIndex((prev) => (prev + 1) % effectiveSlides.length)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Floating White Quick-Donate Card */}
            <div className="lg:col-span-5 flex lg:justify-end">
              <div className="w-full max-w-[330px] rounded-2xl bg-white text-[#18261e] p-6 shadow-2xl border border-white/60">
                <h2 className="font-editorial text-xl font-bold text-[#163322] leading-snug">
                  Every donation makes a difference
                </h2>
                <p className="text-xs text-[#4b5b51] mt-1.5 leading-relaxed">
                  Support verified humanitarian programs and transform lives today.
                </p>

                <div className="grid grid-cols-4 gap-1.5 mt-4">
                  {QUICK_AMOUNTS.map((amt) => {
                    const active = cardAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCardAmount(amt)}
                        className={`rounded-lg py-2 text-xs font-semibold border transition-colors tabular-nums ${
                          active
                            ? 'bg-[#27793b] border-[#27793b] text-white shadow-xs'
                            : 'bg-[#f6f8f6] border-[#dfe7e1] text-[#18261e] hover:border-[#27793b]'
                        }`}
                      >
                        ৳{amt >= 1000 ? `${amt / 1000}k` : amt}
                      </button>
                    );
                  })}
                </div>

                <Button
                  asChild
                  className="w-full mt-4 rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white font-semibold h-10"
                >
                  <Link
                    href={`/donate?amount=${cardAmount}`}
                    className="inline-flex items-center justify-center gap-2"
                  >
                    <span>Donate ৳{cardAmount.toLocaleString()}</span>
                    <Heart className="h-3.5 w-3.5 fill-current" />
                  </Link>
                </Button>

                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#5c6d63]">
                  <Lock className="h-3 w-3" />
                  <span>100% secure Paystation payment</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Quick Contribution Strip */}
      <div className="relative z-20 container mx-auto px-4 -mt-12">
        <div className="max-w-5xl mx-auto rounded-2xl bg-white border border-[#e3eae5] shadow-xl overflow-hidden">
          {/* Strip Tabs */}
          <div className="grid grid-cols-3 border-b border-[#e9efe9] bg-[#fafcfa] text-xs sm:text-sm font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab('donate')}
              className={`flex items-center justify-center gap-2 py-3.5 px-3 transition-colors border-b-2 ${
                activeTab === 'donate'
                  ? 'border-[#27793b] text-[#27793b] bg-white'
                  : 'border-transparent text-[#4b5b51] hover:text-[#163322]'
              }`}
            >
              <Heart className="h-4 w-4 shrink-0" />
              <span className="truncate">Make a donation</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sponsor')}
              className={`flex items-center justify-center gap-2 py-3.5 px-3 transition-colors border-b-2 ${
                activeTab === 'sponsor'
                  ? 'border-[#27793b] text-[#27793b] bg-white'
                  : 'border-transparent text-[#4b5b51] hover:text-[#163322]'
              }`}
            >
              <Sprout className="h-4 w-4 shrink-0" />
              <span className="truncate">Support Zakat fund</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('member')}
              className={`flex items-center justify-center gap-2 py-3.5 px-3 transition-colors border-b-2 ${
                activeTab === 'member'
                  ? 'border-[#27793b] text-[#27793b] bg-white'
                  : 'border-transparent text-[#4b5b51] hover:text-[#163322]'
              }`}
            >
              <HandHeart className="h-4 w-4 shrink-0" />
              <span className="truncate">Become a member</span>
            </button>
          </div>

          {/* Strip Controls */}
          <form onSubmit={handleBarSubmit} className="p-4 sm:p-5">
            {activeTab === 'member' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#163322]">
                    Join Kashfudduja Welfare Organization as an active member
                  </p>
                  <p className="text-xs text-[#4b5b51]">
                    Complete your application with NID verification and monthly contribution access.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <Button asChild variant="outline" size="sm" className="rounded-lg">
                    <Link href="/membership/status">Check status</Link>
                  </Button>
                  <Button
                    type="submit"
                    className="rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white font-semibold px-5"
                  >
                    <span>Apply Now</span>
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <div>
                  <label
                    htmlFor="hero-fund"
                    className="block text-[11px] font-semibold text-[#4b5b51] mb-1"
                  >
                    Select a fund
                  </label>
                  <select
                    id="hero-fund"
                    value={effectiveFundId}
                    onChange={(e) => setSelectedFundId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#d7e1da] bg-white px-3 text-sm text-[#18261e] focus:outline-none focus:ring-2 focus:ring-[#27793b]/25"
                  >
                    {funds.length > 0 ? (
                      funds.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))
                    ) : (
                      <option value="">General Welfare Fund</option>
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hero-amount"
                    className="block text-[11px] font-semibold text-[#4b5b51] mb-1"
                  >
                    Amount (BDT)
                  </label>
                  <select
                    id="hero-amount"
                    value={barAmount}
                    onChange={(e) => setBarAmount(Number(e.target.value))}
                    className="h-10 w-full rounded-lg border border-[#d7e1da] bg-white px-3 text-sm text-[#18261e] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#27793b]/25"
                  >
                    {BAR_AMOUNTS.map((amt) => (
                      <option key={amt} value={amt}>
                        ৳{amt.toLocaleString()} BDT
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="hero-type"
                    className="block text-[11px] font-semibold text-[#4b5b51] mb-1"
                  >
                    Purpose
                  </label>
                  <select
                    id="hero-type"
                    value={activeTab === 'sponsor' ? 'ZAKAT' : frequency}
                    onChange={(e) => setFrequency(e.target.value as 'ONE_TIME' | 'ZAKAT')}
                    className="h-10 w-full rounded-lg border border-[#d7e1da] bg-white px-3 text-sm text-[#18261e] focus:outline-none focus:ring-2 focus:ring-[#27793b]/25"
                  >
                    <option value="ONE_TIME">One-time Contribution</option>
                    <option value="ZAKAT">Zakat / Relief Support</option>
                  </select>
                </div>

                <Button
                  type="submit"
                  className="h-10 w-full rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white font-semibold"
                >
                  <span>Contribute Now</span>
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </div>
            )}
            <p className="text-[11px] text-center text-[#5c6d63] mt-3">
              Your contribution directly sustains transparent community programs and ring-fenced relief funds.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
