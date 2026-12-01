import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-(--margin) py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">Sign in</h1>
        <p className="text-(length:--t-body) text-ink-2">No password needed. We email you a sign-in link and a 6-digit code.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
