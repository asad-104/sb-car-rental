"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { Button, Notice } from "@sb/ui";
import { createClient } from "@/lib/supabase/client";

type Enrolment = { id: string; qr: string; secret: string };

/**
 * Two-step sign-in before admin changes. First time: scan a QR code with an authenticator app (Google
 * Authenticator, 1Password, Microsoft Authenticator…) and type its 6-digit code. After that: just the code.
 * A verified code raises this session to aal2, which the database requires for settings and prices.
 */
export function MfaGate({ factorId }: { factorId: string | null }) {
  const t = useTranslations("admin.mfa");
  const router = useRouter();
  const [enrol, setEnrol] = useState<Enrolment | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const target = factorId ?? enrol?.id ?? null;

  async function start() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    // An earlier set-up that was never finished blocks a new one: remove it first.
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const f of list?.all ?? []) if (f.factor_type === "totp" && f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "SB Staff" });
    setBusy(false);
    if (error || !data) return setError(t("failed"));
    setEnrol({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }

  async function verify() {
    if (!target) return;
    if (!/^\d{6}$/.test(code)) return setError(t("sixDigits"));
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId: target, code });
    setBusy(false);
    if (error) return setError(t("wrongCode"));
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2 pt-2 text-center">
        <ShieldCheck aria-hidden className="size-10 text-accent" strokeWidth={1.75} />
        <h2 className="text-(length:--t-title2) font-bold">{factorId ? t("titleVerify") : t("titleSetup")}</h2>
        <p className="text-(length:--t-body) text-ink-2">{factorId ? t("helpVerify") : enrol ? t("helpScan") : t("helpSetup")}</p>
      </div>

      {!factorId && !enrol && (
        <Button size="lg" loading={busy} onClick={start}>
          {t("setUp")}
        </Button>
      )}

      {enrol && (
        <div className="flex flex-col items-center gap-3 rounded-(--r-group) bg-surface-1 p-4">
          {/* QR codes need a white backing to scan, in dark mode too (on-accent is white in both themes). */}
          {/* eslint-disable-next-line @next/next/no-img-element -- an SVG data URL made by Supabase Auth */}
          <img src={enrol.qr} alt={t("qrAlt")} className="size-52 rounded-(--r-control) bg-on-accent p-2" />
          <p className="text-(length:--t-footnote) text-ink-2">{t("orType")}</p>
          <p dir="ltr" className="ui-num text-(length:--t-subhead) font-semibold tracking-wider break-all select-all">
            {enrol.secret}
          </p>
        </div>
      )}

      {target && (
        <>
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
              setError(null);
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            dir="ltr"
            aria-label={t("code")}
            placeholder="000000"
            className="ui-focus ui-hairline ui-num min-h-20 w-full rounded-(--r-cell) bg-surface-1 text-center text-(length:--t-large-title) font-bold tracking-[0.3em] placeholder:text-ink-4"
          />
          <Button size="lg" loading={busy} onClick={verify}>
            {t("verify")}
          </Button>
        </>
      )}

      {error && <Notice>{error}</Notice>}
    </section>
  );
}
