import { getTranslations } from "next-intl/server";
import { Notice } from "@sb/ui";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const t = await getTranslations("login");
  const { error } = await searchParams;
  const notice = error === "not_staff" ? t("notStaff") : error === "link_expired" ? t("linkExpired") : null;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-(--margin) py-12">
      <div className="flex flex-col gap-1">
        <p className="text-(length:--t-subhead) font-semibold text-brand-ink">SB Car Rental</p>
        <h1 className="text-(length:--t-large-title) leading-tight font-bold tracking-(--tracking-title)">{t("title")}</h1>
      </div>
      {notice && <Notice tone="warning">{notice}</Notice>}
      <LoginForm signOutFirst={error === "not_staff"} />
    </main>
  );
}
