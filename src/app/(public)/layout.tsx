import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { auth } from '@/lib/auth';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-background">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold text-primary">
            Kashfudduja Welfare Organization
          </Link>
          <nav className="flex items-center gap-4">
            <Link href="/donate" className="text-sm font-medium hover:text-primary">
              Donate
            </Link>
            <Link href="/membership/apply" className="text-sm font-medium hover:text-primary">
              Become a Member
            </Link>
            <Link href="/about" className="text-sm font-medium hover:text-primary">
              About Us
            </Link>
            {session ? (
              <>
                {session.user.role === 'ADMIN' && (
                  <Link href="/admin/dashboard" className="text-sm font-medium hover:text-primary">
                    Admin
                  </Link>
                )}
                {session.user.role === 'MEMBER' && (
                  <Link href="/dashboard" className="text-sm font-medium hover:text-primary">
                    Dashboard
                  </Link>
                )}
                <Link href="/profile" className="text-sm font-medium hover:text-primary">
                  Profile
                </Link>
                <form action="/api/auth/signout" method="POST">
                  <Button type="submit" variant="ghost" size="sm">
                    Logout
                  </Button>
                </form>
              </>
            ) : (
              <Link href="/login" className="text-sm font-medium hover:text-primary">
                Login
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t bg-muted/50 py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} Kashfudduja Welfare Organization. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}