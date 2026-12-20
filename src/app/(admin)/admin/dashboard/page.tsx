"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  ClipboardList,
  HeartHandshake,
  Landmark,
  Plus,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency } from '@/lib/utils';
import { MonthlyFinanceChart, type MonthlyChartPoint } from '@/components/charts/monthly-finance-chart';

interface AdminDashboardStats {
  totalMembers: number;
  activeMembers: number;
  pendingApplications: number;
  tempFundsCount: number;
  generalFundBalance: number;
  zakatFundBalance: number;
  currentYear?: number;
  monthlySeries?: MonthlyChartPoint[];
  recentTransactions: {
    id: string;
    receiptNo: string | null;
    kind: string;
    status: string;
    method: string;
    amount: number;
    fundName: string;
    memberName: string;
    occurredOn: string;
  }[];
}

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/dashboard')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
        setStats(json);
      })
      .catch((error) => {
        toast({
          title: 'Error',
          description: error instanceof Error ? error.message : 'Failed to load dashboard',
          variant: 'destructive',
        });
      })
      .finally(() => setIsLoading(false));
  }, [toast]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-9 w-56 rounded-lg bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (!stats) {
    return <div className="py-16 text-center text-sm text-slate-500">Dashboard stats unavailable.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Organization overview, fund balances, and recent financial activity.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/admin/finance">
              <Plus className="h-4 w-4" />
              Record Transaction
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/applications">Review Applications</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/admin/funds">Manage Funds</Link>
          </Button>
        </div>
      </div>

      {/* Pending Queue Notice */}
      {stats.pendingApplications > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700 shrink-0">
              <ClipboardList className="h-4 w-4" />
            </span>
            <p className="text-sm text-amber-950">
              <strong>{stats.pendingApplications}</strong> pending membership{' '}
              {stats.pendingApplications === 1 ? 'application awaits' : 'applications await'} administrator review.
            </p>
          </div>
          <Button asChild size="sm" variant="outline" className="bg-white border-amber-200 text-amber-900 hover:bg-amber-50 shrink-0">
            <Link href="/admin/applications">
              Review queue
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      )}

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Total Members</p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="text-3xl font-bold text-slate-900 tabular-nums mt-3">{stats.totalMembers}</p>
            <p className="text-xs text-emerald-700 font-medium mt-1.5">{stats.activeMembers} active members</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Pending Applications</p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <ClipboardList className="h-4 w-4" />
              </span>
            </div>
            <p className="text-3xl font-bold text-slate-900 tabular-nums mt-3">{stats.pendingApplications}</p>
            <Link href="/admin/applications" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-700 mt-1.5">
              Open review queue
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">General Fund Balance</p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Landmark className="h-4 w-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-3">
              {formatCurrency(stats.generalFundBalance)}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">Primary operational ledger</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Zakat Fund Balance</p>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <HeartHandshake className="h-4 w-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-3">
              {formatCurrency(stats.zakatFundBalance)}
            </p>
            <p className="text-xs text-slate-500 mt-1.5">
              {stats.tempFundsCount} active campaign{stats.tempFundsCount === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Cashflow Chart */}
      {stats.monthlySeries && stats.monthlySeries.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle>Monthly Cashflow ({stats.currentYear ?? new Date().getFullYear()})</CardTitle>
              <CardDescription>Aggregated monthly revenue compared with expenses and distributions.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/finance">View ledger</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <MonthlyFinanceChart data={stats.monthlySeries} />
          </CardContent>
        </Card>
      )}

      {/* Recent Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest 10 transactions recorded across all funds.</CardDescription>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/finance">All transactions</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {stats.recentTransactions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No transactions recorded yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Fund</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.recentTransactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="whitespace-nowrap text-slate-500">
                      {new Date(tx.occurredOn).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="font-medium text-slate-800">
                      {tx.kind.replace(/_/g, ' ')}
                    </TableCell>
                    <TableCell>{tx.memberName}</TableCell>
                    <TableCell>{tx.fundName}</TableCell>
                    <TableCell>
                      <StatusBadge status={tx.status} />
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(tx.amount)}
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
