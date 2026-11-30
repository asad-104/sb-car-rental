import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { isStaffRole } from "@sb/core";
import { roleFromClaims } from "@sb/db";
import { createClient } from "@/lib/supabase/server";

export type StaffUser = {
  id: string;
  role: "staff" | "admin";
  name: string;
  mfa: boolean;
};

/**
 * Data Access Layer: the one place pages get the current staff user.
 * Verifies the JWT, checks the role, and redirects to /login otherwise.
 */
export const requireStaff = cache(async (): Promise<StaffUser> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as Record<string, unknown> | undefined;
  const id = typeof claims?.sub === "string" ? claims.sub : null;
  if (!id) redirect("/login");

  const role = roleFromClaims(claims);
  if (!isStaffRole(role)) redirect("/login?error=not_staff");

  const { data: profile } = await supabase.from("profiles").select("full_name, email").eq("id", id).single();

  return {
    id,
    role,
    name: profile?.full_name || profile?.email || "",
    mfa: claims?.aal === "aal2",
  };
});
