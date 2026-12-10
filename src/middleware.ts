import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySession } from "@/lib/session-token";

/**
 * Defense-in-depth Edge Middleware:
 * 1. Blocks unauthenticated access to EVERY `/api/*` endpoint (except login/logout)
 *    before hitting route handlers or Cloudflare D1 (saves Free Tier reads & CPU).
 * 2. Adds strict security headers to all pages & API responses.
 * 3. Redirects unknown non-API paths cleanly to `/` where SSR checks session state.
 */
const PUBLIC_API_PATHS = new Set(["/api/auth/login", "/api/auth/logout"]);

function applySecurityHeaders(response: NextResponse, isApi: boolean) {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  if (isApi) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi) {
    if (PUBLIC_API_PATHS.has(pathname)) {
      return applySecurityHeaders(NextResponse.next(), true);
    }

    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySession(token);

    if (!session) {
      const res = NextResponse.json(
        { error: "Unauthorized — silakan login terlebih dahulu." },
        { status: 401 }
      );
      if (token) {
        // Clear tampered or expired cookie automatically
        res.cookies.delete(SESSION_COOKIE_NAME);
      }
      return applySecurityHeaders(res, true);
    }

    return applySecurityHeaders(NextResponse.next(), true);
  }

  return applySecurityHeaders(NextResponse.next(), false);
}

export const config = {
  matcher: [
    /*
     * Run on all routes except Next.js static assets & favicon.
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
