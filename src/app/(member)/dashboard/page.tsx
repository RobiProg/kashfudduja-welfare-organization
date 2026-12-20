"use client";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, CheckCircle2, CreditCard, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency } from '@/lib/utils';

interface DashboardData {
  user: {
    id: string;
    name: string | null;
    email: string;
    role: string;
  };
  profile: {
    id: string;
    memberId: string;
    status: 'ACTIVE' | 'SUSPENDED' | 'RESIGNED';
    joinDate: string;
    contributionStartMonth: string;
    membershipFeePaid: boolean;
    membershipFeeAmount: number;
  } | null;
  stats: {
    totalPaid: number;
    dueMonthsCount: number;
    totalDue: number;
  };
  recentTransactions: {
    id: string;
    receiptNo: string | null;
    kind: string;
    status: string;
    method: string;
    amount: number;
    fundName: string;
    occurredOn: string;
  }[];
}

export default function MemberDashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPayingFee, setIsPayingFee] = useState(false);
  const [feeMethod, setFeeMethod] = useState<'PAYSTATION' | 'BANK_TRANSFER' | 'MOBILE_BANKING' | 'CASH'>('PAYSTATION');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/member/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
      setData(json);
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load dashboard',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const handlePayApplicationFee = async () => {
    setIsPayingFee(true);
    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'MEMBERSHIP_FEE',
          method: feeMethod,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Payment initiation failed');

      if (feeMethod === 'PAYSTATION' && json.gatewayUrl) {
        window.location.href = json.gatewayUrl;
        return;
      }

      toast({
        title: 'Recorded',
        description: json.message || 'Application/membership fee pledge recorded. Pending admin verification.',
      });
      void loadDashboard();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Payment failed',
        variant: 'destructive',
      });
    } finally {
      setIsPayingFee(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Loading dashboard...</div>;
  }

  if (!data) {
    return <div className="py-12 text-center text-muted-foreground">Unable to load dashboard data.</div>;
  }

  const profile = data.profile;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome, {data.user.name || data.user.email}
          </h1>
          {profile ? (
            <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-sm text-slate-500">
              <span>Member ID: <strong className="font-mono text-slate-800">{profile.memberId}</strong></span>
              <StatusBadge status={profile.status} />
            </div>
          ) : (
            <p className="text-sm text-slate-500 mt-1">Account role: {data.user.role}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/contributions">Pay Contribution</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/ledger">View Ledger</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/profile">Update Profile</Link>
          </Button>
        </div>
      </div>

      {profile?.status === 'SUSPENDED' && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="p-4 text-sm text-destructive">
            Your membership is currently suspended. Please contact the organization.
          </CardContent>
        </Card>
      )}

      {profile?.status === 'RESIGNED' && (
        <Card className="border-destructive bg-destructive/5">
          <CardContent className="p-4 text-sm text-destructive">
            Your membership has ended. Please contact the organization for details.
          </CardContent>
        </Card>
      )}

      {profile && !profile.membershipFeePaid && (
        <Card className="border-amber-300 bg-amber-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg text-amber-950">Application / Membership Fee Due</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <p className="text-sm text-amber-900">
                Your membership is approved! Complete your one-time application / membership fee of{' '}
                <strong>{formatCurrency(profile.membershipFeeAmount)}</strong> to finalize onboarding.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Select value={feeMethod} onValueChange={(v) => setFeeMethod(v as typeof feeMethod)}>
                <SelectTrigger className="w-44 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PAYSTATION">Paystation (Online)</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                  <SelectItem value="MOBILE_BANKING">Mobile Banking</SelectItem>
                  <SelectItem value="CASH">Cash</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handlePayApplicationFee} disabled={isPayingFee}>
                {isPayingFee ? 'Processing...' : `Pay ${formatCurrency(profile.membershipFeeAmount)}`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Total Paid</p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-3">{formatCurrency(data.stats.totalPaid)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Due Months</p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <CalendarClock className="h-4 w-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-3">{data.stats.dueMonthsCount}</p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Outstanding: {formatCurrency(data.stats.totalDue)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Application / Membership Fee</p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                {profile?.membershipFeePaid ? <CheckCircle2 className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
              </span>
            </div>
            <div className="mt-3">
              {profile ? (
                <StatusBadge
                  status={profile.membershipFeePaid ? 'PAID' : 'DUE'}
                  label={profile.membershipFeePaid ? 'Paid' : 'Due'}
                  className="text-sm px-3 py-1"
                />
              ) : (
                <p className="text-2xl font-bold text-slate-900">N/A</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
          <CardDescription>Your latest membership fee, contribution, and donation receipts.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.recentTransactions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
              No transactions recorded yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Fund</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentTransactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="text-slate-500">{new Date(tx.occurredOn).toLocaleDateString()}</TableCell>
                    <TableCell className="font-medium text-slate-800">{tx.kind.replace(/_/g, ' ')}</TableCell>
                    <TableCell>{tx.fundName}</TableCell>
                    <TableCell>{tx.method.replace(/_/g, ' ')}</TableCell>
                    <TableCell>
                      <StatusBadge status={tx.status} />
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(tx.amount)}
                    </TableCell>
                    <TableCell>
                      {tx.status === 'COMPLETED' || tx.status === 'REVERSED' ? (
                        <a
                          href={`/api/receipts/${tx.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-medium text-emerald-600 hover:underline"
                        >
                          {tx.receiptNo || 'Download'}
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
