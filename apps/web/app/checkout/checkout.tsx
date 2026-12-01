"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, FileUp, IdCard } from "lucide-react";
import { formatRMShort } from "@sb/core";
import { Button, ListGroup, ListRow, Notice, SegmentedControl, TextField } from "@sb/ui";
import { shrinkPhoto } from "@sb/ui/shrink-photo";
import { createClient } from "@/lib/supabase/client";

export type CheckoutData = {
  userId: string;
  car: { id: string; name: string; seats: number; transmission: "auto" | "manual" };
  trip: { pickupIso: string; returnIso: string; label: string };
  price: { days: number; rentalSen: number; depositSen: number; dueSen: number; lateFeeSen: number };
  person: { fullName: string; phone: string; email: string };
  details: {
    passportNumber: string;
    nationality: string;
    dateOfBirth: string;
    passportExpiry: string;
    licenceExpiry: string;
    licenceForeign: boolean;
  } | null;
  /** kind → a short-lived link to the newest upload of that kind */
  documents: Record<string, string>;
};

type Step = "details" | "documents" | "review";
const STEPS: { key: Step; label: string }[] = [
  { key: "details", label: "Your details" },
  { key: "documents", label: "Documents" },
  { key: "review", label: "Review" },
];

// Bump when the privacy notice or the rental rules change; it is saved with the customer's acceptance.
const TERMS_VERSION = "2026-12-03";

