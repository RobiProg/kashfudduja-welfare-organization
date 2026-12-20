"use client";

import { useCallback, useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/use-toast';

interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: 'ADMIN' | 'MEMBER';
  createdAt: string;
  memberProfile?: { memberId: string; status: string } | null;
}

export default function AdminAdminsPage() {
  const { toast } = useToast();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [members, setMembers] = useState<AdminUser[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [promoteDialog, setPromoteDialog] = useState<{
    userId: string;
    email: string;
    name: string;
    role: 'ADMIN' | 'MEMBER';
  } | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [setupLinkDialog, setSetupLinkDialog] = useState<{
    email: string;
    url: string;
    emailSent: boolean;
  } | null>(null);

  const loadAdmins = useCallback(async () => {
    try {
      const response = await fetch('/api/admins');
      if (!response.ok) throw new Error('Failed to load admins');
      const data = await response.json();
      setAdmins(data.admins ?? []);
      setMembers(data.members ?? []);
      setCurrentUserId(data.currentUserId ?? '');
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load admins',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAdmins();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAdmins]);

  const handlePromote = async () => {
    if (!promoteDialog?.userId) return;
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/admins', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: promoteDialog.userId, role: promoteDialog.role }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed');
      }
      toast({ title: 'Success', description: 'Admin status updated.' });
      setPromoteDialog(null);
      void loadAdmins();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to update',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail.trim()) return;
    setIsSubmitting(true);
    try {
      const response = await fetch('/api/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail.trim(), role: 'ADMIN' }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to invite');
      }
      toast({
        title: 'Success',
        description: data.emailSent
          ? 'Admin invited. Invitation email sent.'
          : 'Admin created. Email not sent (RESEND_API_KEY missing) — copy setup link.',
      });
      if (data.setPasswordUrl) {
        setSetupLinkDialog({
          email: inviteEmail.trim(),
          url: data.setPasswordUrl,
          emailSent: Boolean(data.emailSent),
        });
      }
      setInviteDialogOpen(false);
      setInviteEmail('');
      void loadAdmins();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to invite',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Admin Management</h1>
        <p className="text-sm text-slate-500 mt-1">Invite new administrators or promote and demote existing members.</p>
      </div>

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>Invite New Admin</CardTitle>
          <CardDescription>Send an administrator setup link to grant console access.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (inviteEmail.trim()) setInviteDialogOpen(true);
            }}
            className="flex flex-col sm:flex-row gap-3 max-w-lg"
          >
            <Input
              type="email"
              required
              leadingIcon={<Mail className="h-4 w-4" />}
              placeholder="email@example.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
            <Button type="submit" className="shrink-0" disabled={!inviteEmail.trim()}>
              Invite Admin
            </Button>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="text-center text-muted-foreground py-12">Loading admins...</div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Administrators ({admins.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {admins.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">No admins found.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Member ID</TableHead>
                      <TableHead>Member Status</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {admins.map((admin) => {
                      const isSelf = admin.id === currentUserId;
                      const isLastAdmin = admins.length <= 1;
                      return (
                        <TableRow key={admin.id}>
                          <TableCell className="font-medium">{admin.name || admin.email}</TableCell>
                          <TableCell>{admin.email}</TableCell>
                          <TableCell>{admin.memberProfile?.memberId || '-'}</TableCell>
                          <TableCell>{admin.memberProfile?.status || '-'}</TableCell>
                          <TableCell>
                            <StatusBadge status="ADMIN" />
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isSelf || isLastAdmin}
                              onClick={() =>
                                setPromoteDialog({
                                  userId: admin.id,
                                  email: admin.email,
                                  name: admin.name || admin.email,
                                  role: 'MEMBER',
                                })
                              }
                            >
                              Demote
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Members Eligible to Promote ({members.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {members.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">No non-admin members available.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Member ID</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {members.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell className="font-medium">{member.name || member.email}</TableCell>
                        <TableCell>{member.email}</TableCell>
                        <TableCell>{member.memberProfile?.memberId || '-'}</TableCell>
                        <TableCell>{member.memberProfile?.status || '-'}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setPromoteDialog({
                                userId: member.id,
                                email: member.email,
                                name: member.name || member.email,
                                role: 'ADMIN',
                              })
                            }
                          >
                            Promote
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {promoteDialog && (
        <Dialog open onOpenChange={() => setPromoteDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {promoteDialog.role === 'ADMIN' ? 'Promote to Admin' : 'Demote to Member'}
              </DialogTitle>
              <DialogDescription>
                {promoteDialog.role === 'ADMIN'
                  ? `Promote ${promoteDialog.name} (${promoteDialog.email}) to admin?`
                  : `Demote ${promoteDialog.name} (${promoteDialog.email}) to member?`}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPromoteDialog(null)}>
                Cancel
              </Button>
              <Button type="button" disabled={isSubmitting} onClick={handlePromote}>
                {isSubmitting ? 'Saving...' : promoteDialog.role === 'ADMIN' ? 'Promote' : 'Demote'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {inviteDialogOpen && (
        <Dialog open onOpenChange={setInviteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite Admin</DialogTitle>
              <DialogDescription>
                Invite <strong>{inviteEmail}</strong> as admin?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="button" disabled={isSubmitting} onClick={handleInvite}>
                {isSubmitting ? 'Inviting...' : 'Invite'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {setupLinkDialog && (
        <Dialog open onOpenChange={() => setSetupLinkDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Admin Setup Link</DialogTitle>
              <DialogDescription>
                {setupLinkDialog.emailSent
                  ? `An email was sent to ${setupLinkDialog.email}.`
                  : `Email could not be sent to ${setupLinkDialog.email} (configure RESEND_API_KEY in .env). Copy and share this setup link:`}
              </DialogDescription>
            </DialogHeader>
            <div className="p-3 bg-muted rounded text-xs font-mono break-all select-all">
              {setupLinkDialog.url}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard?.writeText(setupLinkDialog.url);
                  toast({ title: 'Copied', description: 'Setup link copied to clipboard.' });
                }}
              >
                Copy Link
              </Button>
              <Button type="button" onClick={() => setSetupLinkDialog(null)}>
                Done
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
