"use client";

import { useCallback, useEffect, useState } from 'react';
import { Building2, Mail, MapPin, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';

interface FeeSetting {
  id: string;
  kind: 'MONTHLY_CONTRIBUTION' | 'MEMBERSHIP_FEE';
  amount: number;
  effectiveFrom: string;
  createdById: string | null;
  createdAt: string;
}

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [feeSettings, setFeeSettings] = useState<FeeSetting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingOrg, setIsSavingOrg] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    kind: 'MONTHLY_CONTRIBUTION' as 'MONTHLY_CONTRIBUTION' | 'MEMBERSHIP_FEE',
    amount: '',
    effectiveFrom: '',
  });
  const [orgSettings, setOrgSettings] = useState({
    org_name: 'Kashfudduja Welfare Organization',
    org_address: 'Dhaka, Bangladesh',
    org_phone: '+880 XXXXXXXXXX',
    org_email: 'info@kashfudduja.org',
    bank_details: '',
    payment_instructions: '',
  });

  const fetchAll = useCallback(async () => {
    try {
      const [feeRes, orgRes] = await Promise.all([
        fetch('/api/admin/fee-settings'),
        fetch('/api/admin/settings'),
      ]);
      if (feeRes.ok) {
        setFeeSettings(await feeRes.json());
      }
      if (orgRes.ok) {
        const orgMap = (await orgRes.json()) as Record<string, string>;
        setOrgSettings((prev) => ({
          ...prev,
          ...orgMap,
        }));
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to load settings', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchAll]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const data = {
        kind: formData.kind,
        amount: parseFloat(formData.amount),
        effectiveFrom: formData.effectiveFrom,
      };

      const url = editingId ? `/api/admin/fee-settings/${editingId}` : '/api/admin/fee-settings';
      const method = editingId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save');
      }

      toast({ title: 'Success', description: editingId ? 'Fee setting updated' : 'Fee setting created' });
      setEditingId(null);
      setFormData({ kind: 'MONTHLY_CONTRIBUTION', amount: '', effectiveFrom: '' });
      void fetchAll();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingOrg(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: orgSettings }),
      });
      if (!res.ok) throw new Error('Failed to save organization settings');
      toast({ title: 'Saved', description: 'Organization settings updated.' });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save',
        variant: 'destructive',
      });
    } finally {
      setIsSavingOrg(false);
    }
  };

  const handleEdit = (fee: FeeSetting) => {
    setEditingId(fee.id);
    setFormData({
      kind: fee.kind,
      amount: fee.amount.toString(),
      effectiveFrom: fee.effectiveFrom.split('T')[0],
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this fee setting?')) return;
    try {
      const response = await fetch(`/api/admin/fee-settings/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete');
      toast({ title: 'Success', description: 'Fee setting deleted' });
      void fetchAll();
    } catch {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setFormData({ kind: 'MONTHLY_CONTRIBUTION', amount: '', effectiveFrom: '' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Manage organization details, payment instructions, and fee schedules.</p>
      </div>

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>Organization Information &amp; Payment Instructions</CardTitle>
          <CardDescription>Displayed on public pages, contact sections, and official receipts.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSaveOrg} className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
            <FormField label="Organization Name" htmlFor="org_name">
              <Input
                id="org_name"
                leadingIcon={<Building2 className="h-4 w-4" />}
                value={orgSettings.org_name}
                onChange={(e) => setOrgSettings({ ...orgSettings, org_name: e.target.value })}
              />
            </FormField>
            <FormField label="Email" htmlFor="org_email">
              <Input
                id="org_email"
                type="email"
                leadingIcon={<Mail className="h-4 w-4" />}
                value={orgSettings.org_email}
                onChange={(e) => setOrgSettings({ ...orgSettings, org_email: e.target.value })}
              />
            </FormField>
            <FormField label="Phone" htmlFor="org_phone">
              <Input
                id="org_phone"
                leadingIcon={<Phone className="h-4 w-4" />}
                value={orgSettings.org_phone}
                onChange={(e) => setOrgSettings({ ...orgSettings, org_phone: e.target.value })}
              />
            </FormField>
            <FormField label="Address" htmlFor="org_address">
              <Input
                id="org_address"
                leadingIcon={<MapPin className="h-4 w-4" />}
                value={orgSettings.org_address}
                onChange={(e) => setOrgSettings({ ...orgSettings, org_address: e.target.value })}
              />
            </FormField>
            <FormField label="Bank Details" htmlFor="bank_details" className="md:col-span-2">
              <Textarea
                id="bank_details"
                rows={2}
                value={orgSettings.bank_details}
                onChange={(e) => setOrgSettings({ ...orgSettings, bank_details: e.target.value })}
              />
            </FormField>
            <FormField label="Payment Instructions" htmlFor="payment_instructions" className="md:col-span-2">
              <Textarea
                id="payment_instructions"
                rows={2}
                value={orgSettings.payment_instructions}
                onChange={(e) => setOrgSettings({ ...orgSettings, payment_instructions: e.target.value })}
              />
            </FormField>
            <div className="md:col-span-2 pt-1">
              <Button type="submit" disabled={isSavingOrg}>
                {isSavingOrg ? 'Saving...' : 'Save Organization Settings'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>{editingId ? 'Edit Fee Setting' : 'Create Fee Setting'}</CardTitle>
          <CardDescription>Configure effective monthly contribution rates and one-time application fees.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-3xl">
            <FormField label="Fee Type" htmlFor="kind">
              <select
                id="kind"
                value={formData.kind}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    kind: e.target.value as 'MONTHLY_CONTRIBUTION' | 'MEMBERSHIP_FEE',
                  })
                }
                className="flex h-10.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-2xs transition-all hover:border-slate-300 focus:outline-none focus:border-emerald-600 focus:ring-3 focus:ring-emerald-600/15 disabled:bg-slate-50"
                disabled={!!editingId}
              >
                <option value="MONTHLY_CONTRIBUTION">Monthly Contribution</option>
                <option value="MEMBERSHIP_FEE">Membership Fee</option>
              </select>
            </FormField>
            <FormField label="Amount" htmlFor="amount" required>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                prefixText="BDT"
                className="tabular-nums"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                placeholder="100.00"
              />
            </FormField>
            <FormField label="Effective From" htmlFor="effectiveFrom" required>
              <Input
                id="effectiveFrom"
                type="date"
                value={formData.effectiveFrom}
                onChange={(e) => setFormData({ ...formData, effectiveFrom: e.target.value })}
                required
              />
            </FormField>
            <div className="md:col-span-3 flex gap-2 pt-1">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : editingId ? 'Update' : 'Create'}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={handleCancel}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Existing Fee Settings</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center text-muted-foreground py-8">Loading...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Effective From</TableHead>
                  <TableHead>Created By</TableHead>
                  <TableHead>Created At</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feeSettings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                      No fee settings configured
                    </TableCell>
                  </TableRow>
                ) : (
                  feeSettings.map((fee) => (
                    <TableRow key={fee.id}>
                      <TableCell>{fee.kind.replace('_', ' ')}</TableCell>
                      <TableCell>
                        {Number(fee.amount).toLocaleString('en-BD', { style: 'currency', currency: 'BDT' })}
                      </TableCell>
                      <TableCell>{new Date(fee.effectiveFrom).toLocaleDateString()}</TableCell>
                      <TableCell>{fee.createdById || 'System'}</TableCell>
                      <TableCell>{new Date(fee.createdAt).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={() => handleEdit(fee)}>
                            Edit
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => handleDelete(fee.id)}>
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
