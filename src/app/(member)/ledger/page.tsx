"use client";

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency } from '@/lib/utils';
import { MonthlyFinanceChart } from '@/components/charts/monthly-finance-chart';

interface LedgerResponse {
  year: number;
  funds: { id: string; name: string; type: string; status: string }[];
  months: { month: string; revenue: number; expense: number; net: number }[];
  totalRevenue: number;
  totalExpense: number;
  totalNet: number;
}

export default function MemberLedgerPage() {
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<string>(String(currentYear));
  const [fundId, setFundId] = useState<string>('ALL');
  const [data, setData] = useState<LedgerResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadLedger = useCallback(async () => {
    try {
      const params = new URLSearchParams({ year, fundId });
      const res = await fetch(`/api/member/ledger?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load ledger');
      setData(json);
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load ledger',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [fundId, toast, year]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLedger();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadLedger]);

  const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map(String);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Financial Ledger</h1>
          <p className="text-sm text-slate-500 mt-1">Aggregated monthly organization revenue and expenses.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={y}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={fundId} onValueChange={setFundId}>
            <SelectTrigger className="w-52">
              <SelectValue placeholder="All Funds" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Funds</SelectItem>
              {(data?.funds ?? []).map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-muted-foreground">Loading ledger...</div>
      ) : !data ? (
        <div className="py-12 text-center text-muted-foreground">No data available.</div>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Cashflow Overview — {data.year}</CardTitle>
            </CardHeader>
            <CardContent>
              <MonthlyFinanceChart data={data.months} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Yearly Summary — {data.year}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Month</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Expense / Distribution</TableHead>
                    <TableHead className="text-right">Net</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.months.map((row) => (
                    <TableRow key={row.month}>
                      <TableCell className="font-mono">{row.month}</TableCell>
                      <TableCell className="text-right text-green-700">{formatCurrency(row.revenue)}</TableCell>
                      <TableCell className="text-right text-destructive">{formatCurrency(row.expense)}</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(row.net)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableHead>Yearly Total</TableHead>
                    <TableHead className="text-right">{formatCurrency(data.totalRevenue)}</TableHead>
                    <TableHead className="text-right">{formatCurrency(data.totalExpense)}</TableHead>
                    <TableHead className="text-right">{formatCurrency(data.totalNet)}</TableHead>
                  </TableRow>
                </TableFooter>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
