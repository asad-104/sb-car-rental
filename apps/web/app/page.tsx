import Link from "next/link";

// Placeholder home. Car search arrives in Phase 1.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-4 py-16">
      <p className="text-sm font-semibold tracking-wide text-blue-700 uppercase">SB Car Rental</p>
      <h1 className="text-4xl font-bold tracking-tight">Rent a car in minutes.</h1>
      <p className="text-lg text-gray-600">Pick your dates, choose a car, and pay cash when you collect it. Open 24/7.</p>
      <div className="flex gap-3">
        <Link href="/account" className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">
          My account
        </Link>
      </div>
    </main>
  );
}
