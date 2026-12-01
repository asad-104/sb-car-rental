import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My account" };

export default function AccountPage() {
  return (
    <main className="tw:mx-auto tw:flex tw:w-full tw:max-w-md tw:flex-1 tw:flex-col tw:gap-6 tw:px-4 tw:py-12">
      <h1 className="tw:text-2xl tw:font-bold">My account</h1>
      <Suspense fallback={<p className="tw:text-gray-500">Loading…</p>}>
        <AccountDetails />
      </Suspense>
    </main>
  );
}

async function AccountDetails() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login?next=/account");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", userId)
    .single();

  return (
    <>
      <dl className="tw:grid tw:grid-cols-[auto_1fr] tw:gap-x-4 tw:gap-y-2">
        <dt className="tw:text-gray-500">Name</dt>
        <dd>{profile?.full_name ?? "—"}</dd>
        <dt className="tw:text-gray-500">Email</dt>
        <dd>{profile?.email}</dd>
      </dl>
      <form action={signOut}>
        <button className="tw:w-full tw:rounded-xl tw:border tw:border-gray-300 tw:px-4 tw:py-3 tw:font-semibold">Sign out</button>
      </form>
    </>
  );
}

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
