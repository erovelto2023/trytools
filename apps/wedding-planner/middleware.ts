import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  
  // Log all cookies for deep diagnostics
  const allCookies = request.cookies.getAll();
  console.log(`[Middleware Debug] Path: ${path}, Cookies:`, JSON.stringify(allCookies));
  
  const sessionToken = request.cookies.get('next-auth.session-token')?.value || 
                       request.cookies.get('__Secure-next-auth.session-token')?.value;

  if (!sessionToken) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', path);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/proposals/:path*',
    '/budget/:path*',
    '/leads/:path*',
    '/timelines/:path*',
    '/floorplans/:path*',
    '/ai-assistant/:path*'
  ]
};
