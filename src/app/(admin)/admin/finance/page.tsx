"use client";

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency } from '@/lib/utils';

interface FinanceFund {
  id: string;
  name: string;
  type: 'GENERAL' | 'ZAKAT' | 'TEMPORARY';
  status: 'ACTIVE' | 'CLOSED';
  balance: number;
}

interface FinanceMember {
  userId: string;
  memberId: string;
  name: string;
  email: string;
}

interface FinanceTx {
  id: string;
  receiptNo: string | null;
  kind: string;
  status: string;
  method: string;
  fundName: string;
  amount: number;
  memberName: string | null;
  memberCode: string | null;
  donorName: string | null;
  counterpartyName: string | null;
  category: string | null;
  purpose: string | null;
  occurredOn: string;
  isReversed: boolean;
  reversalOfId: string | null;
  reversalReason: string | null;
}

interface UploadedAttachment {
  publicId: string;
  fileName: string;
  mimeType: string | null;
}

const ZAKAT_CATEGORIES = [
  { value: 'FAQIR', label: 'Faqir (Poor)' },
  { value: 'MISKIN', label: 'Miskin (Needy)' },
  { value: 'AMIL', label: 'Amil (Zakat Administrator)' },
  { value: 'MUALLAF', label: 'Muallaf (New Muslim / Reconciliation)' },
  { value: 'RIQAB', label: 'Riqab (Freeing Captives/Debt Relief)' },
  { value: 'GHARIMIN', label: 'Gharimin (Indebted)' },
  { value: 'FISABILILLAH', label: 'Fi Sabilillah (Cause of Allah)' },
  { value: 'IBN_AS_SABIL', label: 'Ibn as-Sabil (Stranded Traveler)' },
];