export function Checkout({ data }: { data: CheckoutData }) {
  const router = useRouter();
  const [details, setDetails] = useState(
    data.details ?? { passportNumber: "", nationality: "", dateOfBirth: "", passportExpiry: "", licenceExpiry: "", licenceForeign: false },
  );
  const [person, setPerson] = useState({ fullName: data.person.fullName, phone: data.person.phone });
  const [docs, setDocs] = useState<Record<string, string>>(data.documents);
  const needed = ["passport", "licence_front", ...(details.licenceForeign ? ["idp"] : [])];
  const docsDone = needed.every((k) => docs[k]);
  const [step, setStep] = useState<Step>(data.details && docsDone ? "review" : data.details ? "documents" : "details");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const supabase = createClient();

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (person.fullName.trim().length < 2) err.fullName = "Write your name as it is on your passport.";
    if (!/^\+?[0-9 ]{7,20}$/.test(person.phone.trim())) err.phone = "Write a phone number with its country code, like +60 12 345 6789.";
    if (!/^[A-Za-z0-9 ]{5,24}$/.test(details.passportNumber.trim())) err.passportNumber = "Write the passport number as it is printed.";
    if (details.nationality.trim().length < 2) err.nationality = "Write the country that issued your passport.";
    if (!details.dateOfBirth) err.dateOfBirth = "Choose your date of birth.";
    if (!details.passportExpiry) err.passportExpiry = "Choose the date your passport expires.";
    if (!details.licenceExpiry) err.licenceExpiry = "Choose the date your licence expires.";
    setErrors(err);
    if (Object.keys(err).length) return;

    setBusy(true);
    setProblem(null);
    const p1 = await supabase.from("profiles").update({ full_name: person.fullName.trim(), phone: person.phone.trim() }).eq("id", data.userId);
    const p2 = await supabase.from("customer_profiles").upsert(
      {
        passport_number: details.passportNumber,
        nationality: details.nationality,
        date_of_birth: details.dateOfBirth,
        passport_expiry: details.passportExpiry,
        licence_expiry: details.licenceExpiry,
        licence_foreign: details.licenceForeign,
      },
      { onConflict: "user_id" },
    );
    setBusy(false);
    if (p1.error || p2.error) return setProblem("Your details were not saved. Check the connection and try again.");
    setStep(docsDone ? "review" : "documents");
  }

  async function upload(kind: string, file: File | undefined) {
    if (!file) return;
    setProblem(null);
    setBusy(true);
    try {
      const blob = await shrinkPhoto(file);
      const ext = blob.type === "application/pdf" ? "pdf" : "jpg";
      const path = `${data.userId}/${kind}-${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage.from("kyc").upload(path, blob, { contentType: blob.type || "image/jpeg" });
      if (up.error) throw up.error;
      const row = await supabase.from("customer_documents").insert({ kind: kind as "passport", storage_path: path });
      if (row.error) throw row.error;
      setDocs((d) => ({ ...d, [kind]: ext === "pdf" ? "pdf" : URL.createObjectURL(blob) }));
    } catch {
      setProblem("That file was not uploaded. Try a photo (JPEG or PNG) or a PDF under 8 MB.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!agreed) return setProblem("Tick the box to say you have read the rules and the privacy notice.");
    setBusy(true);
    setProblem(null);
    await supabase.from("customer_profiles").update({ terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() }).eq("user_id", data.userId);
    const { data: made, error } = await supabase.rpc("create_booking", { p_car_id: data.car.id, p_pickup: data.trip.pickupIso, p_return: data.trip.returnIso });
    if (error || !made?.[0]) {
      setBusy(false);
      // The database writes its refusals for customers (taken, too many, time passed); anything else is ours.
      const plain = error && ["22023", "23P01", "P0002", "42501"].includes(error.code ?? "");
      return setProblem(plain ? error!.message : "The booking was not made. Check the connection and try again.");
    }
    router.push(`/bookings/${made[0].ref}`);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">Book the {data.car.name}</h1>
        <p className="ui-num text-(length:--t-body) text-ink-2">{data.trip.label}</p>
        <ol className="flex gap-2" aria-label="Steps">
          {STEPS.map((s, n) => {
            const at = STEPS.findIndex((x) => x.key === step);
            return (
              <li key={s.key} aria-current={s.key === step ? "step" : undefined} className="flex flex-1 flex-col gap-1.5">
                <span className={`h-1 rounded-full ${n <= at ? "bg-accent" : "bg-ink-10"}`} />
                <span className={`text-(length:--t-footnote) ${s.key === step ? "font-semibold text-ink" : "text-ink-2"}`}>{s.label}</span>
              </li>
            );
          })}
        </ol>
      </header>

      {problem && <Notice>{problem}</Notice>}

      {step === "details" && (
        <form onSubmit={saveDetails} className="flex flex-col gap-4" noValidate>
          <Notice tone="info">Everyone shows a passport at the counter, Malaysians too. A MyKad alone is not enough.</Notice>
          <TextField label="Full name, as on your passport" autoComplete="name" value={person.fullName} error={errors.fullName} onChange={(e) => setPerson({ ...person, fullName: e.target.value })} />
          <TextField label="Phone (for WhatsApp)" type="tel" autoComplete="tel" inputMode="tel" value={person.phone} error={errors.phone} onChange={(e) => setPerson({ ...person, phone: e.target.value })} />
          <TextField label="Passport number" autoCapitalize="characters" autoCorrect="off" spellCheck={false} value={details.passportNumber} error={errors.passportNumber} onChange={(e) => setDetails({ ...details, passportNumber: e.target.value })} />
          <TextField label="Country that issued the passport" autoComplete="country-name" value={details.nationality} error={errors.nationality} onChange={(e) => setDetails({ ...details, nationality: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Date of birth" type="date" autoComplete="bday" value={details.dateOfBirth} error={errors.dateOfBirth} onChange={(e) => setDetails({ ...details, dateOfBirth: e.target.value })} />
            <TextField label="Passport expires" type="date" value={details.passportExpiry} error={errors.passportExpiry} onChange={(e) => setDetails({ ...details, passportExpiry: e.target.value })} />
          </div>
          <TextField label="Driving licence expires" type="date" value={details.licenceExpiry} error={errors.licenceExpiry} onChange={(e) => setDetails({ ...details, licenceExpiry: e.target.value })} />
          <div className="flex flex-col gap-1.5">
            <span className="px-1 text-(length:--t-footnote) font-medium text-ink-2">Was your driving licence issued outside Malaysia?</span>
            <SegmentedControl
              label="Licence issued outside Malaysia"
              value={details.licenceForeign ? "yes" : "no"}
              onChange={(v) => setDetails({ ...details, licenceForeign: v === "yes" })}
              options={[
                { value: "no", label: "No, Malaysian" },
                { value: "yes", label: "Yes, from abroad" },
              ]}
            />
            {details.licenceForeign && <p className="px-1 text-(length:--t-footnote) text-ink-2">You will also need an International Driving Permit.</p>}
          </div>
          <Button type="submit" size="lg" loading={busy} className="mt-2">
            Save and continue
          </Button>
        </form>
      )}

      {step === "documents" && (
        <div className="flex flex-col gap-4">
          <p className="text-(length:--t-body) text-ink-2">A clear photo of each, every corner showing. We keep them private and check them against the originals at pick-up.</p>
          <ListGroup>
            <DocRow label="Passport, the photo page" kind="passport" done={docs.passport} busy={busy} onFile={upload} />
            <DocRow label="Driving licence, front" kind="licence_front" done={docs.licence_front} busy={busy} onFile={upload} />
            {details.licenceForeign && <DocRow label="International Driving Permit" kind="idp" done={docs.idp} busy={busy} onFile={upload} />}
          </ListGroup>
          <div className="flex flex-col gap-2">
            <Button size="lg" disabled={!docsDone || busy} onClick={() => setStep("review")}>
              Continue
            </Button>
            <Button variant="plain" onClick={() => setStep("details")}>
              Change your details
            </Button>
          </div>
        </div>
      )}

      {step === "review" && (
        <div className="flex flex-col gap-5">
          <ListGroup header="Your rental">
            <ListRow title="Car" value={data.car.name} />
            <ListRow title="Length" value={`${data.price.days} ${data.price.days === 1 ? "day" : "days"}`} />
            <ListRow title="Rental" value={formatRMShort(data.price.rentalSen)} />
            <ListRow title="Deposit, returned after the rental" value={formatRMShort(data.price.depositSen)} />
          </ListGroup>
          <div className="flex items-baseline justify-between rounded-(--r-group) bg-surface-1 px-4 py-4">
            <span className="text-(length:--t-body) font-semibold">Pay in cash at pick-up</span>
            <span className="ui-num text-(length:--t-title2) font-bold">{formatRMShort(data.price.dueSen)}</span>
          </div>
          <ListGroup header="Bring to the counter">
            <ListRow leading={<IdCard />} title="Your passport and driving licence" />
            {details.licenceForeign && <ListRow leading={<IdCard />} title="Your International Driving Permit" />}
          </ListGroup>
          <ul className="flex flex-col gap-1 px-1 text-(length:--t-footnote) text-ink-2">
            <li>Free cancellation any time before pick-up.</li>
            <li>The first hour after your return time is free; then {formatRMShort(data.price.lateFeeSen)} for each started hour.</li>
            <li>If nobody comes, the booking is cancelled 2 hours after the pick-up time.</li>
          </ul>
          <label className="flex items-start gap-3 rounded-(--r-group) bg-surface-1 p-4">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-(--c-accent)" />
            <span className="text-(length:--t-subhead)">
              I have read the rules above and the{" "}
              <Link href="/privacy" target="_blank" className="font-semibold text-accent-ink underline underline-offset-2">
                privacy notice
              </Link>
              , and the details I gave are true.
            </span>
          </label>
          <div className="flex flex-col gap-2">
            <Button size="lg" onClick={confirm} loading={busy}>
              Book this car
            </Button>
            <Button variant="plain" onClick={() => setStep("details")}>
              Change your details or documents
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function DocRow({ label, kind, done, busy, onFile }: { label: string; kind: string; done?: string; busy: boolean; onFile: (kind: string, f: File | undefined) => void }) {
  return (
    <li className="flex min-h-16 items-center gap-3 px-4 py-3 ui-row-sep">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-(--r-control) bg-surface-3 text-ink-3">
        {done && done !== "pdf" ? (
          // eslint-disable-next-line @next/next/no-img-element -- the customer's own upload (signed or local URL)
          <img src={done} alt="" className="size-full object-cover" />
        ) : (
          <IdCard aria-hidden className="size-5" strokeWidth={1.5} />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-(length:--t-body)">{label}</span>
        {done ? (
          <span className="inline-flex items-center gap-1 text-(length:--t-footnote) text-st-green">
            <Check aria-hidden className="size-3.5" strokeWidth={3} /> Uploaded
          </span>
        ) : (
          <span className="text-(length:--t-footnote) text-ink-2">Needed</span>
        )}
      </span>
      <label className={`ui-press ui-focus inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-(--r-control) bg-ink-10 px-3 text-(length:--t-subhead) font-semibold text-accent-ink focus-within:outline-2 focus-within:outline-accent ${busy ? "pointer-events-none opacity-40" : ""}`}>
        <FileUp aria-hidden className="size-4" strokeWidth={2} />
        {done ? "Replace" : "Add"}
        <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => { onFile(kind, e.target.files?.[0]); e.target.value = ""; }} />
      </label>
    </li>
  );
}
