import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

// Landing point for the sign-in email link. Handles both link styles:
//   ?code=…                      (PKCE, default email template)
//   ?token_hash=…&type=email     (custom template)
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  // `next` is a same-site path that may carry its own query (?car=…): parse it as a URL, never assign it to
  // pathname (that would escape the "?" and lose the query).
  const target = ok ? new URL(next, request.nextUrl.origin) : new URL("/login?error=link_expired", request.nextUrl.origin);
  return NextResponse.redirect(target);
}
