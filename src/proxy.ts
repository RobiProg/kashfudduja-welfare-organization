import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { evaluateRouteAccess, isPublicRoute } from '@/lib/route-guard';

const authSecret = (process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET)?.trim();

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (isPublicRoute(pathname)) {
    return evaluateRouteAccess({
      pathname,
      search,
      url: req.url,
      isLoggedIn: false,
    });
  }

  let token: { role?: unknown } | null = null;
  if (authSecret) {
    const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const isHttps =
      process.env.VERCEL === '1' ||
      forwardedProto === 'https' ||
      req.nextUrl.protocol === 'https:';

    try {
      token = await getToken({
        req,
        secret: authSecret,
        secureCookie: isHttps,
      });
    } catch {
      token = null;
    }
  }

  return evaluateRouteAccess({
    pathname,
    search,
    url: req.url,
    isLoggedIn: Boolean(token),
    role: typeof token?.role === 'string' ? token.role : undefined,
  });
}

export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|ico)$).*)',
  ],
};
