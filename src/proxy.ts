import { NextRequest, NextResponse } from 'next/server';

// Serves static proposal microsites from public/propuestas/<slug>/ under two
// URL shapes:
//   - www.deltakilo.com.mx/propuestas/<slug>/   (works today, no DNS change)
//   - propuestas.deltakilo.com.mx/<slug>/       (once the subdomain + Vercel
//     domain are added — see Sistema-Diagnostico-Propuesta.md)
// The bare subdomain root (propuestas.deltakilo.com.mx/) serves its own
// branded landing page (public/propuestas/index.html) — it does NOT redirect
// to the main site, since visitors land there only via a mistyped/missing
// proposal link and shouldn't be bounced away without explanation.
// Canonical URLs always end in "/" so the page's relative asset paths
// (assets/...) resolve correctly. next.config.ts sets
// skipTrailingSlashRedirect so Next's own default doesn't fight this.
// A plain URL, not request.nextUrl.clone(): NextURL drops the trailing slash
// when it serializes (trailingSlash is false), so the redirect would point back
// at the same slash-less path and loop.
const STATIC_PREFIXES = ['/propuestas', '/constructor'];

function redirectWithSlash(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  return NextResponse.redirect(new URL(`${pathname}/${search}`, request.url));
}

export function proxy(request: NextRequest) {
  const host = request.headers.get('host') || '';
  const { pathname } = request.nextUrl;
  const isPropuestasHost = host.startsWith('propuestas.');
  const hasExtension = /\.[a-zA-Z0-9]+$/.test(pathname);

  // API routes are shared by every host: the proposal microsites on the
  // propuestas subdomain post their forms to /api/lead same-origin, so these
  // paths must never be rewritten into public/propuestas/.
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  if (hasExtension) {
    if (isPropuestasHost) {
      const url = request.nextUrl.clone();
      url.pathname = `/propuestas${pathname}`;
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  if (isPropuestasHost) {
    if (!pathname.endsWith('/')) {
      return redirectWithSlash(request);
    }
    const url = request.nextUrl.clone();
    url.pathname = `/propuestas${pathname}index.html`;
    return NextResponse.rewrite(url);
  }

  // Static microsites under public/<prefix>/<slug>/: proposals and the
  // landings built for clients (/constructor/<slug>/). Same rules for both.
  const isStaticSite = STATIC_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  if (isStaticSite) {
    if (!pathname.endsWith('/')) {
      return redirectWithSlash(request);
    }
    const url = request.nextUrl.clone();
    url.pathname = `${pathname}index.html`;
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next).*)'],
};
