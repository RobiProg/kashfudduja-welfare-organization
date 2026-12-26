"use client";

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Heart, Leaf, Menu, Phone, ShieldCheck, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PublicHeaderProps {
  sessionUser: {
    id?: string;
    role?: string;
    name?: string | null;
    email?: string | null;
  } | null;
  orgPhone?: string;
  activeMemberCount?: number;
}

const PUBLIC_NAV = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About Us' },
  { href: '/donate', label: 'Donate' },
  { href: '/membership/apply', label: 'Become a Member' },
  { href: '/membership/status', label: 'Check Status' },
];

export function PublicHeader({
  sessionUser,
  orgPhone = '+880 1700-000000',
  activeMemberCount,
}: PublicHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="sticky top-0 z-40">
      {/* Top Dark Forest Utility Strip */}
      <div className="bg-[#163322] text-white/90 text-xs border-b border-white/10">
        <div className="container mx-auto px-4 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 truncate">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Heart className="h-3.5 w-3.5 text-emerald-400" />
              Act today, transform tomorrow
            </span>
            <span className="hidden lg:inline-flex items-center gap-1.5 text-white/80">
              <Users className="h-3.5 w-3.5 text-emerald-400" />
              {typeof activeMemberCount === 'number' && activeMemberCount > 0
                ? `${activeMemberCount.toLocaleString()}+ active community members`
                : 'Serving families across Bangladesh'}
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 text-white/80">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Transparency &amp; Shariah Zakat Integrity
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-white/90 shrink-0 font-medium">
            <Phone className="h-3 w-3 text-emerald-400" />
            <span>Need help? {orgPhone}</span>
          </div>
        </div>
      </div>

      {/* Main Clean White Navbar */}
      <header className="border-b border-[#e3eae5] bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 text-[#163322]">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#27793b] text-white shadow-xs">
              <Leaf className="h-4.5 w-4.5" />
            </span>
            <div className="leading-tight">
              <span className="block font-bold text-sm sm:text-base tracking-tight text-[#163322]">
                Kashfudduja
              </span>
              <span className="block text-[11px] font-medium text-[#4b5b51]">
                Welfare Organization
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                  isActive(item.href)
                    ? 'text-[#27793b] font-semibold bg-[#eef4ef]'
                    : 'text-[#314137] hover:text-[#27793b] hover:bg-[#f4f7f4]'
                )}
              >
                {item.label}
              </Link>
            ))}

            {sessionUser && (
              <>
                {sessionUser.role === 'ADMIN' && (
                  <Link
                    href="/admin/dashboard"
                    className="px-3 py-1.5 rounded-md text-sm font-medium text-[#314137] hover:text-[#27793b] hover:bg-[#f4f7f4]"
                  >
                    Admin
                  </Link>
                )}
                <Link
                  href="/dashboard"
                  className="px-3 py-1.5 rounded-md text-sm font-medium text-[#314137] hover:text-[#27793b] hover:bg-[#f4f7f4]"
                >
                  Dashboard
                </Link>
              </>
            )}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            {sessionUser ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-lg border-[#d5dfd8] text-[#163322]"
                onClick={() => signOut({ callbackUrl: '/' })}
              >
                Logout
              </Button>
            ) : (
              <Link
                href="/login"
                className={cn(
                  'px-3 py-1.5 rounded-md text-sm font-semibold transition-colors',
                  isActive('/login')
                    ? 'text-[#27793b] bg-[#eef4ef]'
                    : 'text-[#163322] hover:text-[#27793b] hover:bg-[#f4f7f4]'
                )}
              >
                Sign in
              </Link>
            )}
            <Button
              asChild
              size="sm"
              className="rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white px-4 font-semibold shadow-xs"
            >
              <Link href="/donate" className="inline-flex items-center gap-1.5">
                <span>Donate Now</span>
                <Heart className="h-3.5 w-3.5 fill-current" />
              </Link>
            </Button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden text-[#163322]"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#e3eae5] bg-white px-4 py-3 space-y-1">
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'block px-3 py-2 rounded-md text-sm font-medium',
                  isActive(item.href)
                    ? 'bg-[#eef4ef] text-[#27793b] font-semibold'
                    : 'text-[#18261e] hover:bg-[#f4f7f4]'
                )}
              >
                {item.label}
              </Link>
            ))}
            {sessionUser ? (
              <>
                {sessionUser.role === 'ADMIN' && (
                  <Link
                    href="/admin/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="block px-3 py-2 rounded-md text-sm font-medium text-[#18261e] hover:bg-[#f4f7f4]"
                  >
                    Admin Console
                  </Link>
                )}
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2 rounded-md text-sm font-medium text-[#18261e] hover:bg-[#f4f7f4]"
                >
                  Member Dashboard
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start px-3"
                  onClick={() => signOut({ callbackUrl: '/' })}
                >
                  Logout
                </Button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'block px-3 py-2 rounded-md text-sm font-semibold',
                  isActive('/login')
                    ? 'bg-[#eef4ef] text-[#27793b]'
                    : 'text-[#163322] hover:bg-[#f4f7f4]'
                )}
              >
                Sign in
              </Link>
            )}
            <div className="pt-2">
              <Button
                asChild
                className="w-full rounded-lg bg-[#27793b] hover:bg-[#1f6330] text-white"
              >
                <Link href="/donate" onClick={() => setMobileOpen(false)}>
                  Donate Now
                </Link>
              </Button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
