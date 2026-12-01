"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Notice, TextField } from "@sb/ui";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ signOutFirst }: { signOutFirst: boolean }) {
  const t = useTranslations("login");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A signed-in customer landed here: clear that session so a staff member can sign in.
  useEffect(() => {
    if (signOutFirst) void createClient().auth.signOut();
  }, [signOutFirst]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      setError(t("invalid"));
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {error && <Notice>{error}</Notice>}
      <TextField label={t("email")} dir="ltr" type="email" inputMode="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextField label={t("password")} dir="ltr" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      <Button type="submit" size="lg" loading={busy} className="mt-2">
        {busy ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
