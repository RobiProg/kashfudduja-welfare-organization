"use client";

import { useSession } from 'next-auth/react';
import { PortalHeader, type NavLinkItem } from '@/components/layout/portal-header';

const ADMIN_LINKS: NavLinkItem[] = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { href: '/admin/members', label: 'Members', icon: 'members' },
  { href: '/admin/applications', label: 'Applications', icon: 'applications' },
  { href: '/admin/admins', label: 'Admins', icon: 'admins' },
  { href: '/admin/funds', label: 'Funds', icon: 'funds' },
  { href: '/admin/finance', label: 'Finance', icon: 'finance' },
  { href: '/admin/audit-log', label: 'Audit Log', icon: 'audit-log' },
  { href: '/admin/cms', label: 'CMS', icon: 'cms' },
  { href: '/admin/settings', label: 'Settings', icon: 'settings' },
];

export default function AdminLayout({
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

  if (!session?.user || session.user.role !== 'ADMIN') {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-500">Access denied</p>
      </div>
    );
  }

  return (
    <PortalHeader
      brandHref="/admin/dashboard"
      brandTitle="KWOMS"
      portalLabel="Admin Console"
      userName={session.user.name}
      userEmail={session.user.email}
      links={ADMIN_LINKS}
      secondaryLink={{ href: '/', label: 'Public Site' }}
    >
      {children}
    </PortalHeader>
  );
}
