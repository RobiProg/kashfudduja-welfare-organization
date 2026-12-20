"use client";

import { useSession } from 'next-auth/react';
import { PortalHeader, type NavLinkItem } from '@/components/layout/portal-header';

const MEMBER_LINKS: NavLinkItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { href: '/contributions', label: 'Contributions', icon: 'contributions' },
  { href: '/ledger', label: 'Ledger', icon: 'ledger' },
  { href: '/profile', label: 'Profile', icon: 'profile' },
];

export default function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();

  if (status === 'loading') {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Loading workspace...</p>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Loading workspace...</p>
      </div>
    );
  }

  return (
    <PortalHeader
      brandHref="/dashboard"
      brandTitle="KWOMS"
      portalLabel="Member Portal"
      userName={session.user.name}
      userEmail={session.user.email}
      links={MEMBER_LINKS}
      secondaryLink={
        session.user.role === 'ADMIN'
          ? { href: '/admin/dashboard', label: 'Admin Console' }
          : { href: '/', label: 'Public Site' }
      }
    >
      {children}
    </PortalHeader>
  );
}
