import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/lib/auth";

// "Today" home. The live board (approvals, pick-ups, returns, overdue) is Phase 1 task 7.
export default async function TodayPage() {
  const user = await requireStaff();
  const t = await getTranslations();

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">{t("today.title")}</h1>
        <p className="text-lg">{t("today.hello", { name: user.name })}</p>
      </header>
      <p className="rounded-xl bg-card p-4 ring-1 ring-line">{t("today.comingSoon")}</p>
    </main>
  );
}