export default function AdminFinancePage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<'ledger' | 'payment' | 'expense' | 'distribution'>('ledger');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const [funds, setFunds] = useState<FinanceFund[]>([]);
  const [members, setMembers] = useState<FinanceMember[]>([]);
  const [transactions, setTransactions] = useState<FinanceTx[]>([]);

  const [reverseDialog, setReverseDialog] = useState<FinanceTx | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [paymentForm, setPaymentForm] = useState({
    kind: 'MONTHLY_CONTRIBUTION' as 'MONTHLY_CONTRIBUTION' | 'MEMBERSHIP_FEE' | 'DONATION',
    memberUserId: '',
    donorName: '',
    donorEmail: '',
    donorPhone: '',
    fundId: '',
    amount: '',
    method: 'CASH' as 'CASH' | 'BANK_TRANSFER' | 'MOBILE_BANKING',
    occurredOn: todayStr,
    monthsText: currentMonthStr,
    note: '',
  });

  const [expenseForm, setExpenseForm] = useState({
    fundId: '',
    amount: '',
    category: '',
    counterpartyName: '',
    purpose: '',
    occurredOn: todayStr,
  });
  const [expenseAttachments, setExpenseAttachments] = useState<UploadedAttachment[]>([]);

  const [distForm, setDistForm] = useState({
    fundId: '',
    amount: '',
    beneficiaryName: '',
    category: 'FAQIR',
    purpose: '',
    occurredOn: todayStr,
  });
  const [distAttachments, setDistAttachments] = useState<UploadedAttachment[]>([]);

  const loadFinance = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/finance');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load finance data');
      setFunds(data.funds ?? []);
      setMembers(data.members ?? []);
      setTransactions(data.transactions ?? []);

      const activeFunds: FinanceFund[] = (data.funds ?? []).filter(
        (f: FinanceFund) => f.status === 'ACTIVE'
      );
      if (activeFunds.length > 0) {
        const general = activeFunds.find((f) => f.type === 'GENERAL') || activeFunds[0];
        setPaymentForm((p) => ({ ...p, fundId: p.fundId || general.id }));
        setExpenseForm((p) => ({ ...p, fundId: p.fundId || general.id }));
        setDistForm((p) => ({ ...p, fundId: p.fundId || general.id }));
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load finance data',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadFinance();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadFinance]);

  const handleAttachmentUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'expense' | 'distribution'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', 'attachment');

      const res = await fetch('/api/uploads/admin', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      const item: UploadedAttachment = {
        publicId: data.publicId,
        fileName: data.fileName,
        mimeType: data.mimeType,
      };
      if (target === 'expense') {
        setExpenseAttachments((prev) => [...prev, item]);
      } else {
        setDistAttachments((prev) => [...prev, item]);
      }
      toast({ title: 'Uploaded', description: `${file.name} attached.` });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Upload failed',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const months =
        paymentForm.kind === 'MONTHLY_CONTRIBUTION'
          ? paymentForm.monthsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;

      const res = await fetch('/api/admin/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'PAYMENT',
          kind: paymentForm.kind,
          memberUserId: paymentForm.kind !== 'DONATION' ? paymentForm.memberUserId || undefined : undefined,
          donorName: paymentForm.kind === 'DONATION' ? paymentForm.donorName || undefined : undefined,
          donorEmail: paymentForm.kind === 'DONATION' ? paymentForm.donorEmail || undefined : undefined,
          donorPhone: paymentForm.kind === 'DONATION' ? paymentForm.donorPhone || undefined : undefined,
          fundId: paymentForm.fundId,
          amount: parseFloat(paymentForm.amount),
          method: paymentForm.method,
          occurredOn: paymentForm.occurredOn,
          months,
          note: paymentForm.note || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record payment');
      toast({ title: 'Recorded', description: `Payment recorded. Receipt: ${data.receiptNumber}` });
      setPaymentForm((p) => ({ ...p, amount: '', note: '' }));
      setTab('ledger');
      void loadFinance();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to record payment',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expenseAttachments.length === 0) {
      toast({ title: 'Attachment Required', description: 'Upload at least 1 supporting document.', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'EXPENSE',
          fundId: expenseForm.fundId,
          amount: parseFloat(expenseForm.amount),
          category: expenseForm.category.trim(),
          counterpartyName: expenseForm.counterpartyName.trim(),
          purpose: expenseForm.purpose.trim(),
          occurredOn: expenseForm.occurredOn,
          attachments: expenseAttachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record expense');
      toast({ title: 'Recorded', description: 'Expense recorded in ledger.' });
      setExpenseForm((p) => ({ ...p, amount: '', category: '', counterpartyName: '', purpose: '' }));
      setExpenseAttachments([]);
      setTab('ledger');
      void loadFinance();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to record expense',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRecordDistribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (distAttachments.length === 0) {
      toast({ title: 'Attachment Required', description: 'Upload at least 1 supporting document.', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      const selectedFund = funds.find((f) => f.id === distForm.fundId);
      const res = await fetch('/api/admin/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'DISTRIBUTION',
          fundId: distForm.fundId,
          amount: parseFloat(distForm.amount),
          beneficiaryName: distForm.beneficiaryName.trim(),
          category: selectedFund?.type === 'ZAKAT' ? distForm.category : undefined,
          purpose: distForm.purpose.trim(),
          occurredOn: distForm.occurredOn,
          attachments: distAttachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record distribution');
      toast({ title: 'Recorded', description: 'Distribution recorded in ledger.' });
      setDistForm((p) => ({ ...p, amount: '', beneficiaryName: '', purpose: '' }));
      setDistAttachments([]);
      setTab('ledger');
      void loadFinance();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to record distribution',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmPending = async (transactionId: string) => {
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'CONFIRM_PENDING', transactionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to confirm');
      toast({ title: 'Confirmed', description: 'Pending payment finalized and credited.' });
      void loadFinance();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to confirm',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseDialog) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/admin/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REVERSE',
          transactionId: reverseDialog.id,
          reason: reverseReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reversal failed');
      toast({ title: 'Reversed', description: 'Transaction reversed.' });
      setReverseDialog(null);
      setReverseReason('');
      void loadFinance();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Reversal failed',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeFunds = funds.filter((f) => f.status === 'ACTIVE');
  const selectedDistFund = activeFunds.find((f) => f.id === distForm.fundId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Finance</h1>
          <p className="text-sm text-slate-500 mt-1">Record payments, expenses, Zakat/general distributions, and reversals.</p>
        </div>
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
          <Button variant={tab === 'ledger' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('ledger')}>
            Ledger
          </Button>
          <Button variant={tab === 'payment' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('payment')}>
            Record Payment
          </Button>
          <Button variant={tab === 'expense' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('expense')}>
            Record Expense
          </Button>
          <Button variant={tab === 'distribution' ? 'default' : 'ghost'} size="sm" onClick={() => setTab('distribution')}>
            Record Distribution
          </Button>
        </div>
      </div>

      {tab === 'payment' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Record Manual Payment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Payment Type">
                  <Select
                    value={paymentForm.kind}
                    onValueChange={(v) => setPaymentForm({ ...paymentForm, kind: v as typeof paymentForm.kind })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MONTHLY_CONTRIBUTION">Monthly Contribution</SelectItem>
                      <SelectItem value="MEMBERSHIP_FEE">Membership Fee</SelectItem>
                      <SelectItem value="DONATION">Donation</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Method">
                  <Select
                    value={paymentForm.method}
                    onValueChange={(v) => setPaymentForm({ ...paymentForm, method: v as typeof paymentForm.method })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">Cash</SelectItem>
                      <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                      <SelectItem value="MOBILE_BANKING">Mobile Banking</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              {paymentForm.kind !== 'DONATION' ? (
                <FormField label="Member" required>
                  <Select
                    value={paymentForm.memberUserId}
                    onValueChange={(v) => setPaymentForm({ ...paymentForm, memberUserId: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select member" />
                    </SelectTrigger>
                    <SelectContent>
                      {members.map((m) => (
                        <SelectItem key={m.userId} value={m.userId}>
                          {m.memberId} — {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Donor Name">
                    <Input
                      value={paymentForm.donorName}
                      onChange={(e) => setPaymentForm({ ...paymentForm, donorName: e.target.value })}
                    />
                  </FormField>
                  <FormField label="Donor Email">
                    <Input
                      type="email"
                      value={paymentForm.donorEmail}
                      onChange={(e) => setPaymentForm({ ...paymentForm, donorEmail: e.target.value })}
                    />
                  </FormField>
                  <FormField label="Donor Phone">
                    <Input
                      value={paymentForm.donorPhone}
                      onChange={(e) => setPaymentForm({ ...paymentForm, donorPhone: e.target.value })}
                    />
                  </FormField>
                </div>
              )}

              {paymentForm.kind === 'MONTHLY_CONTRIBUTION' && (
                <FormField label="Months (comma-separated YYYY-MM)" required>
                  <Input
                    value={paymentForm.monthsText}
                    onChange={(e) => setPaymentForm({ ...paymentForm, monthsText: e.target.value })}
                    placeholder="2026-01, 2026-02"
                    className="font-mono text-xs"
                    required
                  />
                </FormField>
              )}

              {paymentForm.kind === 'DONATION' && (
                <FormField label="Fund" required>
                  <Select
                    value={paymentForm.fundId}
                    onValueChange={(v) => setPaymentForm({ ...paymentForm, fundId: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select fund" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeFunds.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.name} ({formatCurrency(f.balance)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Amount" required>
                  <Input
                    type="number"
                    min="1"
                    step="0.01"
                    prefixText="BDT"
                    className="tabular-nums"
                    required
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  />
                </FormField>
                <FormField label="Date" required>
                  <Input
                    type="date"
                    required
                    value={paymentForm.occurredOn}
                    onChange={(e) => setPaymentForm({ ...paymentForm, occurredOn: e.target.value })}
                  />
                </FormField>
              </div>

              <FormField label="Note">
                <Input
                  value={paymentForm.note}
                  onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
                  placeholder="Optional payment reference or memo"
                />
              </FormField>

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Recording...' : 'Record Payment'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 'expense' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Record Expense (Non-Zakat Funds)</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRecordExpense} className="space-y-4">
              <FormField label="Fund" required>
                <Select
                  value={expenseForm.fundId}
                  onValueChange={(v) => setExpenseForm({ ...expenseForm, fundId: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select fund" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeFunds
                      .filter((f) => f.type !== 'ZAKAT')
                      .map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.name} (Bal: {formatCurrency(f.balance)})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Category" required>
                  <Input
                    required
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    placeholder="e.g. Office Supplies"
                  />
                </FormField>
                <FormField label="Vendor / Counterparty" required>
                  <Input
                    required
                    value={expenseForm.counterpartyName}
                    onChange={(e) => setExpenseForm({ ...expenseForm, counterpartyName: e.target.value })}
                  />
                </FormField>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Amount" required>
                  <Input
                    type="number"
                    min="1"
                    step="0.01"
                    prefixText="BDT"
                    className="tabular-nums"
                    required
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                  />
                </FormField>
                <FormField label="Date" required>
                  <Input
                    type="date"
                    required
                    value={expenseForm.occurredOn}
                    onChange={(e) => setExpenseForm({ ...expenseForm, occurredOn: e.target.value })}
                  />
                </FormField>
              </div>
              <FormField label="Purpose" required>
                <Textarea
                  rows={2}
                  required
                  value={expenseForm.purpose}
                  onChange={(e) => setExpenseForm({ ...expenseForm, purpose: e.target.value })}
                />
              </FormField>
              <FormField label="Voucher / Receipt Attachment" required hint="JPG, PNG, or PDF.">
                <Input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  disabled={isUploading}
                  onChange={(e) => handleAttachmentUpload(e, 'expense')}
                />
                {expenseAttachments.length > 0 && (
                  <p className="text-xs font-medium text-emerald-700 mt-1">
                    Attached: {expenseAttachments.map((a) => a.fileName).join(', ')}
                  </p>
                )}
              </FormField>
              <Button type="submit" disabled={isSubmitting || isUploading}>
                {isSubmitting ? 'Recording...' : 'Record Expense'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 'distribution' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Record Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRecordDistribution} className="space-y-4">
              <FormField label="Fund" required>
                <Select
                  value={distForm.fundId}
                  onValueChange={(v) => setDistForm({ ...distForm, fundId: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select fund" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeFunds.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name} (Bal: {formatCurrency(f.balance)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              {selectedDistFund?.type === 'ZAKAT' && (
                <FormField label="Eligible Zakat Asnaf Category" required>
                  <Select
                    value={distForm.category}
                    onValueChange={(v) => setDistForm({ ...distForm, category: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ZAKAT_CATEGORIES.map((c) => (
                        <SelectItem key={c.value} value={c.value}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Beneficiary Name" required>
                  <Input
                    required
                    value={distForm.beneficiaryName}
                    onChange={(e) => setDistForm({ ...distForm, beneficiaryName: e.target.value })}
                  />
                </FormField>
                <FormField label="Date" required>
                  <Input
                    type="date"
                    required
                    value={distForm.occurredOn}
                    onChange={(e) => setDistForm({ ...distForm, occurredOn: e.target.value })}
                  />
                </FormField>
              </div>
              <FormField label="Amount" required>
                <Input
                  type="number"
                  min="1"
                  step="0.01"
                  prefixText="BDT"
                  className="tabular-nums"
                  required
                  value={distForm.amount}
                  onChange={(e) => setDistForm({ ...distForm, amount: e.target.value })}
                />
              </FormField>
              <FormField label="Purpose" required>
                <Textarea
                  rows={2}
                  required
                  value={distForm.purpose}
                  onChange={(e) => setDistForm({ ...distForm, purpose: e.target.value })}
                />
              </FormField>
              <FormField label="Supporting Attachment" required hint="JPG, PNG, or PDF.">
                <Input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  disabled={isUploading}
                  onChange={(e) => handleAttachmentUpload(e, 'distribution')}
                />
                {distAttachments.length > 0 && (
                  <p className="text-xs font-medium text-emerald-700 mt-1">
                    Attached: {distAttachments.map((a) => a.fileName).join(', ')}
                  </p>
                )}
              </FormField>
              <Button type="submit" disabled={isSubmitting || isUploading}>
                {isSubmitting ? 'Recording...' : 'Record Distribution'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === 'ledger' && (
        <Card>
          <CardHeader>
            <CardTitle>Transactions ({transactions.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-center text-muted-foreground py-8">Loading transactions...</p>
            ) : transactions.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No transactions recorded yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Receipt</TableHead>
                    <TableHead>Kind</TableHead>
                    <TableHead>Fund</TableHead>
                    <TableHead>Party</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell>{new Date(tx.occurredOn).toLocaleDateString()}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {tx.receiptNo ? (
                          <a
                            href={`/api/receipts/${tx.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline"
                          >
                            {tx.receiptNo}
                          </a>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>{tx.kind.replace(/_/g, ' ')}</TableCell>
                      <TableCell>{tx.fundName}</TableCell>
                      <TableCell>
                        {tx.memberName || tx.donorName || tx.counterpartyName || '-'}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={tx.status} />
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums text-slate-900">
                        {formatCurrency(tx.amount)}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          {tx.status === 'PENDING' && (
                            <Button
                              size="sm"
                              disabled={isSubmitting}
                              onClick={() => handleConfirmPending(tx.id)}
                            >
                              Confirm
                            </Button>
                          )}
                          {tx.status === 'COMPLETED' &&
                            !tx.reversalOfId &&
                            !tx.isReversed &&
                            tx.kind !== 'FUND_CLOSURE_TRANSFER' && (
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => {
                                  setReverseDialog(tx);
                                  setReverseReason('');
                                }}
                              >
                                Reverse
                              </Button>
                            )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {reverseDialog && (
        <Dialog open onOpenChange={() => setReverseDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reverse Transaction</DialogTitle>
              <DialogDescription>
                Reverse {reverseDialog.kind.replace(/_/g, ' ')} of{' '}
                <strong>{formatCurrency(reverseDialog.amount)}</strong>? Reversals do not generate receipts.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleReverse} className="space-y-4">
              <FormField label="Reason" htmlFor="rev-reason" required hint="Minimum 5 characters for audit trail.">
                <Textarea
                  id="rev-reason"
                  rows={3}
                  minLength={5}
                  required
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                />
              </FormField>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setReverseDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={isSubmitting || reverseReason.trim().length < 5}>
                  {isSubmitting ? 'Reversing...' : 'Confirm Reversal'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
