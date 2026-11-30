import { getTranslations } from "next-intl/server";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getTranslations("login");
  const { error } = await searchParams;
  const notice =
    error === "not_staff" ? t("notStaff") : error === "link_expired" ? t("linkExpired") : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      {notice && (
        <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-amber-900">
          {notice}
        </p>
      )}
      <LoginForm signOutFirst={error === "not_staff"} />
    </main>
  );
}
