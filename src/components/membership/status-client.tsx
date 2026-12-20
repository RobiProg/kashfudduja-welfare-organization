"use client";

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { KeyRound, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { BackButton } from '@/components/ui/back-button';
import { StatusBadge } from '@/components/ui/status-badge';

export function MembershipStatusClient() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(() => Boolean(searchParams.get('token')));
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(() => searchParams.get('token') ?? '');
  const [status, setStatus] = useState<{
    status: string;
    fullName: string;
    rejectionReason?: string;
    memberUserId?: string;
  } | null>(null);

  const fetchStatus = async (identifier: string, isToken: boolean) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (isToken) params.set('token', identifier);
      else params.set('email', identifier);

      const response = await fetch(`/api/membership/status?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch status');
      }

      setStatus(data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Something went wrong',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const queryToken = searchParams.get('token');
    if (!queryToken) return;
    window.history.replaceState({}, '', '/membership/status');
    fetch(`/api/membership/status?${new URLSearchParams({ token: queryToken }).toString()}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to fetch status');
        setStatus(data);
      })
      .catch((error) => {
        toast({
          title: 'Error',
          description: error instanceof Error ? error.message : 'Something went wrong',
          variant: 'destructive',
        });
      })
      .finally(() => setIsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (token.trim()) {
      fetchStatus(token.trim(), true);
    } else if (email.trim()) {
      fetchStatus(email.trim(), false);
    }
  };

  const handleResendLink = async () => {
    if (!email.trim()) {
      toast({
        title: 'Email required',
        description: 'Enter your email address to resend your status link.',
        variant: 'destructive',
      });
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch('/api/membership/status-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!response.ok) {
        throw new Error('Failed to resend link');
      }

      toast({
        title: 'Success',
        description: 'If the email exists, a new status link has been sent.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Something went wrong',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="public-theme min-h-screen bg-secondary py-10 px-4">
      <div className="container mx-auto max-w-2xl space-y-6">
        <BackButton fallbackHref="/" label="Back to home" />
        <div>
          <h1 className="text-3xl font-semibold mb-2">Application Status</h1>
          <p className="text-muted-foreground">
            Check your membership application status using your email or status token.
          </p>
        </div>

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-lg">Check Status</CardTitle>
          <CardDescription>Use the tracking token sent by email or enter your registered email address.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Status Token (from email)" htmlFor="token">
              <Input
                id="token"
                leadingIcon={<KeyRound className="h-4 w-4" />}
                className="font-mono text-xs"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste your status token"
              />
            </FormField>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200" />
              <span className="mx-3 shrink text-xs font-medium uppercase text-slate-400">or</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <FormField label="Email Address" htmlFor="email">
              <Input
                id="email"
                type="email"
                leadingIcon={<Mail className="h-4 w-4" />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
              />
            </FormField>

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Checking...' : 'Check Status'}
            </Button>
          </form>

          <Button type="button" variant="outline" className="w-full" onClick={handleResendLink} disabled={isLoading}>
            Resend Status Link
          </Button>
        </CardContent>
      </Card>

      {status && (
        <Card className="mt-6">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Application Status</CardTitle>
            <StatusBadge status={status.status} />
          </CardHeader>
          <CardContent className="space-y-4">
            <p><strong>Name:</strong> {status.fullName}</p>
            {status.status === 'REJECTED' && status.rejectionReason && (
              <p className="text-destructive"><strong>Reason:</strong> {status.rejectionReason}</p>
            )}
            {status.status === 'APPROVED' && status.memberUserId && (
              <div className="space-y-2">
                <p className="text-green-600">Congratulations! Your application has been approved.</p>
                <Link href="/login" className="text-primary underline">
                  Log in to access your dashboard
                </Link>
              </div>
            )}
            {status.status === 'PENDING' && (
              <p className="text-muted-foreground">
                Your application is under review. You will receive an email once a decision is made.
              </p>
            )}
          </CardContent>
        </Card>
      )}
      </div>
    </div>
  );
}
