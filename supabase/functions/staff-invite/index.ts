// Invites a new staff member (or admin) by email.
// Caller must be an admin who has completed MFA (aal2). The service-role key
// lives only here, as an Edge Function secret — never in the Next.js apps.
//
// POST { "email": "ali@example.com", "full_name": "Ali", "role": "staff" | "admin" }

import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const STAFF_APP_URL = Deno.env.get("STAFF_APP_URL") ?? "http://localhost:3001";

const CORS = {
  "Access-Control-Allow-Origin": STAFF_APP_URL,
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  // 1. Who is calling? Verify the JWT and read our role claim.
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Not signed in" });

  const caller = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: claimsData, error: claimsError } = await caller.auth.getClaims(token);
  const claims = claimsData?.claims as Record<string, unknown> | undefined;
  if (claimsError || !claims) return json(401, { error: "Invalid session" });
  if (claims.user_role !== "admin" || claims.aal !== "aal2") {
    return json(403, { error: "Only an admin with two-step verification can invite staff" });
  }

  // 2. Validate input.
  let body: { email?: unknown; full_name?: unknown; role?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Invalid JSON" });
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const fullName = typeof body.full_name === "string" ? body.full_name.trim().slice(0, 200) : "";
  const role = body.role === "admin" ? "admin" : "staff";
  if (!EMAIL_RE.test(email)) return json(400, { error: "Enter a valid email address" });
  if (!fullName) return json(400, { error: "Enter the staff member's name" });

  // 3. Invite and set the role with the service role.
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo: `${STAFF_APP_URL}/auth/confirm?next=/set-password`,
  });
  if (inviteError || !invited.user) {
    return json(400, { error: inviteError?.message ?? "Could not invite this email" });
  }

  const { error: roleError } = await admin.from("profiles").update({ role }).eq("id", invited.user.id);
  if (roleError) return json(500, { error: "Invited, but setting the role failed. Try again." });

  return json(200, { user_id: invited.user.id, email, role });
});
