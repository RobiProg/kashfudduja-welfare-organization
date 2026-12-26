import Link from 'next/link';
import { Heart, Leaf, Mail, MapPin, Phone } from 'lucide-react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PublicHeader } from '@/components/layout/public-header';
import { Button } from '@/components/ui/button';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, footerContent, settingsRows, activeFunds, activeMembersCount] = await Promise.all([
    auth(),
    prisma.siteContent.findUnique({ where: { key: 'footer' } }).catch(() => null),
    prisma.settings
      .findMany({ where: { key: { in: ['org_address', 'org_phone', 'org_email'] } } })
      .catch(() => []),
    prisma.fund
      .findMany({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, name: true } })
      .catch(() => []),
    prisma.memberProfile.count({ where: { status: 'ACTIVE' } }).catch(() => 0),
  ]);

  const settingsMap = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));
  const orgAddress = settingsMap.org_address || 'Dhaka, Bangladesh';
  const orgPhone = settingsMap.org_phone || '+880 1700-000000';
  const orgEmail = settingsMap.org_email || 'contact@kashfudduja.org';

  const footerText =
    footerContent?.isActive && (footerContent.content as { text?: string } | null)?.text
      ? (footerContent.content as { text?: string }).text
      : 'Serving humanity with compassion, dignity, and full append-only financial transparency across Bangladesh.';

  return (
    <div className="public-theme min-h-screen flex flex-col bg-white">
      <PublicHeader
        sessionUser={
          session?.user
            ? {
                id: session.user.id,
                role: session.user.role,
                name: session.user.name,
                email: session.user.email,
              }
            : null
        }
        orgPhone={orgPhone}
        activeMemberCount={activeMembersCount}
      />
      <main className="flex-1 flex flex-col">{children}</main>
      <footer className="bg-[#13261b] text-white/85 pt-14 pb-8">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-white/10">
            {/* Brand Column */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-2.5 text-white">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#27793b] text-white">
                  <Leaf className="h-4.5 w-4.5" />
                </span>
                <div className="leading-tight">
                  <p className="font-bold text-base">Kashfudduja Welfare</p>
                  <p className="text-xs text-white/65">Organization Management System</p>
                </div>
              </div>
              <p className="text-sm text-white/75 leading-relaxed max-w-sm">{footerText}</p>
            </div>

            {/* Useful Links */}
            <div className="lg:col-span-2 space-y-3">
              <p className="text-sm font-semibold text-white">Useful Links</p>
              <ul className="space-y-2 text-sm text-white/75">
                <li>
                  <Link href="/" className="hover:text-white transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-white transition-colors">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/donate" className="hover:text-white transition-colors">
                    Make a Donation
                  </Link>
                </li>
                <li>
                  <Link href="/membership/apply" className="hover:text-white transition-colors">
                    Become a Member
                  </Link>
                </li>
                <li>
                  <Link href="/membership/status" className="hover:text-white transition-colors">
                    Application Status
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-white transition-colors">
                    Member Login
                  </Link>
                </li>
              </ul>
            </div>

            {/* Active Funds / Areas */}
            <div className="lg:col-span-2 space-y-3">
              <p className="text-sm font-semibold text-white">Our Funds</p>
              <ul className="space-y-2 text-sm text-white/75">
                {activeFunds.length > 0 ? (
                  activeFunds.map((fund) => (
                    <li key={fund.id}>
                      <Link
                        href={`/donate?fundId=${fund.id}`}
                        className="hover:text-white transition-colors"
                      >
                        {fund.name}
                      </Link>
                    </li>
                  ))
                ) : (
                  <>
                    <li>
                      <Link href="/donate" className="hover:text-white transition-colors">
                        General Welfare
                      </Link>
                    </li>
                    <li>
                      <Link href="/donate" className="hover:text-white transition-colors">
                        Zakat Stewardship
                      </Link>
                    </li>
                    <li>
                      <Link href="/donate" className="hover:text-white transition-colors">
                        Emergency Relief
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>

            {/* Contact Info */}
            <div className="lg:col-span-2 space-y-3">
              <p className="text-sm font-semibold text-white">Contact</p>
              <ul className="space-y-2.5 text-sm text-white/75">
                <li className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{orgAddress}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{orgPhone}</span>
                </li>
                <li className="flex items-center gap-2 break-all">
                  <Mail className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{orgEmail}</span>
                </li>
              </ul>
            </div>

            {/* Support CTA */}
            <div className="lg:col-span-2 space-y-3">
              <p className="text-sm font-semibold text-white">Support Us</p>
              <p className="text-xs text-white/70 leading-relaxed">
                Your contribution helps fund direct education, healthcare, and seasonal relief across communities.
              </p>
              <Button
                asChild
                className="w-full rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white font-semibold"
              >
                <Link href="/donate" className="inline-flex items-center justify-center gap-1.5">
                  <span>Donate Now</span>
                  <Heart className="h-3.5 w-3.5 fill-current" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/60">
            <p>© {new Date().getFullYear()} Kashfudduja Welfare Organization. All rights reserved.</p>
            <div className="flex items-center gap-5">
              <Link href="/about" className="hover:text-white transition-colors">
                Stewardship &amp; Charter
              </Link>
              <Link href="/membership/status" className="hover:text-white transition-colors">
                Application Tracking
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
