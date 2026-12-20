"use client";

import { useEffect, useState } from 'react';
import { Banknote, Building2, CreditCard, Lock, Mail, Phone, Smartphone, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormField } from '@/components/ui/form-field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/components/ui/use-toast';
import { TurnstileWidget } from '@/components/ui/turnstile-widget';
import { BackButton } from '@/components/ui/back-button';
import { donationSchema } from '@/lib/validations';
import { cn, formatCurrency } from '@/lib/utils';

interface PublicFund {
  id: string;
  slug: string;
  name: string;
  type: 'GENERAL' | 'ZAKAT' | 'TEMPORARY';
  description: string | null;
  targetAmount: number | null;
}

const PAYMENT_METHODS = [
  {
    value: 'PAYSTATION',
    label: 'Pay Online (Paystation)',
    description: 'Instant card, bKash, Nagad or net banking checkout',
    icon: CreditCard,
  },
  {
    value: 'BANK_TRANSFER',
    label: 'Bank Transfer',
    description: 'Record transfer pledge for admin receipt verification',
    icon: Building2,
  },
  {
    value: 'MOBILE_BANKING',
    label: 'Mobile Banking',
    description: 'Send via bKash/Nagad manually and record pledge',
    icon: Smartphone,
  },
  {
    value: 'CASH',
    label: 'Cash (Hand to Hand)',
    description: 'Direct cash pledge recorded at our welfare office',
    icon: Banknote,
  },
];

const PRESET_AMOUNTS = [500, 1000, 2500, 5000];

