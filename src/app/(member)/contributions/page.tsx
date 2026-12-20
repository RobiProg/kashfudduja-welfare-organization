"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency } from '@/lib/utils';

interface ContributionMonth {
  month: string;
  label: string;
  feeDue: number;
  paid: number;
  remaining: number;
  status: 'PAID' | 'PARTIAL' | 'DUE' | 'UPCOMING' | 'PRE_JOIN' | 'INACTIVE';
  selectable: boolean;
}

interface ActiveFund {
  id: string;
  name: string;
  type: string;
}

interface PaymentRow {
  id: string;
  receiptNo: string | null;
  kind: string;
  status: string;
  method: string;
  amount: number;
  occurredOn: string;
}

export default function MemberContributionsPage() {
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear));
  const [isLoading, setIsLoading] = useState(true);
  const [isPaying, setIsPaying] = useState(false);
  const [method, setMethod] = useState<'PAYSTATION' | 'BANK_TRANSFER' | 'MOBILE_BANKING' | 'CASH'>('PAYSTATION');
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [extraAmountInput, setExtraAmountInput] = useState<string>('');
  const [extraFundId, setExtraFundId] = useState<string>('');

  const [data, setData] = useState<{
    memberStatus: string;
    membershipFeePaid: boolean;
    membershipFeeAmount: number;
    currentYear: number;
    selectedYear: number;
    activeFunds: ActiveFund[];
    months: ContributionMonth[];
    payments: PaymentRow[];
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch(`/api/member/contributions?year=${selectedYear}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load contributions');
      setData(json);
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load contributions',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [selectedYear, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const dueMonths = useMemo(
    () => (data?.months ?? []).filter((m) => m.selectable && (m.status === 'DUE' || m.status === 'PARTIAL')),
    [data]
  );

  const selectableMonths = useMemo(
    () => (data?.months ?? []).filter((m) => m.selectable),
    [data]
  );

  const selectedMonthsTotal = useMemo(() => {
    const map = new Map((data?.months ?? []).map((m) => [m.month, m.remaining]));
    return selectedMonths.reduce((sum, m) => sum + (map.get(m) ?? 0), 0);
  }, [data, selectedMonths]);

  const extraAmount = useMemo(() => {
    const val = parseFloat(extraAmountInput);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [extraAmountInput]);

  const grandTotal = selectedMonthsTotal + extraAmount;

  const toggleMonth = (month: string) => {
    setSelectedMonths((prev) =>
      prev.includes(month) ? prev.filter((item) => item !== month) : [...prev, month]
    );
  };

  const handlePayMembershipFee = async () => {
    setIsPaying(true);
    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'MEMBERSHIP_FEE',
          method,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Payment initiation failed');

      if (method === 'PAYSTATION' && json.gatewayUrl) {
        window.location.href = json.gatewayUrl;
        return;
      }

      toast({ title: 'Recorded', description: json.message || 'Application/membership fee pledge recorded.' });
      void loadData();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Payment failed',
        variant: 'destructive',
      });
    } finally {
      setIsPaying(false);
    }
  };

  const effectiveExtraFundId = extraFundId || data?.activeFunds?.[0]?.id || '';

  const handlePayContributions = async () => {
    if (grandTotal <= 0) return;
    setIsPaying(true);
    try {
      const res = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'MONTHLY_CONTRIBUTION',
          months: selectedMonths,
          extraAmount,
          extraFundId: extraAmount > 0 && effectiveExtraFundId ? effectiveExtraFundId : undefined,
          amount: grandTotal,
          method,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Payment initiation failed');

      if (method === 'PAYSTATION' && json.gatewayUrl) {
        window.location.href = json.gatewayUrl;
        return;
      }

      toast({ title: 'Recorded', description: json.message || 'Contribution pledge recorded.' });
      setSelectedMonths([]);
      setExtraAmountInput('');
      void loadData();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Payment failed',
        variant: 'destructive',
      });
    } finally {
      setIsPaying(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Loading contributions...</div>;
  }

  if (!data) {
    return <div className="py-12 text-center text-muted-foreground">Contribution data unavailable.</div>;
  }

  const yearOptions = [currentYear - 1, currentYear, currentYear + 1].map(String);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Monthly Contributions</h1>
          <p className="text-muted-foreground">
            Select one or more months for {data.selectedYear}, and optionally add an extra voluntary amount.
          </p>
        </div>
        <div className="w-36">
          <Label className="text-xs text-muted-foreground">Year</Label>
          <Select
            value={selectedYear}
            onValueChange={(y) => {
              setSelectedMonths([]);
              setSelectedYear(y);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((y) => (
                <SelectItem key={y} value={y}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!data.membershipFeePaid && (
        <Card className="border-amber-300 bg-amber-50">
          <CardHeader>
            <CardTitle className="text-amber-900">One-Time Application / Membership Fee</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <p className="text-sm text-amber-800">
              Amount Due: <strong>{formatCurrency(data.membershipFeeAmount)}</strong>
            </p>
            <Button onClick={handlePayMembershipFee} disabled={isPaying}>
              {isPaying ? 'Processing...' : 'Pay Application Fee'}
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle>Months of {data.selectedYear}</CardTitle>
            <div className="flex flex-wrap gap-2">
              {dueMonths.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedMonths(dueMonths.map((m) => m.month))}
                >
                  Select Due ({dueMonths.length})
                </Button>
              )}
              {selectableMonths.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedMonths(selectableMonths.map((m) => m.month))}
                >
                  Select All Payable ({selectableMonths.length})
                </Button>
              )}
              {selectedMonths.length > 0 && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedMonths([])}>
                  Clear
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10"></TableHead>
                  <TableHead>Month</TableHead>
                  <TableHead>Fee Due</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.months.map((item) => (
                  <TableRow key={item.month} className={!item.selectable ? 'opacity-60' : undefined}>
                    <TableCell>
                      {item.selectable && (
                        <Checkbox
                          checked={selectedMonths.includes(item.month)}
                          onCheckedChange={() => toggleMonth(item.month)}
                        />
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{item.label}</TableCell>
                    <TableCell>{item.feeDue > 0 ? formatCurrency(item.feeDue) : '-'}</TableCell>
                    <TableCell>{item.paid > 0 ? formatCurrency(item.paid) : '-'}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={item.status}
                        label={item.status === 'PRE_JOIN' ? 'Before Joining' : undefined}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Payment Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2 border-b pb-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Selected Months ({selectedMonths.length})</span>
                <span>{formatCurrency(selectedMonthsTotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Extra Contribution</span>
                <span>{formatCurrency(extraAmount)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold pt-1">
                <span>Total to Pay</span>
                <span>{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="extraAmount">Extra Amount (Optional, BDT)</Label>
              <Input
                id="extraAmount"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={extraAmountInput}
                onChange={(e) => setExtraAmountInput(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Pay an extra voluntary contribution alongside selected months or on its own.
              </p>
            </div>

            {extraAmount > 0 && data.activeFunds.length > 0 && (
              <div className="space-y-2">
                <Label>Allocate Extra Amount To</Label>
                <Select value={effectiveExtraFundId} onValueChange={setExtraFundId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select fund" />
                  </SelectTrigger>
                  <SelectContent>
                    {data.activeFunds.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label>Payment Method</Label>
              <RadioGroup
                value={method}
                onValueChange={(v) => setMethod(v as typeof method)}
                className="grid gap-2 mt-2"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="PAYSTATION" id="c-paystation" />
                  <Label htmlFor="c-paystation">Pay Online (Paystation)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="BANK_TRANSFER" id="c-bank" />
                  <Label htmlFor="c-bank">Bank Transfer</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="MOBILE_BANKING" id="c-mobile" />
                  <Label htmlFor="c-mobile">Mobile Banking</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="CASH" id="c-cash" />
                  <Label htmlFor="c-cash">Cash</Label>
                </div>
              </RadioGroup>
            </div>

            <Button
              type="button"
              className="w-full"
              disabled={isPaying || grandTotal <= 0}
              onClick={handlePayContributions}
            >
              {isPaying ? 'Processing...' : `Pay ${formatCurrency(grandTotal)}`}
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
        </CardHeader>
        <CardContent>
          {data.payments.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No payments yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{new Date(p.occurredOn).toLocaleDateString()}</TableCell>
                    <TableCell>{p.kind.replace(/_/g, ' ')}</TableCell>
                    <TableCell>{p.method.replace(/_/g, ' ')}</TableCell>
                    <TableCell><StatusBadge status={p.status} /></TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{formatCurrency(p.amount)}</TableCell>
                    <TableCell>
                      {p.status === 'COMPLETED' || p.status === 'REVERSED' ? (
                        <a
                          href={`/api/receipts/${p.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm text-primary hover:underline"
                        >
                          {p.receiptNo || 'Download'}
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">-</span>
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
