import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button, ListGroup, ListRow, Skeleton } from "@sb/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My account" };

export default function AccountPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-(--margin) py-12">
      <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">My account</h1>
      <Suspense fallback={<Skeleton className="h-24 w-full rounded-(--r-group)" />}>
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

  const { data: profile } = await supabase.from("profiles").select("full_name, email").eq("id", userId).single();

  return (
    <>
      <ListGroup>
        <ListRow title="Name" value={profile?.full_name ?? "Not given yet"} />
        <ListRow title="Email" value={profile?.email} />
      </ListGroup>
      <form action={signOut}>
        <Button type="submit" size="lg" variant="secondary">
          Sign out
        </Button>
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
