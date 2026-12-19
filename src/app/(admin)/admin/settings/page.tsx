"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from '@/components/ui/toast';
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    kind: 'MONTHLY_CONTRIBUTION' as 'MONTHLY_CONTRIBUTION' | 'MEMBERSHIP_FEE',
    amount: '',
    effectiveFrom: '',
  });

  useEffect(() => {
    fetchFeeSettings();
  }, []);

  const fetchFeeSettings = async () => {
    try {
      const response = await fetch('/api/admin/fee-settings');
      if (!response.ok) throw new Error('Failed to fetch');
      const data = await response.json();
      setFeeSettings(data);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to load fee settings', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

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
      fetchFeeSettings();
    } catch (error) {
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to save', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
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
      fetchFeeSettings();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setFormData({ kind: 'MONTHLY_CONTRIBUTION', amount: '', effectiveFrom: '' });
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-8">Fee Settings</h1>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>{editingId ? 'Edit Fee Setting' : 'Create Fee Setting'}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-2xl">
            <div>
              <Label htmlFor="kind">Fee Type</Label>
              <select
                id="kind"
                value={formData.kind}
                onChange={(e) => setFormData({ ...formData, kind: e.target.value as any })}
                className="w-full mt-1 px-3 py-2 border border-input rounded-md bg-background"
                disabled={!!editingId}
              >
                <option value="MONTHLY_CONTRIBUTION">Monthly Contribution</option>
                <option value="MEMBERSHIP_FEE">Membership Fee</option>
              </select>
            </div>
            <div>
              <Label htmlFor="amount">Amount (BDT)</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                placeholder="100.00"
              />
            </div>
            <div>
              <Label htmlFor="effectiveFrom">Effective From</Label>
              <Input
                id="effectiveFrom"
                type="date"
                value={formData.effectiveFrom}
                onChange={(e) => setFormData({ ...formData, effectiveFrom: e.target.value })}
                required
              />
            </div>
            <div className="md:col-span-3 flex gap-2">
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
                      <TableCell>{fee.amount.toLocaleString('en-BD', { style: 'currency', currency: 'BDT' })}</TableCell>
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

      <ToastProvider>
        <ToastViewport />
      </ToastProvider>
    </div>
  );
}