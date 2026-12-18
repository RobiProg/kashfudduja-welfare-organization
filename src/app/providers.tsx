"use client";

import { SessionProvider } from 'next-auth/react';
import { ToastProvider } from '@/components/ui/toast';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      {children}
      <ToastProvider>
        <div id="toast-viewport" />
      </ToastProvider>
    </SessionProvider>
  );
}