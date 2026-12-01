import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy notice" };

// Plain-language notice under Malaysia's Personal Data Protection Act 2010 (as amended in 2024).
// Bump TERMS_VERSION in app/checkout/checkout.tsx whenever this text changes.
const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "What we collect",
    body: [
      "Your name, email address and phone number.",
      "Your passport number, the country that issued it, your date of birth and the expiry dates of your passport and driving licence.",
      "Photos of your passport photo page, your driving licence and, if your licence is from abroad, your International Driving Permit.",
      "Your bookings: the car, the dates, what you paid and the condition of the car at pick-up and return.",
    ],
  },
  {
    title: "Why we collect it",
    body: [
      "To check that you may rent a car: your identity, your age and a valid licence for the whole rental.",
      "To run your booking: to confirm it, remind you of pick-up and return times, and settle the deposit.",
      "To meet our legal, insurance and tax duties, and to answer the police or an insurer when the law requires it.",
    ],
  },
  {
    title: "Who sees it",
    body: [
      "Our counter staff and the owner, only to run rentals. Photos of your documents open through links that expire within minutes.",
      "Our insurer, or the authorities when the law requires it. We do not sell your data or use it for advertising.",
    ],
  },
  {
    title: "Where it is kept",
    body: [
      "Our database and file storage run on Supabase in Singapore. Singapore's data protection law gives protection similar to Malaysia's, and the data is encrypted when stored and when sent.",
    ],
  },
  {
    title: "How long we keep it",
    body: [
      "Photos of your documents: 12 months after your last finished rental, then they are deleted.",
      "Booking and payment records: 7 years, as tax law requires.",
    ],
  },
  {
    title: "Your choices",
    body: [
      "You can see and correct your details at the next booking, and ask us to delete your data. Ask at the counter. Records we must keep by law stay until the end of their period.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-(--margin) pt-10 pb-20 md:px-6">
      <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">Privacy notice</h1>
      <p className="pt-2 pb-8 text-(length:--t-body) text-ink-2">How SB Car Rental uses the details you give when you book a car.</p>
      <div className="flex flex-col gap-8">
        {SECTIONS.map((s) => (
          <section key={s.title} className="flex flex-col gap-2">
            <h2 className="text-(length:--t-title3) font-semibold">{s.title}</h2>
            <ul className="flex list-disc flex-col gap-1.5 ps-5 text-(length:--t-body) text-ink-2">
              {s.body.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
