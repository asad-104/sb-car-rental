import { getLocale, getTranslations } from "next-intl/server";
import { BigButton } from "@sb/ui";
import { requireStaff } from "@/lib/auth";
import { setLanguage, signOut } from "./actions";

// "Today" home. Phase 0 shows who is signed in; the live board arrives in Phase 1.
export default async function TodayPage() {
  const user = await requireStaff();
  const t = await getTranslations();
  const locale = await getLocale();

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{t("today.title")}</h1>
        <p className="text-lg">{t("today.hello", { name: user.name })}</p>
        <p className="text-gray-600">{t("today.role", { role: t(`roles.${user.role}`) })}</p>
      </header>

      <p className="rounded-2xl bg-white p-4 text-gray-700 ring-1 ring-gray-200">{t("today.comingSoon")}</p>

      <form action={setLanguage} className="flex flex-col gap-2">
        <span className="font-medium">{t("common.language")}</span>
        <div className="grid grid-cols-2 gap-3">
          {(["en", "ar"] as const).map((l) => (
            <button
              key={l}
              name="locale"
              value={l}
              aria-pressed={locale === l}
              className={`min-h-14 rounded-2xl text-lg font-semibold ring-2 ${
                locale === l ? "bg-blue-700 text-white ring-blue-700" : "bg-white ring-gray-300"
              }`}
            >
              {l === "en" ? t("common.english") : t("common.arabic")}
            </button>
          ))}
        </div>
      </form>

      <form action={signOut} className="mt-auto">
        <BigButton type="submit" variant="secondary">
          {t("common.signOut")}
        </BigButton>
      </form>
    </main>
  );
}
