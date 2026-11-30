"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BigButton } from "@sb/ui";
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

  const input = "w-full rounded-2xl border-2 border-gray-300 bg-white px-4 py-4 text-lg focus:border-blue-600 focus:outline-none";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-red-800">
          {error}
        </p>
      )}
      <label className="flex flex-col gap-2">
        <span className="text-lg font-medium">{t("email")}</span>
        <input
          className={input}
          dir="ltr"
          type="email"
          inputMode="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-lg font-medium">{t("password")}</span>
        <input
          className={input}
          dir="ltr"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <BigButton type="submit" disabled={busy}>
        {busy ? t("submitting") : t("submit")}
      </BigButton>
    </form>
  );
}
