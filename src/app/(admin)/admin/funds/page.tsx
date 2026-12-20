"use client";

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/use-toast';
import { formatCurrency, slugify } from '@/lib/utils';

interface FundRow {
  id: string;
  slug: string;
  name: string;
  type: 'GENERAL' | 'ZAKAT' | 'TEMPORARY';
  status: 'ACTIVE' | 'CLOSED';
  isSystem: boolean;
  description: string | null;
  targetAmount: number | null;
  startDate: string;
  endDate: string | null;
  balance: number;
}

export default function AdminFundsPage() {
  const { toast } = useToast();
  const [funds, setFunds] = useState<FundRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingFund, setEditingFund] = useState<FundRow | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [createForm, setCreateForm] = useState({
    name: '',
    slug: '',
    description: '',
    targetAmount: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
  });

  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    targetAmount: '',
    endDate: '',
  });

  const loadFunds = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/funds');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load funds');
      setFunds(data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load funds',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadFunds();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadFunds]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/funds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: createForm.name.trim(),
          slug: createForm.slug.trim() || slugify(createForm.name),
          type: 'TEMPORARY',
          description: createForm.description.trim() || undefined,
          targetAmount: createForm.targetAmount ? parseFloat(createForm.targetAmount) : undefined,
          startDate: createForm.startDate,
          endDate: createForm.endDate || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create fund');
      toast({ title: 'Created', description: 'Temporary campaign fund created.' });
      setCreateOpen(false);
      setCreateForm({
        name: '',
        slug: '',
        description: '',
        targetAmount: '',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: '',
      });
      void loadFunds();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to create fund',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const openEdit = (fund: FundRow) => {
    setEditingFund(fund);
    setEditForm({
      name: fund.name,
      description: fund.description || '',
      targetAmount: fund.targetAmount ? String(fund.targetAmount) : '',
      endDate: fund.endDate ? fund.endDate.slice(0, 10) : '',
    });
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFund) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/admin/funds/${editingFund.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name.trim(),
          description: editForm.description.trim() || undefined,
          targetAmount: editForm.targetAmount ? parseFloat(editForm.targetAmount) : undefined,
          endDate: editForm.endDate || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      toast({ title: 'Saved', description: 'Fund updated.' });
      setEditingFund(null);
      void loadFunds();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Update failed',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAction = async (fund: FundRow, action: 'CLOSE' | 'REOPEN') => {
    const msg =
      action === 'CLOSE'
        ? `Close "${fund.name}"? Any remaining balance (${formatCurrency(fund.balance)}) will be transferred to the General Fund.`
        : `Reopen "${fund.name}"?`;
    if (!confirm(msg)) return;

    try {
      const res = await fetch(`/api/admin/funds/${fund.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      toast({
        title: 'Success',
        description: action === 'CLOSE' ? 'Fund closed and remainder transferred.' : 'Fund reopened.',
      });
      void loadFunds();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Action failed',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Funds Management</h1>
          <p className="text-sm text-slate-500 mt-1">Manage General, Zakat, and Temporary Campaign funds.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>Create Temporary Fund</Button>
      </div>

      {isLoading ? (
        <p className="text-center text-muted-foreground py-12">Loading funds...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {funds.map((fund) => (
            <Card key={fund.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">{fund.name}</CardTitle>
                    <p className="text-xs text-slate-500 mt-1">
                      {fund.type} ({fund.slug})
                    </p>
                  </div>
                  <StatusBadge status={fund.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {fund.description && <p className="text-sm text-slate-600">{fund.description}</p>}
                <div className="rounded-lg bg-slate-50 border border-slate-100 p-3.5">
                  <p className="text-xs text-slate-500">Current ledger balance</p>
                  <p className="text-2xl font-bold text-slate-900 tabular-nums mt-0.5">{formatCurrency(fund.balance)}</p>
                  {fund.targetAmount && (
                    <p className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
                      Target: {formatCurrency(fund.targetAmount)}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={() => openEdit(fund)}>
                    Edit
                  </Button>
                  {!fund.isSystem && fund.status === 'ACTIVE' && (
                    <Button size="sm" variant="destructive" onClick={() => handleAction(fund, 'CLOSE')}>
                      Close &amp; Transfer
                    </Button>
                  )}
                  {!fund.isSystem && fund.status === 'CLOSED' && (
                    <Button size="sm" variant="secondary" onClick={() => handleAction(fund, 'REOPEN')}>
                      Reopen
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {createOpen && (
        <Dialog open onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Temporary Fund</DialogTitle>
              <DialogDescription>Launch a targeted charitable campaign fund.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Fund Name" htmlFor="f-name" required>
                  <Input
                    id="f-name"
                    required
                    value={createForm.name}
                    onChange={(e) =>
                      setCreateForm({
                        ...createForm,
                        name: e.target.value,
                        slug: slugify(e.target.value),
                      })
                    }
                    placeholder="e.g. Winter Relief 2026"
                  />
                </FormField>
                <FormField label="URL Slug" htmlFor="f-slug" required>
                  <Input
                    id="f-slug"
                    required
                    pattern="^[a-z0-9-]+$"
                    className="font-mono text-xs"
                    value={createForm.slug}
                    onChange={(e) => setCreateForm({ ...createForm, slug: e.target.value })}
                  />
                </FormField>
              </div>
              <FormField label="Description" htmlFor="f-desc">
                <Textarea
                  id="f-desc"
                  rows={2}
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder="Purpose and beneficiary scope..."
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Start Date" htmlFor="f-start" required>
                  <Input
                    id="f-start"
                    type="date"
                    required
                    value={createForm.startDate}
                    onChange={(e) => setCreateForm({ ...createForm, startDate: e.target.value })}
                  />
                </FormField>
                <FormField label="End Date" htmlFor="f-end">
                  <Input
                    id="f-end"
                    type="date"
                    value={createForm.endDate}
                    onChange={(e) => setCreateForm({ ...createForm, endDate: e.target.value })}
                  />
                </FormField>
              </div>
              <FormField label="Target Amount" htmlFor="f-target" hint="Optional campaign fundraising goal.">
                <Input
                  id="f-target"
                  type="number"
                  min="1"
                  step="0.01"
                  prefixText="BDT"
                  className="tabular-nums"
                  value={createForm.targetAmount}
                  onChange={(e) => setCreateForm({ ...createForm, targetAmount: e.target.value })}
                  placeholder="50000"
                />
              </FormField>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? 'Creating...' : 'Create Fund'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {editingFund && (
        <Dialog open onOpenChange={() => setEditingFund(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Fund — {editingFund.name}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleEdit} className="space-y-4">
              <FormField label="Fund Name" htmlFor="ef-name" required>
                <Input
                  id="ef-name"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </FormField>
              <FormField label="Description" htmlFor="ef-desc">
                <Textarea
                  id="ef-desc"
                  rows={2}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                />
              </FormField>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Target Amount" htmlFor="ef-target">
                  <Input
                    id="ef-target"
                    type="number"
                    min="1"
                    step="0.01"
                    prefixText="BDT"
                    className="tabular-nums"
                    value={editForm.targetAmount}
                    onChange={(e) => setEditForm({ ...editForm, targetAmount: e.target.value })}
                  />
                </FormField>
                <FormField label="End Date" htmlFor="ef-end">
                  <Input
                    id="ef-end"
                    type="date"
                    value={editForm.endDate}
                    onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                  />
                </FormField>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingFund(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
