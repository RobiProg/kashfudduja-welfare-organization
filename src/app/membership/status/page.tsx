"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '@/components/ui/toast';
import { useToast } from '@/components/ui/use-toast';

export default function MembershipStatusPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (token) {
      fetchStatus(token, true);
    } else if (email) {
      fetchStatus(email, false);
    }
  };

  const handleResendLink = async () => {
    if (!email) return;
    setIsLoading(true);
    try {
      const response = await fetch('/api/membership/status-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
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
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <h1 className="text-3xl font-bold mb-2">Application Status</h1>
      <p className="text-muted-foreground mb-8">Check your membership application status using your email or status token.</p>

      <Card>
        <CardHeader>
          <CardTitle>Check Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="token">Status Token (from email)</Label>
              <Input
                id="token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Enter your status token"
              />
            </div>
            <div>
              <Label htmlFor="email">Or enter your Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
              />
            </div>
            <Button type="submit" className="w-full" disabled={isLoading && !status}>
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
          <CardHeader>
            <CardTitle>Application Status: {status.status}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p><strong>Name:</strong> {status.fullName}</p>
            {status.status === 'REJECTED' && status.rejectionReason && (
              <p className="text-destructive"><strong>Reason:</strong> {status.rejectionReason}</p>
            )}
            {status.status === 'APPROVED' && status.memberUserId && (
              <div className="space-y-2">
                <p className="text-green-600">Congratulations! Your application has been approved.</p>
                <a href="/login" className="text-primary underline">
                  Log in to access your dashboard
                </a>
              </div>
            )}
            {status.status === 'PENDING' && (
              <p className="text-muted-foreground">Your application is under review. You will receive an email once a decision is made.</p>
            )}
          </CardContent>
        </Card>
      )}

      <ToastProvider>
        <ToastViewport />
      </ToastProvider>
    </div>
  );
}