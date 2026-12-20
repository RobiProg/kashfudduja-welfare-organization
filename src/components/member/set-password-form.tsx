"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { useToast } from '@/components/ui/use-toast';
import { BackButton } from '@/components/ui/back-button';

interface SetPasswordFormProps {
  token: string;
}

export function SetPasswordForm({ token }: SetPasswordFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    password: '',
    confirmPassword: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirmPassword) {
      toast({
        title: 'Error',
        description: 'Passwords do not match',
        variant: 'destructive',
      });
      return;
    }

    if (formData.password.length < 8) {
      toast({
        title: 'Error',
        description: 'Password must be at least 8 characters',
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to set password');
      }

      toast({
        title: 'Success',
        description: 'Password set successfully. You can now login.',
      });
      router.push('/login');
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
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <BackButton fallbackHref="/login" label="Back to login" />
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Set password</h1>
          <p className="text-sm text-slate-600">Create your account password</p>
        </div>

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>Create Password</CardTitle>
          <CardDescription>Choose a strong password of at least 8 characters.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField
              label="New Password"
              htmlFor="password"
              required
              hint="Minimum 8 characters."
            >
              <PasswordInput
                id="password"
                leadingIcon={<Lock className="h-4 w-4" />}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
                placeholder="••••••••"
                minLength={8}
              />
            </FormField>
            <FormField
              label="Confirm Password"
              htmlFor="confirmPassword"
              required
              error={
                formData.confirmPassword && formData.password !== formData.confirmPassword
                  ? 'Passwords do not match'
                  : undefined
              }
            >
              <PasswordInput
                id="confirmPassword"
                leadingIcon={<Lock className="h-4 w-4" />}
                error={Boolean(formData.confirmPassword && formData.password !== formData.confirmPassword)}
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                required
                placeholder="••••••••"
                minLength={8}
              />
            </FormField>
            <Button type="submit" className="w-full h-10.5 font-semibold" disabled={isLoading}>
              {isLoading ? 'Setting...' : 'Set Password'}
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