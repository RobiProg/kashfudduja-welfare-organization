"use client";

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { useToast } from '@/components/ui/use-toast';

interface Application {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  fullName: string;
  email: string;
  phone: string;
  address: string;
  nidNumber: string;
  occupation: string;
  reason: string | null;
  nidPhotoPublicId: string | null;
  photoPublicId: string | null;
  rejectionReason: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
  memberUserId: string | null;
  createdAt: string;
}

export default function AdminApplicationsPage() {
  const { toast } = useToast();
  const [applications, setApplications] = useState<Application[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [rejectDialog, setRejectDialog] = useState<{ id: string; email: string; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [docsDialog, setDocsDialog] = useState<{
    name: string;
    nidUrl?: string;
    photoUrl?: string;
    loading: boolean;
  } | null>(null);
  const [setupLinkDialog, setSetupLinkDialog] = useState<{
    email: string;
    url: string;
    emailSent: boolean;
  } | null>(null);

  const loadApplications = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter && statusFilter !== 'ALL') params.set('status', statusFilter);
      const response = await fetch(`/api/admin/applications?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to load applications');
      const data = await response.json();
      setApplications(data);
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load applications',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadApplications();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadApplications]);

  const handleApprove = async (app: Application) => {
    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/membership/${app.id}/approve`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to approve');
      }
      toast({
        title: 'Success',
        description: data.emailSent
          ? 'Application approved. Welcome email sent.'
          : 'Application approved. Email not sent (RESEND_API_KEY missing/failed) — share the setup link manually.',
      });
      if (data.setPasswordUrl) {
        setSetupLinkDialog({
          email: app.email,
          url: data.setPasswordUrl,
          emailSent: Boolean(data.emailSent),
        });
      }
      void loadApplications();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to approve',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openRejectDialog = (id: string, email: string, name: string) => {
    setRejectDialog({ id, email, name });
    setRejectReason('');
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectDialog?.id || !rejectReason.trim()) return;
    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/membership/${rejectDialog.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to reject');
      }
      toast({ title: 'Success', description: 'Application rejected.' });
      setRejectDialog(null);
      setRejectReason('');
      void loadApplications();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to reject',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewDocs = async (app: Application) => {
    setDocsDialog({ name: app.fullName, loading: true });
    try {
      const fetchSigned = async (publicId: string | null) => {
        if (!publicId) return undefined;
        const res = await fetch(`/api/admin/media?publicId=${encodeURIComponent(publicId)}`);
        if (!res.ok) return undefined;
        const data = (await res.json()) as { url?: string };
        return data.url;
      };

      const [nidUrl, photoUrl] = await Promise.all([
        fetchSigned(app.nidPhotoPublicId),
        fetchSigned(app.photoPublicId),
      ]);

      setDocsDialog({ name: app.fullName, nidUrl, photoUrl, loading: false });
    } catch {
      setDocsDialog({ name: app.fullName, loading: false });
      toast({ title: 'Error', description: 'Could not load signed document URLs', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row gap-4 lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Membership Applications</h1>
          <p className="text-sm text-slate-500 mt-1">Review applicant details, verify documents, and approve or reject applications.</p>
        </div>
        <div className="flex gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="text-center text-muted-foreground py-12">Loading applications...</div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Applications ({applications.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {applications.length === 0 ? (
              <div className="text-center text-muted-foreground py-12">No applications found.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>NID</TableHead>
                    <TableHead>Occupation</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {applications.map((app) => (
                      <TableRow key={app.id}>
                        <TableCell className="font-medium text-slate-900">{app.fullName}</TableCell>
                        <TableCell>{app.email}</TableCell>
                        <TableCell>{app.phone}</TableCell>
                        <TableCell className="font-mono text-xs text-slate-600">{app.nidNumber}</TableCell>
                        <TableCell>{app.occupation}</TableCell>
                        <TableCell>
                          <StatusBadge status={app.status} />
                        </TableCell>
                        <TableCell className="text-slate-500">{new Date(app.createdAt).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            {(app.nidPhotoPublicId || app.photoPublicId) && (
                              <Button size="sm" variant="secondary" onClick={() => handleViewDocs(app)}>
                                Docs
                              </Button>
                            )}
                            {app.status === 'PENDING' && (
                              <>
                                <Button size="sm" disabled={isSubmitting} onClick={() => handleApprove(app)}>
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={isSubmitting}
                                  onClick={() => openRejectDialog(app.id, app.email, app.fullName)}
                                >
                                  Reject
                                </Button>
                              </>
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

      {rejectDialog && (
        <Dialog open onOpenChange={() => setRejectDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reject Application</DialogTitle>
              <DialogDescription>
                Rejecting {rejectDialog.name} <strong>({rejectDialog.email})</strong>. Please provide a reason.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleReject} className="space-y-4">
              <FormField
                label="Rejection Reason"
                htmlFor="rejectReason"
                required
                hint="This message will be shared with the applicant."
              >
                <Textarea
                  id="rejectReason"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  required
                  placeholder="Explain why this application was not approved..."
                  rows={4}
                />
              </FormField>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setRejectDialog(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="destructive" disabled={isSubmitting || !rejectReason.trim()}>
                  {isSubmitting ? 'Rejecting...' : 'Reject Application'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {docsDialog && (
        <Dialog open onOpenChange={() => setDocsDialog(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Applicant Documents — {docsDialog.name}</DialogTitle>
              <DialogDescription>Signed temporary document links (expire in 5 minutes).</DialogDescription>
            </DialogHeader>
            {docsDialog.loading ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Loading documents...</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium mb-2">NID Photo</p>
                  {docsDialog.nidUrl ? (
                    <a href={docsDialog.nidUrl} target="_blank" rel="noreferrer" className="block border rounded p-2 hover:bg-muted/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={docsDialog.nidUrl} alt="Applicant NID" className="w-full h-48 object-contain" />
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground">Not uploaded</p>
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">Personal Photo</p>
                  {docsDialog.photoUrl ? (
                    <a href={docsDialog.photoUrl} target="_blank" rel="noreferrer" className="block border rounded p-2 hover:bg-muted/30">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={docsDialog.photoUrl} alt="Applicant Photo" className="w-full h-48 object-contain" />
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground">Not uploaded</p>
                  )}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button type="button" onClick={() => setDocsDialog(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {setupLinkDialog && (
        <Dialog open onOpenChange={() => setSetupLinkDialog(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Password Setup Link</DialogTitle>
              <DialogDescription>
                {setupLinkDialog.emailSent
                  ? `An email was sent to ${setupLinkDialog.email}. You can also copy the setup link below:`
                  : `Email could not be sent to ${setupLinkDialog.email} (configure RESEND_API_KEY in .env). Copy and share this password setup link:`}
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
                  toast({ title: 'Copied', description: 'Password setup link copied to clipboard.' });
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
