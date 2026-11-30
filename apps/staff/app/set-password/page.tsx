"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { BigButton } from "@sb/ui";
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
    if (error) return setError(error.message);
    router.replace("/");
    router.refresh();
  }

  const input = "w-full rounded-2xl border-2 border-gray-300 bg-white px-4 py-4 text-lg focus:border-blue-600 focus:outline-none";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-gray-600">{t("help")}</p>
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        {error && (
          <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-red-800">
            {error}
          </p>
        )}
        <label className="flex flex-col gap-2">
          <span className="text-lg font-medium">{t("password")}</span>
          <input className={input} dir="ltr" type="password" autoComplete="new-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-lg font-medium">{t("confirm")}</span>
          <input className={input} dir="ltr" type="password" autoComplete="new-password" required
            value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
        <BigButton type="submit" disabled={busy}>
          {busy ? t("submitting") : t("submit")}
        </BigButton>
      </form>
    </main>
  );
}
