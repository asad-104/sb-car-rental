import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { formatMYT } from "@sb/core";
import { NavBar } from "@sb/ui";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MfaGate } from "./mfa";
import { SettingsForm, type Settings } from "./settings";

/**
 * Admin: settings that change how the whole business runs. Admins only. Changes need two-step sign-in (an
 * authenticator app code): the database's update_settings refuses anyone else, so this screen asks for it first.
 */
export default async function AdminPage() {
  const me = await requireStaff();
  if (me.role !== "admin") redirect("/");
  const t = await getTranslations("admin");

  const supabase = await createClient();
  const [{ data: settings }, { data: factors }] = await Promise.all([
    supabase.from("settings").select("force_manual_approval, min_age, turnaround_min, late_grace_min, no_show_grace_min, updated_at, updated_by:profiles!settings_updated_by_fkey(full_name, email)").eq("id", 1).single(),
    supabase.auth.mfa.listFactors(),
  ]);
  const verified = factors?.totp.find((f) => f.status === "verified") ?? null;

  return (
    <>
      <NavBar title={t("title")} />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-(--margin)">
        {me.mfa && settings ? (
          <SettingsForm
            initial={settings as Settings}
            changed={
              settings.updated_by
                ? t("changed", {
                    date: formatMYT(settings.updated_at, "d MMM yyyy, HH:mm"),
                    name: (settings.updated_by as { full_name: string | null; email: string | null }).full_name ||
                      (settings.updated_by as { email: string | null }).email || "",
                  })
                : null
            }
          />
        ) : (
          <MfaGate factorId={verified?.id ?? null} />
        )}
      </main>
    </>
  );
}