export default function DonatePage() {
  const { toast } = useToast();
  const [funds, setFunds] = useState<PublicFund[]>([]);
  const [fundsLoading, setFundsLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [pledgeMessage, setPledgeMessage] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);

  const [formData, setFormData] = useState({
    fundId: '',
    amount: '',
    donorName: '',
    donorEmail: '',
    donorPhone: '',
    isAnonymous: false,
    method: 'PAYSTATION',
  });

  useEffect(() => {
    let active = true;
    fetch('/api/funds/public')
      .then((res) => res.json())
      .then((data: PublicFund[]) => {
        if (!active || !Array.isArray(data)) return;
        setFunds(data);
        const search = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const requestedFundId = search?.get('fundId') || '';
        const requestedAmount = search?.get('amount') || '';
        const validFundId = data.some((f) => f.id === requestedFundId) ? requestedFundId : '';
        const validAmount =
          requestedAmount && !Number.isNaN(Number(requestedAmount)) && Number(requestedAmount) > 0
            ? requestedAmount
            : '';

        if (data.length > 0 || validAmount) {
          setFormData((prev) => ({
            ...prev,
            fundId: prev.fundId || validFundId || data[0]?.id || '',
            amount: prev.amount || validAmount,
          }));
        }
      })
      .catch(() => {
        toast({
          title: 'Error',
          description: 'Could not load active funds.',
          variant: 'destructive',
        });
      })
      .finally(() => {
        if (active) setFundsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setPledgeMessage(null);

    try {
      const validated = donationSchema.parse({
        ...formData,
        donorName: formData.isAnonymous ? undefined : formData.donorName || undefined,
        donorEmail: formData.isAnonymous ? undefined : formData.donorEmail || undefined,
        donorPhone: formData.isAnonymous ? undefined : formData.donorPhone || undefined,
        amount: parseFloat(formData.amount),
        idempotencyKey: crypto.randomUUID(),
        turnstileToken: turnstileToken || undefined,
      });

      const response = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...validated, kind: 'DONATION' }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Payment initiation failed');
      }

      if (validated.method === 'PAYSTATION' && data.gatewayUrl) {
        window.location.href = data.gatewayUrl;
        return;
      }

      const msg =
        data.message ||
        'Donation pledge recorded. An administrator will verify your transfer and issue a receipt.';
      setPledgeMessage(msg);
      toast({
        title: 'Pledge Recorded',
        description: msg,
      });
      setFormData((prev) => ({ ...prev, amount: '' }));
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
    <div className="public-theme min-h-screen bg-secondary py-10 px-4">
      <div className="container mx-auto max-w-3xl">
        <div className="mb-4">
          <BackButton fallbackHref="/" label="Back to home" />
        </div>
        <h1 className="text-3xl font-semibold mb-2">Donate</h1>
      <p className="text-muted-foreground mb-8">
        Your contribution makes a difference in the lives of those in need.
      </p>

      {pledgeMessage && (
        <Card className="mb-6 border-green-200 bg-green-50">
          <CardContent className="p-4 text-sm text-green-800">{pledgeMessage}</CardContent>
        </Card>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg">1. Donation Details</CardTitle>
            <CardDescription>Select a fund, contribution amount, and preferred payment method.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-6">
            <FormField label="Select Fund" htmlFor="fundId" required>
              {fundsLoading ? (
                <p className="text-sm text-muted-foreground py-2">Loading active funds...</p>
              ) : (
                <Select
                  value={formData.fundId}
                  onValueChange={(v) => setFormData({ ...formData, fundId: v })}
                >
                  <SelectTrigger id="fundId">
                    <SelectValue placeholder="Select fund" />
                  </SelectTrigger>
                  <SelectContent>
                    {funds.map((fund) => (
                      <SelectItem key={fund.id} value={fund.id}>
                        {fund.name}
                        {fund.description ? ` — ${fund.description}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>

            <FormField
              label="Contribution Amount"
              htmlFor="amount"
              required
              hint="Choose a quick preset or enter any custom amount in BDT."
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2.5">
                {PRESET_AMOUNTS.map((preset) => {
                  const selected = formData.amount === String(preset);
                  return (
                    <Button
                      key={preset}
                      type="button"
                      size="sm"
                      variant={selected ? 'default' : 'outline'}
                      className={cn(
                        'h-9 font-semibold tabular-nums',
                        !selected && 'border-slate-200 hover:border-emerald-600/50'
                      )}
                      onClick={() => setFormData({ ...formData, amount: String(preset) })}
                    >
                      ৳{preset.toLocaleString('en-BD')}
                    </Button>
                  );
                })}
              </div>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="1"
                prefixText="BDT"
                className="tabular-nums font-medium"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                placeholder="Enter custom amount"
              />
            </FormField>

            <div className="space-y-2">
              <Label className="block">Payment Method</Label>
              <RadioGroup
                value={formData.method}
                onValueChange={(v) => setFormData({ ...formData, method: v })}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                {PAYMENT_METHODS.map((method) => {
                  const Icon = method.icon;
                  const active = formData.method === method.value;
                  return (
                    <label
                      key={method.value}
                      htmlFor={`method-${method.value}`}
                      className={cn(
                        'flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-all',
                        active
                          ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-600/15'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                      )}
                    >
                      <RadioGroupItem
                        value={method.value}
                        id={`method-${method.value}`}
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                          <Icon className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">{method.label}</span>
                        </div>
                        <p className="text-xs text-slate-500 leading-snug">{method.description}</p>
                      </div>
                    </label>
                  );
                })}
              </RadioGroup>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg">2. Donor Information</CardTitle>
            <CardDescription>Used for issuing your official numbered PDF payment receipt.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-6">
            <label
              htmlFor="anonymous"
              className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors"
            >
              <Checkbox
                id="anonymous"
                checked={formData.isAnonymous}
                onCheckedChange={(c) => setFormData({ ...formData, isAnonymous: c as boolean })}
                className="mt-0.5"
              />
              <div>
                <span className="block text-sm font-semibold text-slate-800">Donate Anonymously</span>
                <span className="block text-xs text-slate-500">
                  Keep your name and email off donor attribution records.
                </span>
              </div>
            </label>

            {!formData.isAnonymous && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Your Name" htmlFor="donorName" required>
                  <Input
                    id="donorName"
                    leadingIcon={<User className="h-4 w-4" />}
                    value={formData.donorName}
                    onChange={(e) => setFormData({ ...formData, donorName: e.target.value })}
                    required={!formData.isAnonymous}
                    placeholder="Full name"
                  />
                </FormField>
                <FormField label="Email Address" htmlFor="donorEmail" required>
                  <Input
                    id="donorEmail"
                    type="email"
                    leadingIcon={<Mail className="h-4 w-4" />}
                    value={formData.donorEmail}
                    onChange={(e) => setFormData({ ...formData, donorEmail: e.target.value })}
                    required={!formData.isAnonymous}
                    placeholder="email@example.com"
                  />
                </FormField>
                <FormField label="Phone Number" htmlFor="donorPhone" className="sm:col-span-2" hint="Optional, used for SMS or receipt coordination.">
                  <Input
                    id="donorPhone"
                    leadingIcon={<Phone className="h-4 w-4" />}
                    value={formData.donorPhone}
                    onChange={(e) => setFormData({ ...formData, donorPhone: e.target.value })}
                    placeholder="+880 1XXX-XXXXXX"
                  />
                </FormField>
              </div>
            )}

            <TurnstileWidget onVerify={setTurnstileToken} resetSignal={turnstileReset} />
          </CardContent>
        </Card>

        <div className="space-y-2.5">
          <Button type="submit" className="w-full h-11 text-base font-semibold" size="lg" disabled={isLoading || fundsLoading || !formData.fundId}>
            {isLoading
              ? 'Processing...'
              : `Continue to donate ${formData.amount && !Number.isNaN(parseFloat(formData.amount)) ? formatCurrency(parseFloat(formData.amount)) : ''}`}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5" />
            <span>Encrypted checkout via Paystation • Official PDF receipt generated upon completion</span>
          </p>
        </div>
      </form>
      </div>
    </div>
  );
}
