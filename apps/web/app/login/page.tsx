import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="tw:mx-auto tw:flex tw:w-full tw:max-w-md tw:flex-1 tw:flex-col tw:justify-center tw:gap-6 tw:px-4 tw:py-12">
      <h1 className="tw:text-2xl tw:font-bold">Sign in to SB Car Rental</h1>
      <p className="tw:text-gray-600">No password needed. We&apos;ll email you a sign-in link and a 6-digit code.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
