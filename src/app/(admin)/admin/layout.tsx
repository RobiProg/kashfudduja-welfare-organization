import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { auth } from '@/lib/auth';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  
  if (!session?.user || session.user.role !== 'ADMIN') {
    return <div className="flex h-screen items-center justify-center">
      <div className="text-center">
        <p className="text-muted-foreground">Access denied</p>
      </div>
    </div>;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-background sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/admin/dashboard" className="text-lg font-bold text-primary">
            Kashfudduja Admin
          </Link>
          <nav className="flex items-center gap-4">
            <Link href="/admin/dashboard" className="text-sm font-medium hover:text-primary">
              Dashboard
            </Link>
            <Link href="/admin/members" className="text-sm font-medium hover:text-primary">
              Members
            </Link>
            <Link href="/admin/applications" className="text-sm font-medium hover:text-primary">
              Applications
            </Link>
            <Link href="/admin/admins" className="text-sm font-medium hover:text-primary">
              Admins
            </Link>
            <Link href="/admin/funds" className="text-sm font-medium hover:text-primary">
              Funds
            </Link>
            <Link href="/admin/finance" className="text-sm font-medium hover:text-primary">
              Finance
            </Link>
            <Link href="/admin/audit-log" className="text-sm font-medium hover:text-primary">
              Audit Log
            </Link>
            <Link href="/admin/cms" className="text-sm font-medium hover:text-primary">
              CMS
            </Link>
            <Link href="/admin/settings" className="text-sm font-medium hover:text-primary">
              Settings
            </Link>
            <form action="/api/auth/signout" method="POST">
              <Button type="submit" variant="ghost" size="sm">
                Logout
              </Button>
            </form>
          </nav>
        </div>
      </header>
      <main className="flex-1 container mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}