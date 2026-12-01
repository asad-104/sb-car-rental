import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
      <h1 className="text-2xl font-bold">Sign in to SB Car Rental</h1>
      <p className="text-gray-600">No password needed. We&apos;ll email you a sign-in link and a 6-digit code.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
