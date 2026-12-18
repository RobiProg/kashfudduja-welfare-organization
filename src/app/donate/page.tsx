"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Checkbox } from '@/components/ui/checkbox';
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '@/components/ui/toast';
import { useToast } from '@/components/ui/use-toast';
import { donationSchema } from '@/lib/validations';
import { formatCurrency } from '@/lib/utils';

const PAYMENT_METHODS = [
  { value: 'PAYSTATION', label: 'Pay Online (Paystation)' },
  { value: 'CASH', label: 'Cash (Hand to Hand)' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'MOBILE_BANKING', label: 'Mobile Banking' },
];

const FUNDS = [
  { id: 'general', name: 'General Fund', description: 'General charitable activities' },
  { id: 'zakat', name: 'Zakat Fund', description: 'Zakat distributions (Shariah compliant)' },
];

export default function DonatePage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    fundId: 'general',
    amount: '',
    donorName: '',
    donorEmail: '',
    donorPhone: '',
    isAnonymous: false,
    method: 'PAYSTATION',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const validated = donationSchema.parse({
        ...formData,
        amount: parseFloat(formData.amount),
        idempotencyKey: crypto.randomUUID(),
      });

      const response = await fetch('/api/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validated),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Payment initiation failed');
      }

      if (validated.method === 'PAYSTATION' && data.gatewayUrl) {
        window.location.href = data.gatewayUrl;
      } else {
        toast({
          title: 'Success',
          description: 'Payment recorded. Receipt will be emailed.',
        });
        router.push('/donate?success=true');
      }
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
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <h1 className="text-3xl font-bold mb-2">Donate</h1>
      <p className="text-muted-foreground mb-8">Your contribution makes a difference in the lives of those in need.</p>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Donation Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="fundId">Fund</Label>
              <Select value={formData.fundId} onValueChange={(v) => setFormData({ ...formData, fundId: v })} >
                <SelectTrigger>
                  <SelectValue placeholder="Select fund" />
                </SelectTrigger>
                <SelectContent>
                  {FUNDS.map((fund) => (
                    <SelectItem key={fund.id} value={fund.id}>
                      {fund.name} - {fund.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="amount">Amount (BDT)</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="1"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                placeholder="Enter amount"
              />
            </div>

            <div>
              <Label>Payment Method</Label>
              <RadioGroup
                value={formData.method}
                onValueChange={(v) => setFormData({ ...formData, method: v })}
                className="grid gap-2"
              >
                {PAYMENT_METHODS.map((method) => (
                  <div key={method.value} className="flex items-center space-x-2">
                    <RadioGroupItem value={method.value} className="mt-0" />
                    <Label>{method.label}</Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Donor Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="anonymous"
                checked={formData.isAnonymous}
                onCheckedChange={(c) => setFormData({ ...formData, isAnonymous: c as boolean })}
              />
              <Label htmlFor="anonymous">Donate Anonymously</Label>
            </div>

            {!formData.isAnonymous && (
              <>
                <div>
                  <Label htmlFor="donorName">Your Name *</Label>
                  <Input
                    id="donorName"
                    value={formData.donorName}
                    onChange={(e) => setFormData({ ...formData, donorName: e.target.value })}
                    required={!formData.isAnonymous}
                    placeholder="Full name"
                  />
                </div>
                <div>
                  <Label htmlFor="donorEmail">Email *</Label>
                  <Input
                    id="donorEmail"
                    type="email"
                    value={formData.donorEmail}
                    onChange={(e) => setFormData({ ...formData, donorEmail: e.target.value })}
                    required={!formData.isAnonymous}
                    placeholder="email@example.com"
                  />
                </div>
                <div>
                  <Label htmlFor="donorPhone">Phone</Label>
                  <Input
                    id="donorPhone"
                    value={formData.donorPhone}
                    onChange={(e) => setFormData({ ...formData, donorPhone: e.target.value })}
                    placeholder="+880 XXXXXXXXXX"
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
          {isLoading ? 'Processing...' : `Donate ${formData.amount ? formatCurrency(parseFloat(formData.amount)) : ''}`}
        </Button>
      </form>

      <ToastProvider>
        <ToastViewport />
      </ToastProvider>
    </div>
  );
}