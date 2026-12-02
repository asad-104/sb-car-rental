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

  // A relative Location: the browser resolves it against the address it opened the link on, so a phone on the
  // Wi-Fi address (http://192.168.x.x) stays there instead of being sent to the dev server's own "localhost".
  // `next` is already a same-site path (safeNext), so this cannot leave the site, and no Host header is trusted.
  return new NextResponse(null, { status: 307, headers: { Location: ok ? next : "/login?error=link_expired" } });
}
