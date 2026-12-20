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

interface MemberRow {
  id: string;
  userId: string;
  memberId: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'RESIGNED';
  phone: string | null;
  occupation: string | null;
  joinDate: string;
  membershipFeePaid: boolean;
  user: {
    id: string;
    name: string | null;
    email: string;
    role: string;
  };
}

export default function AdminMembersPage() {
  const { toast } = useToast();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [statusDialog, setStatusDialog] = useState<MemberRow | null>(null);
  const [newStatus, setNewStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'RESIGNED'>('SUSPENDED');
  const [reason, setReason] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [isSaving, setIsSaving] = useState(false);
  const [passwordLinkDialog, setPasswordLinkDialog] = useState<{
    email: string;
    url: string;
    emailSent: boolean;
  } | null>(null);

  const loadMembers = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const res = await fetch(`/api/admin/members?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load members');
      setMembers(data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load members',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMembers();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadMembers]);

  const openStatusModal = (member: MemberRow, targetStatus: 'ACTIVE' | 'SUSPENDED' | 'RESIGNED') => {
    setStatusDialog(member);
    setNewStatus(targetStatus);
    setReason('');
    setEffectiveFrom(new Date().toISOString().slice(0, 10));
  };

  const handleGeneratePasswordLink = async (member: MemberRow) => {
    setIsSaving(true);
    try {
      const res = await fetch(`/api/admin/members/${member.id}/password-link`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate link');
      setPasswordLinkDialog({
        email: data.email,
        url: data.setPasswordUrl,
        emailSent: Boolean(data.emailSent),
      });
      toast({
        title: 'Link Generated',
        description: data.emailSent
          ? `Password link emailed to ${data.email}.`
          : 'Email skipped (RESEND_API_KEY missing) — copy the link below.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to generate link',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusDialog) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/members/${statusDialog.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: newStatus,
          reason: reason.trim(),
          effectiveFrom,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed');
      toast({ title: 'Updated', description: `Member status updated to ${newStatus}.` });
      setStatusDialog(null);
      void loadMembers();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Status update failed',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Members</h1>
          <p className="text-sm text-slate-500 mt-1">Manage member profiles, status history, and password links.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Search name, email, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-60"
          />
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="SUSPENDED">Suspended</SelectItem>
              <SelectItem value="RESIGNED">Resigned</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center text-muted-foreground py-8">Loading members...</p>
          ) : members.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No members found.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Membership Fee</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs">{m.memberId}</TableCell>
                    <TableCell className="font-medium">{m.user.name || '-'}</TableCell>
                    <TableCell>{m.user.email}</TableCell>
                    <TableCell>{m.phone || '-'}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={m.membershipFeePaid ? 'PAID' : 'DUE'}
                        label={m.membershipFeePaid ? 'Paid' : 'Due'}
                      />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={m.status} />
                    </TableCell>
                    <TableCell>{new Date(m.joinDate).toLocaleDateString()}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isSaving}
                          onClick={() => handleGeneratePasswordLink(m)}
                        >
                          Password Link
                        </Button>
                        {m.status === 'ACTIVE' ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openStatusModal(m, 'SUSPENDED')}
                            >
                              Suspend
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => openStatusModal(m, 'RESIGNED')}
                            >
                              Resign
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openStatusModal(m, 'ACTIVE')}
                          >
                            Reinstate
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

      {statusDialog && (
        <Dialog open onOpenChange={() => setStatusDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Update Member Status</DialogTitle>
              <DialogDescription>
                Change status of <strong>{statusDialog.user.name || statusDialog.user.email}</strong> (
                {statusDialog.memberId}) to <strong>{newStatus}</strong>.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleStatusSubmit} className="space-y-4">
              <FormField label="Effective From" htmlFor="effectiveFrom" required>
                <Input
                  id="effectiveFrom"
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  required
                />
              </FormField>
              <FormField label="Reason" htmlFor="reason" required hint="Minimum 5 characters for audit trail.">
                <Textarea
                  id="reason"
                  rows={3}
                  minLength={5}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Provide reason for status change..."
                />
              </FormField>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStatusDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving || reason.trim().length < 5}>
                  {isSaving ? 'Saving...' : 'Confirm Status Change'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {passwordLinkDialog && (
        <Dialog open onOpenChange={() => setPasswordLinkDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Member Password Link</DialogTitle>
              <DialogDescription>
                {passwordLinkDialog.emailSent
                  ? `Password link emailed to ${passwordLinkDialog.email}. You can also copy it below:`
                  : `Email could not be sent to ${passwordLinkDialog.email} (RESEND_API_KEY is not configured in .env). Copy and share this link:`}
              </DialogDescription>
            </DialogHeader>
            <div className="p-3 bg-muted rounded text-xs font-mono break-all select-all">
              {passwordLinkDialog.url}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard?.writeText(passwordLinkDialog.url);
                  toast({ title: 'Copied', description: 'Password link copied to clipboard.' });
                }}
              >
                Copy Link
              </Button>
              <Button type="button" onClick={() => setPasswordLinkDialog(null)}>
                Done
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
