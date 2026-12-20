"use client";

import { useState } from 'react';
import Link from 'next/link';
import { Briefcase, CreditCard, Mail, Phone, ShieldCheck, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FileUploadDropzone, FormField } from '@/components/ui/form-field';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { TurnstileWidget } from '@/components/ui/turnstile-widget';
import { BackButton } from '@/components/ui/back-button';
import { membershipApplicationSchema } from '@/lib/validations';

export default function MembershipApplyPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [uploadingField, setUploadingField] = useState<'nidPhotoPublicId' | 'photoPublicId' | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [uploadToken, setUploadToken] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    nidNumber: '',
    occupation: '',
    reason: '',
  });
  const [uploadedFiles, setUploadedFiles] = useState<{
    nidPhotoPublicId?: string;
    photoPublicId?: string;
  }>({});

  const ensureUploadToken = async (): Promise<string> => {
    if (uploadToken) return uploadToken;

    const tokenResponse = await fetch('/api/uploads/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'applicant',
        turnstileToken: turnstileToken || undefined,
      }),
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok) {
      throw new Error(tokenData.error || 'Could not get upload token');
    }

    setUploadToken(tokenData.token);
    setTurnstileReset((prev) => prev + 1);
    return tokenData.token;
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'nidPhotoPublicId' | 'photoPublicId'
  ) => {
    const file = e.target.files?.[0];
    if (!file) {
      setUploadedFiles((prev) => ({ ...prev, [field]: undefined }));
      return;
    }

    setUploadingField(field);

    try {
      const token = await ensureUploadToken();

      const uploadBody = new FormData();
      uploadBody.append('file', file);
      uploadBody.append('token', token);

      const response = await fetch('/api/uploads/applicant', {
        method: 'POST',
        body: uploadBody,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Upload failed');
      }

      setUploadedFiles((prev) => ({
        ...prev,
        [field]: result.publicId,
      }));

      toast({
        title: 'Uploaded',
        description: 'File uploaded successfully.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Upload failed',
        variant: 'destructive',
      });
      setUploadedFiles((prev) => ({ ...prev, [field]: undefined }));
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const validated = membershipApplicationSchema.parse({
        ...formData,
        nidPhotoPublicId: uploadedFiles.nidPhotoPublicId || undefined,
        photoPublicId: uploadedFiles.photoPublicId || undefined,
        turnstileToken: turnstileToken || undefined,
      });

      const response = await fetch('/api/membership/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validated),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Application submission failed');
      }

      setApplicationId(data.applicationId);
      setSubmitted(true);
      toast({
        title: 'Submitted',
        description: 'Your membership application has been received.',
      });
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
        <div className="mb-4 flex items-center justify-between">
          <BackButton fallbackHref="/" label="Back to home" />
          <div className="flex gap-4">
            <Link href="/" className="text-sm font-medium hover:text-primary">
              Home
            </Link>
            <Link href="/login" className="text-sm font-medium hover:text-primary">
              Sign in
            </Link>
          </div>
        </div>
        <div className="mb-8">
          <h1 className="text-3xl font-semibold mb-2">Apply for membership</h1>
          <p className="text-muted-foreground">Join Kashfudduja Welfare Organization to participate in monthly community contributions.</p>
        </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg">1. Personal Information</CardTitle>
            <CardDescription>Provide accurate identity and contact details for committee verification.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Full Name" htmlFor="fullName" required>
                <Input
                  id="fullName"
                  leadingIcon={<User className="h-4 w-4" />}
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  required
                  placeholder="Your full name"
                />
              </FormField>

              <FormField label="Phone Number" htmlFor="phone" required>
                <Input
                  id="phone"
                  type="tel"
                  leadingIcon={<Phone className="h-4 w-4" />}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  required
                  placeholder="+880 1XXX-XXXXXX"
                />
              </FormField>

              <FormField label="Email Address" htmlFor="email" required>
                <Input
                  id="email"
                  type="email"
                  leadingIcon={<Mail className="h-4 w-4" />}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  placeholder="email@example.com"
                />
              </FormField>

              <FormField label="NID Number" htmlFor="nidNumber" required>
                <Input
                  id="nidNumber"
                  type="text"
                  leadingIcon={<CreditCard className="h-4 w-4" />}
                  className="tabular-nums"
                  value={formData.nidNumber}
                  onChange={(e) => setFormData({ ...formData, nidNumber: e.target.value })}
                  required
                  placeholder="National ID number"
                />
              </FormField>
            </div>

            <FormField label="Occupation" htmlFor="occupation" required>
              <Input
                id="occupation"
                type="text"
                leadingIcon={<Briefcase className="h-4 w-4" />}
                value={formData.occupation}
                onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                required
                placeholder="Your profession or role"
              />
            </FormField>

            <FormField label="Present Address" htmlFor="address" required>
              <Textarea
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                required
                placeholder="House, street, area, district"
                rows={3}
              />
            </FormField>

            <FormField label="Why do you want to join?" htmlFor="reason" hint="Optional brief note for the review committee.">
              <Textarea
                id="reason"
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="Tell us about your motivation..."
                rows={3}
              />
            </FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg">2. Verification &amp; Documents</CardTitle>
            <CardDescription>
              Upload clear photos of your NID and a recent passport-size photo. Application can still be submitted if upload is unavailable.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 pt-6">
            <TurnstileWidget onVerify={setTurnstileToken} resetSignal={turnstileReset} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FileUploadDropzone
                id="nidPhoto"
                label="NID Photo"
                disabled={uploadingField !== null}
                uploading={uploadingField === 'nidPhotoPublicId'}
                uploaded={Boolean(uploadedFiles.nidPhotoPublicId)}
                uploadedLabel="NID photo uploaded"
                onChange={(e) => handleFileUpload(e, 'nidPhotoPublicId')}
              />
              <FileUploadDropzone
                id="personalPhoto"
                label="Personal Photo"
                disabled={uploadingField !== null}
                uploading={uploadingField === 'photoPublicId'}
                uploaded={Boolean(uploadedFiles.photoPublicId)}
                uploadedLabel="Personal photo uploaded"
                onChange={(e) => handleFileUpload(e, 'photoPublicId')}
              />
            </div>
          </CardContent>
        </Card>

        <div className="space-y-2.5">
          <Button type="submit" className="w-full h-11 text-base font-semibold" size="lg" disabled={isLoading || uploadingField !== null}>
            {isLoading ? 'Submitting application...' : 'Submit Application'}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Committee review &amp; email notification typically within 24–48 hours</span>
          </p>
        </div>
      </form>

      {submitted && (
        <Card className="mt-8 p-8 border-green-200 bg-green-50">
          <CardHeader className="bg-transparent border-none pb-2">
            <CardTitle className="text-green-800 flex items-center gap-2">
              <span>✓</span> Application Submitted Successfully
            </CardTitle>
            <CardDescription className="text-green-700">
              Your membership application has been submitted successfully.
              <br />
              Application ID: <span className="font-mono">{applicationId}</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">
              A confirmation email with your status check link has been sent to your email address.
            </p>
            <p className="text-sm text-muted-foreground">
              You can check your application status anytime using the link in your email or by visiting the
              status page.
            </p>
          </CardContent>
          <CardFooter className="bg-transparent border-none pt-2">
            <div className="flex gap-3">
              <Button asChild>
                <Link href="/membership/status">Check Status</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/login">Sign In</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/">Home</Link>
              </Button>
            </div>
          </CardFooter>
        </Card>
      )}
      </div>
    </div>
  );
}
