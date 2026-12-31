import { NextResponse, type NextRequest } from 'next/server';
import { refreshSupabaseSession } from '@neptlium/lib/supabase/proxy';

function withRefreshedCookies(target: NextResponse, refreshed: NextResponse) {
  for (const cookie of refreshed.cookies.getAll()) target.cookies.set(cookie);
  return target;
}

export default async function proxy(request: NextRequest) {
  try {
    const { response, user } = await refreshSupabaseSession(request);
    const { pathname } = request.nextUrl;
    const protectedRoute =
      pathname === '/dashboard' || pathname.startsWith('/dashboard/') || pathname.startsWith('/mfa/');

    if (!user && protectedRoute) {
      const login = request.nextUrl.clone();
      login.pathname = '/login';
      login.search = '';
      return withRefreshedCookies(NextResponse.redirect(login), response);
    }

    // Leave login reachable when the downstream assurance check cannot establish a
    // session. A verified user is not proof of AAL2 or operator authorization.
    return response;
  } catch {
    // A missing configuration or unavailable auth service must never permit a
    // request to continue to protected application routes.
    return new NextResponse('Admin sign-in is temporarily unavailable. Please try again later.', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
