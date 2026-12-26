export const dynamic = 'force-dynamic';

import { SetPasswordForm } from '@/components/member/set-password-form';

export default async function SetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SetPasswordForm token={token} />;
}