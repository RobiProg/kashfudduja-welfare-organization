"use client";

import { useEffect, useState } from 'react';
import { Briefcase, Mail, Phone, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';

interface ProfileResponse {
  id: string;
  email: string;
  name: string | null;
  role: string;
  memberProfile: {
    id: string;
    memberId: string;
    status: string;
    phone: string | null;
    address: string | null;
    nidNumber: string | null;
    occupation: string | null;
    joinDate: string;
    contributionStartMonth: string;
  } | null;
}

export default function MemberProfilePage() {
  const { toast } = useToast();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    occupation: '',
  });

  useEffect(() => {
    fetch('/api/member/profile')
      .then(async (res) => {
        const data = (await res.json()) as ProfileResponse & { error?: string };
        if (!res.ok) throw new Error(data.error || 'Failed to load profile');
        setProfile(data);
        setFormData({
          name: data.name || '',
          phone: data.memberProfile?.phone || '',
          address: data.memberProfile?.address || '',
          occupation: data.memberProfile?.occupation || '',
        });
      })
      .catch((error) => {
        toast({
          title: 'Error',
          description: error instanceof Error ? error.message : 'Failed to load profile',
          variant: 'destructive',
        });
      })
      .finally(() => setIsLoading(false));
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch('/api/member/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      toast({ title: 'Saved', description: 'Profile updated successfully.' });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Loading profile...</div>;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Profile</h1>
        <p className="text-sm text-slate-500 mt-1">View your membership details and update contact information.</p>
      </div>

      {profile?.memberProfile && (
        <Card>
          <CardHeader>
            <CardTitle>Membership Summary</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Member ID</p>
              <p className="font-mono font-medium">{profile.memberProfile.memberId}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Status</p>
              <p className="font-medium">{profile.memberProfile.status}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Member Since</p>
              <p>{new Date(profile.memberProfile.joinDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-muted-foreground">NID Number</p>
              <p className="font-mono">{profile.memberProfile.nidNumber || '-'}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle>Personal Information</CardTitle>
          <CardDescription>Keep your contact details up to date for contribution reminders and receipts.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Email Address" htmlFor="email" hint="Login email cannot be changed here.">
              <Input id="email" leadingIcon={<Mail className="h-4 w-4" />} value={profile?.email || ''} disabled />
            </FormField>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Full Name" htmlFor="name" required>
                <Input
                  id="name"
                  leadingIcon={<User className="h-4 w-4" />}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="Phone" htmlFor="phone">
                <Input
                  id="phone"
                  leadingIcon={<Phone className="h-4 w-4" />}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </FormField>
            </div>
            <FormField label="Occupation" htmlFor="occupation">
              <Input
                id="occupation"
                leadingIcon={<Briefcase className="h-4 w-4" />}
                value={formData.occupation}
                onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
              />
            </FormField>
            <FormField label="Address" htmlFor="address">
              <Textarea
                id="address"
                rows={3}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </FormField>
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={isSaving}>
                {isSaving ? 'Saving...' : 'Update Profile'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
