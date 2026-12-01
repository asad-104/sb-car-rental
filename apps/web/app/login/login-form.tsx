"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";

type Step = "email" | "code";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    params.get("error") === "link_expired" ? "That link has expired. Enter your email to get a new one." : null,
  );

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}` },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setStep("code");
  }

  // The code works in in-app browsers (WhatsApp, Instagram) where the email link opens elsewhere.
  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) {
      setError("That code didn't work. Check it, or ask for a new one.");
      return;
    }
    router.replace(next);
    router.refresh();
  }

  const input = "tw:w-full tw:rounded-xl tw:border tw:border-gray-300 tw:px-4 tw:py-3 tw:text-lg tw:focus:outline-2 tw:focus:outline-blue-600";
  const button = "tw:w-full tw:rounded-xl tw:bg-blue-700 tw:px-4 tw:py-3 tw:text-lg tw:font-semibold tw:text-white tw:disabled:bg-blue-300";

  return (
    <div className="tw:flex tw:flex-col tw:gap-4">
      {error && (
        <p role="alert" className="tw:rounded-xl tw:bg-red-50 tw:px-4 tw:py-3 tw:text-red-800">
          {error}
        </p>
      )}

      {step === "email" ? (
        <form onSubmit={sendLink} className="tw:flex tw:flex-col tw:gap-4">
          <label className="tw:flex tw:flex-col tw:gap-2">
            <span className="tw:font-medium">Email</span>
            <input
              className={input}
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <button className={button} disabled={busy}>
            {busy ? "Sending…" : "Email me a sign-in link"}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="tw:flex tw:flex-col tw:gap-4">
          <p>
            We sent an email to <strong>{email}</strong>. Tap the link in it, or type the 6-digit code here.
          </p>
          <label className="tw:flex tw:flex-col tw:gap-2">
            <span className="tw:font-medium">Code</span>
            <input
              className={`${input} tw:tracking-[0.5em]`}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          <button className={button} disabled={busy || code.length !== 6}>
            {busy ? "Checking…" : "Sign in"}
          </button>
          <button type="button" className="tw:text-blue-700 tw:underline" onClick={() => setStep("email")}>
            Use a different email
          </button>
        </form>
      )}
    </div>
  );
}
