"use client";

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  BookOpen,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileText,
  History,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Shield,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type NavIconKey =
  | 'dashboard'
  | 'members'
  | 'applications'
  | 'admins'
  | 'funds'
  | 'finance'
  | 'audit-log'
  | 'cms'
  | 'settings'
  | 'contributions'
  | 'ledger'
  | 'profile';

export interface NavLinkItem {
  href: string;
  label: string;
  icon?: NavIconKey;
}

const ICON_MAP: Record<NavIconKey, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  members: Users,
  applications: ClipboardList,
  admins: Shield,
  funds: Landmark,
  finance: Receipt,
  'audit-log': History,
  cms: FileText,
  settings: Settings,
  contributions: CreditCard,
  ledger: BookOpen,
  profile: UserCircle,
};

interface PortalHeaderProps {
  brandHref: string;
  brandTitle: string;
  portalLabel?: string;
  userEmail?: string | null;
  userName?: string | null;
  links: NavLinkItem[];
  secondaryLink?: NavLinkItem;
  children?: React.ReactNode;
}

export function PortalHeader({
  brandHref,
  brandTitle,
  portalLabel,
  userEmail,
  userName,
  links,
  secondaryLink,
  children,
}: PortalHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const renderNavItems = (onNavigate?: () => void) => (
    <div className="space-y-1">
      {links.map((item) => {
        const Icon = item.icon ? ICON_MAP[item.icon] : LayoutDashboard;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
            )}
          >
            <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-emerald-600' : 'text-slate-400')} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50/70 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="h-16 px-5 border-b border-slate-100 flex items-center gap-3">
          <Link href={brandHref} className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white text-sm font-bold shadow-xs">
              K
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold text-slate-900">{brandTitle}</span>
              {portalLabel && (
                <span className="block text-[11px] font-medium text-emerald-700">{portalLabel}</span>
              )}
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">{renderNavItems()}</nav>

        <div className="border-t border-slate-100 p-3 space-y-2">
          {secondaryLink && (
            <Link
              href={secondaryLink.href}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <span>{secondaryLink.label}</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </Link>
          )}
          {(userName || userEmail) && (
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
              {userName && <p className="text-xs font-semibold text-slate-800 truncate">{userName}</p>}
              {userEmail && <p className="text-[11px] text-slate-500 truncate">{userEmail}</p>}
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2.5 text-slate-600 hover:text-red-600 hover:bg-red-50/70"
            onClick={() => signOut({ callbackUrl: '/' })}
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 lg:hidden">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Toggle navigation"
              onClick={() => setMobileOpen((o) => !o)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <Link href={brandHref} className="flex items-center gap-2 font-bold text-slate-900">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white text-xs font-bold">
                K
              </span>
              <span className="text-sm">{brandTitle}</span>
            </Link>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>{portalLabel || 'KWOMS Workspace'}</span>
          </div>

          <div className="flex items-center gap-2">
            {secondaryLink && (
              <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                <Link href={secondaryLink.href}>{secondaryLink.label}</Link>
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="lg:hidden text-slate-600"
              onClick={() => signOut({ callbackUrl: '/' })}
            >
              Sign out
            </Button>
          </div>
        </header>

        {mobileOpen && (
          <div className="lg:hidden border-b border-slate-200 bg-white px-4 py-3 space-y-3">
            {renderNavItems(() => setMobileOpen(false))}
            {secondaryLink && (
              <Link
                href={secondaryLink.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                {secondaryLink.label}
              </Link>
            )}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
