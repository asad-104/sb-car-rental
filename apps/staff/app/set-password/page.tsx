"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Notice, TextField } from "@sb/ui";
import { createClient } from "@/lib/supabase/client";

// Invited staff land here from the invite email (via /auth/confirm) to choose a password.
export default function SetPasswordPage() {
  const t = useTranslations("setPassword");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 10) return setError(t("tooShort"));
    if (password !== confirm) return setError(t("mismatch"));
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(t("failed"));
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-(--margin) py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">{t("title")}</h1>
        <p className="text-(length:--t-body) text-ink-2">{t("help")}</p>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {error && <Notice>{error}</Notice>}
        <TextField label={t("password")} dir="ltr" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <TextField label={t("confirm")} dir="ltr" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button type="submit" size="lg" loading={busy} className="mt-2">
          {busy ? t("submitting") : t("submit")}
        </Button>
      </form>
    </main>
  );
}
