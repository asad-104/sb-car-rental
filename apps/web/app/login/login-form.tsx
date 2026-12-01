"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, Notice, TextField } from "@sb/ui";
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
    if (error) setError("We could not send the email. Check the address and try again in a minute.");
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

  return (
    <div className="flex flex-col gap-4">
      {error && <Notice>{error}</Notice>}

      {step === "email" ? (
        <form onSubmit={sendLink} className="flex flex-col gap-4">
          <TextField label="Email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" size="lg" loading={busy}>
            {busy ? "Sending…" : "Email me a sign-in link"}
          </Button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="flex flex-col gap-4">
          <p className="text-(length:--t-body) text-ink-2">
            We sent an email to <strong className="font-semibold text-ink">{email}</strong>. Tap the link in it, or type the 6-digit code here.
          </p>
          <TextField
            label="Code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="ui-num text-center tracking-[0.5em]"
          />
          <Button type="submit" size="lg" loading={busy} disabled={code.length !== 6}>
            {busy ? "Checking…" : "Sign in"}
          </Button>
          <Button variant="plain" onClick={() => setStep("email")}>
            Use a different email
          </Button>
        </form>
      )}
    </div>
  );
}
