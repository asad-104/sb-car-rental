import type { NextRequest } from "next/server";
import { isStaffRole } from "@sb/core";
import { roleFromClaims } from "@sb/db";
import { redirectWithCookies, updateSession } from "@/lib/supabase/proxy-session";

// Open without a session. Everything else needs a signed-in staff member or admin.
// The app's install files (manifest, icons, service worker, offline page) hold no data and must load signed out:
// a service worker script is never allowed to come through a redirect.
const PUBLIC_PATHS = ["/login", "/auth/confirm", "/manifest.webmanifest", "/icon", "/apple-icon", "/sw.js", "/offline.html"];
// Needs a session but not a staff role yet (invited users set their password here).
const SESSION_ONLY_PATHS = ["/set-password"];

// This is an optimistic check for fast redirects. Pages re-check with requireStaff(),
// and the database enforces every rule with RLS.
export async function proxy(request: NextRequest) {
  const { response, claims } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return response;

  if (!claims) return redirectWithCookies(request, response, "/login");
  if (SESSION_ONLY_PATHS.includes(pathname)) return response;

  if (!isStaffRole(roleFromClaims(claims))) {
    return redirectWithCookies(request, response, "/login", "?error=not_staff");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)"],
};
