"use client";

import { useState } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { useToast } from '@/components/ui/use-toast';
import { TurnstileWidget } from '@/components/ui/turnstile-widget';
import { BackButton } from '@/components/ui/back-button';

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, turnstileToken: turnstileToken || undefined }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to send reset link');
      }

      toast({
        title: 'Success',
        description: 'If the email exists, a reset link has been sent',
      });
      setTurnstileReset((prev) => prev + 1);
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Something went wrong',
        variant: 'destructive',
      });
      setTurnstileReset((prev) => prev + 1);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <BackButton fallbackHref="/login" label="Back to login" />
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Forgot password</h1>
          <p className="text-sm text-slate-600">Enter your email to receive a password reset link</p>
        </div>

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>Reset Password</CardTitle>
          <CardDescription>We will email a secure one-time password setup link.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Email Address" htmlFor="email" required>
              <Input
                id="email"
                type="email"
                leadingIcon={<Mail className="h-4 w-4" />}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="email@example.com"
              />
            </FormField>
            <TurnstileWidget onVerify={setTurnstileToken} resetSignal={turnstileReset} />
            <Button type="submit" className="w-full h-10.5 font-semibold" disabled={isLoading}>
              {isLoading ? 'Sending...' : 'Send Reset Link'}
            </Button>
          </form>

          <div className="pt-2 border-t border-slate-100 text-center text-sm">
            <Link href="/login" className="text-emerald-700 hover:underline font-medium">
              Back to Login
            </Link>
          </div>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}