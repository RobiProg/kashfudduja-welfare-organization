import { auth } from '@/lib/auth';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const publicPaths = [
  '/',
  '/donate',
  '/membership/apply',
  '/membership/status',
  '/about',
  '/login',
  '/forgot-password',
  '/set-password',
  '/payments/return',
  '/api/auth',
  '/api/payments/webhook',
  '/api/payments/verify',
];

const adminPaths = ['/admin', '/api/admin'];
const memberPaths = ['/dashboard', '/profile', '/contributions', '/ledger'];

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const isAdmin = req.auth?.user?.role === 'ADMIN';
  const hasMemberProfile = !!req.auth?.user; // Will check profile in layout
  
  const isPublicPath = publicPaths.some(path => nextUrl.pathname.startsWith(path));
  const isAdminPath = adminPaths.some(path => nextUrl.pathname.startsWith(path));
  const isMemberPath = memberPaths.some(path => nextUrl.pathname.startsWith(path));
  
  // Allow public paths
  if (isPublicPath) {
    return NextResponse.next();
  }
  
  // Require authentication for all other paths
  if (!isLoggedIn) {
    const callbackUrl = encodeURIComponent(nextUrl.pathname + nextUrl.search);
    return NextResponse.redirect(new URL(`/login?callbackUrl=${callbackUrl}`, nextUrl));
  }
  
  // Admin routes
  if (isAdminPath) {
    if (!isAdmin) {
      return NextResponse.redirect(new URL('/', nextUrl));
    }
    return NextResponse.next();
  }
  
  // Member routes - will be checked in layout for MemberProfile
  if (isMemberPath) {
    return NextResponse.next();
  }
  
  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.jpg$|.*\\.svg$|.*\\.ico$).*)',
  ],
};