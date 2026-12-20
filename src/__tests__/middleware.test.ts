import { describe, it, expect } from 'vitest';
import {
  evaluateRouteAccess,
  isAdminRoute,
  isPublicRoute,
  matchesPathSegment,
} from '@/lib/route-guard';

const BASE_URL = 'http://localhost:3000';

describe('Route Guard (Proxy / Middleware)', () => {
  describe('matchesPathSegment', () => {
    it('matches root only exactly', () => {
      expect(matchesPathSegment('/', '/')).toBe(true);
      expect(matchesPathSegment('/admin', '/')).toBe(false);
      expect(matchesPathSegment('/dashboard', '/')).toBe(false);
    });

    it('matches on segment boundaries only', () => {
      expect(matchesPathSegment('/api/member', '/api/member')).toBe(true);
      expect(matchesPathSegment('/api/member/dashboard', '/api/member')).toBe(true);
      expect(matchesPathSegment('/api/members', '/api/member')).toBe(false);
      expect(matchesPathSegment('/api/admin', '/api/admin')).toBe(true);
      expect(matchesPathSegment('/api/admins', '/api/admin')).toBe(false);
    });
  });

  describe('public paths', () => {
    const publicUrls = [
      '/',
      '/donate',
      '/about',
      '/login',
      '/forgot-password',
      '/set-password/abc-123',
      '/membership/apply',
      '/membership/status',
      '/payments/return',
      '/api/auth/session',
      '/api/membership/apply',
      '/api/membership/status',
      '/api/membership/status-link',
      '/api/uploads/token',
      '/api/uploads/applicant',
      '/api/funds/public',
      '/api/payments/webhook',
      '/api/payments/initiate',
      '/api/payments/verify',
      '/api/cron/receipt-emails',
      '/api/cron/fee-reminders',
      '/api/health',
    ];

    it('allows unauthenticated access to all public routes', () => {
      for (const pathname of publicUrls) {
        expect(isPublicRoute(pathname)).toBe(true);
        const res = evaluateRouteAccess({
          pathname,
          url: `${BASE_URL}${pathname}`,
          isLoggedIn: false,
        });
        expect(res.status).toBe(200);
      }
    });

    it('does not treat protected routes as public', () => {
      const protectedUrls = [
        '/admin/dashboard',
        '/dashboard',
        '/profile',
        '/contributions',
        '/ledger',
        '/api/admin/applications',
        '/api/admins',
        '/api/members/123/status',
        '/api/membership/123/approve',
        '/api/membership/123/reject',
        '/api/member/dashboard',
        '/api/receipts/tx-1',
      ];
      for (const pathname of protectedUrls) {
        expect(isPublicRoute(pathname)).toBe(false);
      }
    });
  });

  describe('unauthenticated access', () => {
    it('redirects protected page requests to /login with callbackUrl', () => {
      const res = evaluateRouteAccess({
        pathname: '/admin/dashboard',
        search: '?tab=1',
        url: `${BASE_URL}/admin/dashboard?tab=1`,
        isLoggedIn: false,
      });
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        `${BASE_URL}/login?callbackUrl=%2Fadmin%2Fdashboard%3Ftab%3D1`
      );
    });

    it('returns 401 JSON for unauthenticated API requests', async () => {
      const res = evaluateRouteAccess({
        pathname: '/api/admin/applications',
        url: `${BASE_URL}/api/admin/applications`,
        isLoggedIn: false,
      });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'Unauthorized' });
    });

    it('returns 401 JSON for unauthenticated /api/member requests', async () => {
      const res = evaluateRouteAccess({
        pathname: '/api/member/dashboard',
        url: `${BASE_URL}/api/member/dashboard`,
        isLoggedIn: false,
      });
      expect(res.status).toBe(401);
    });
  });

  describe('role-based access', () => {
    it('identifies /api/members and /api/membership/[id]/approve|reject as admin routes', () => {
      expect(isAdminRoute('/admin/dashboard')).toBe(true);
      expect(isAdminRoute('/api/admin/fee-settings')).toBe(true);
      expect(isAdminRoute('/api/admins')).toBe(true);
      expect(isAdminRoute('/api/members/abc/status')).toBe(true);
      expect(isAdminRoute('/api/membership/abc/approve')).toBe(true);
      expect(isAdminRoute('/api/membership/abc/reject')).toBe(true);
      expect(isAdminRoute('/api/member/dashboard')).toBe(false);
    });

    it('redirects non-admin member away from admin pages', () => {
      const res = evaluateRouteAccess({
        pathname: '/admin/dashboard',
        url: `${BASE_URL}/admin/dashboard`,
        isLoggedIn: true,
        role: 'MEMBER',
      });
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(`${BASE_URL}/`);
    });

    it('returns 403 JSON for non-admin member hitting admin APIs', async () => {
      for (const pathname of [
        '/api/admin/applications',
        '/api/admins',
        '/api/members/1/status',
        '/api/membership/1/approve',
        '/api/membership/1/reject',
      ]) {
        const res = evaluateRouteAccess({
          pathname,
          url: `${BASE_URL}${pathname}`,
          isLoggedIn: true,
          role: 'MEMBER',
        });
        expect(res.status).toBe(403);
        expect(await res.json()).toEqual({ error: 'Forbidden' });
      }
    });

    it('allows member access to member routes and /api/member/*', () => {
      for (const pathname of ['/dashboard', '/profile', '/contributions', '/ledger', '/api/member/dashboard', '/api/receipts/tx-1']) {
        const res = evaluateRouteAccess({
          pathname,
          url: `${BASE_URL}${pathname}`,
          isLoggedIn: true,
          role: 'MEMBER',
        });
        expect(res.status).toBe(200);
      }
    });

    it('allows admin access to admin routes', () => {
      for (const pathname of ['/admin/dashboard', '/api/admin/applications', '/api/admins', '/api/membership/1/approve']) {
        const res = evaluateRouteAccess({
          pathname,
          url: `${BASE_URL}${pathname}`,
          isLoggedIn: true,
          role: 'ADMIN',
        });
        expect(res.status).toBe(200);
      }
    });
  });
});
