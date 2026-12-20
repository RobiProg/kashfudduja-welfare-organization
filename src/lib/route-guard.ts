import { NextResponse } from 'next/server';

const PUBLIC_PATHS = [
  '/',
  '/donate',
  '/about',
  '/login',
  '/forgot-password',
  '/set-password',
  '/membership/apply',
  '/membership/status',
  '/payments/return',
  '/api/auth',
  '/api/membership/apply',
  '/api/membership/status',
  '/api/membership/status-link',
  '/api/uploads/token',
  '/api/uploads/applicant',
  '/api/funds/public',
  '/api/payments/webhook',
  '/api/payments/initiate',
  '/api/payments/verify',
  '/api/cron',
  '/api/health',
];

const ADMIN_PATHS = ['/admin', '/api/admin', '/api/admins', '/api/members'];
const ADMIN_REGEX_PATHS = [/^\/api\/membership\/[^/]+\/(approve|reject)$/];

export function matchesPathSegment(pathname: string, prefix: string): boolean {
  if (prefix === '/') return pathname === '/';
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPublicRoute(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => matchesPathSegment(pathname, path));
}

export function isAdminRoute(pathname: string): boolean {
  if (ADMIN_PATHS.some((path) => matchesPathSegment(pathname, path))) {
    return true;
  }
  return ADMIN_REGEX_PATHS.some((regex) => regex.test(pathname));
}

export function isApiRoute(pathname: string): boolean {
  return matchesPathSegment(pathname, '/api');
}

export interface RouteAccessInput {
  pathname: string;
  search?: string;
  url: string;
  isLoggedIn: boolean;
  role?: string | null;
}

export function evaluateRouteAccess(input: RouteAccessInput): NextResponse {
  const { pathname, search = '', url, isLoggedIn, role } = input;

  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  const isApi = isApiRoute(pathname);
  const requiresAdmin = isAdminRoute(pathname);

  if (!isLoggedIn) {
    if (isApi) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const callbackUrl = encodeURIComponent(pathname + search);
    return NextResponse.redirect(new URL(`/login?callbackUrl=${callbackUrl}`, url));
  }

  if (requiresAdmin && role !== 'ADMIN') {
    if (isApi) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.redirect(new URL('/', url));
  }

  return NextResponse.next();
}
