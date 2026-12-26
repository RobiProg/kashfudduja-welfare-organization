import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MembershipStatusClient } from '@/components/membership/status-client';

export const metadata: Metadata = {
  title: 'Application Status - Kashfudduja Welfare Organization',
  referrer: 'no-referrer',
};

export default function MembershipStatusPage() {
  return (
    <Suspense fallback={<div className="flex-1 bg-secondary"><div className="container mx-auto px-4 py-12 max-w-2xl text-muted-foreground">Loading status...</div></div>}>
      <MembershipStatusClient />
    </Suspense>
  );
}
