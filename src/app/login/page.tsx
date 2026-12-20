"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Lock, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, PasswordInput } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { useToast } from '@/components/ui/use-toast';
import { BackButton } from '@/components/ui/back-button';

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await signIn('credentials', {
        email: formData.email,
        password: formData.password,
        redirect: false,
      });

      if (result?.error) {
        throw new Error('Invalid email or password');
      }

      toast({ title: 'Success', description: 'Logged in successfully' });

      // Wait for session cookie to propagate, then read role
      let role: string | undefined;
      for (let i = 0; i < 5; i++) {
        try {
          const res = await fetch('/api/auth/session');
          const data = await res.json();
          if (data?.user?.role) {
            role = data.user.role;
            break;
          }
        } catch {
          // ignore
        }
        await new Promise(resolve => setTimeout(resolve, 200));
      }

      const redirectUrl = role === 'ADMIN' ? '/admin/dashboard' : '/dashboard';
      router.push(redirectUrl);
      router.refresh();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Login failed',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <BackButton fallbackHref="/" label="Back to home" />
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Sign in</h1>
          <p className="text-muted-foreground mt-1.5">Access your member or administrator dashboard.</p>
        </div>

        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg">Account credentials</CardTitle>
            <CardDescription>Sign in with your registered email and password.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <FormField label="Email Address" htmlFor="email" required>
                <Input
                  id="email"
                  type="email"
                  leadingIcon={<Mail className="h-4 w-4" />}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  placeholder="email@example.com"
                />
              </FormField>

              <FormField label="Password" htmlFor="password" required>
                <PasswordInput
                  id="password"
                  leadingIcon={<Lock className="h-4 w-4" />}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  placeholder="••••••••"
                />
              </FormField>

              <Button type="submit" className="w-full h-10.5 font-semibold" disabled={isLoading}>
                {isLoading ? 'Signing in...' : 'Sign in to dashboard'}
              </Button>
            </form>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-sm">
              <Link href="/forgot-password" className="text-emerald-700 font-medium hover:underline">
                Forgot password?
              </Link>
              <Link href="/membership/apply" className="text-emerald-700 font-medium hover:underline">
                Apply for membership
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}