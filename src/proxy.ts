import { auth } from '@/lib/auth';
import { evaluateRouteAccess } from '@/lib/route-guard';

export const proxy = auth((req) => {
  return evaluateRouteAccess({
    pathname: req.nextUrl.pathname,
    search: req.nextUrl.search,
    url: req.url,
    isLoggedIn: !!req.auth,
    role: req.auth?.user?.role,
  });
});

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|ico)$).*)',
  ],
};
