import { getLocale, getTranslations } from "next-intl/server";
import { Button, ListGroup, ListRow, NavBar } from "@sb/ui";
import { requireStaff } from "@/lib/auth";
import { isLocale } from "@/i18n/locales";
import { signOut } from "../../actions";
import { LanguagePicker } from "./language-picker";

export default async function MePage() {
  const user = await requireStaff();
  const t = await getTranslations();
  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : "en";

  return (
    <>
      <NavBar title={t("me.title")} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-(--margin)">
        <ListGroup>
          <ListRow title={t("me.name")} value={user.name} />
          <ListRow title={t("me.role")} value={t(`roles.${user.role}`)} />
        </ListGroup>

        <section className="flex flex-col gap-1.5">
          <h2 className="px-4 text-(length:--t-footnote) text-ink-2">{t("common.language")}</h2>
          <LanguagePicker value={locale} label={t("common.language")} names={{ en: t("common.english"), ar: t("common.arabic") }} />
        </section>

        <form action={signOut} className="mt-auto">
          <Button type="submit" size="lg" variant="destructive">
            {t("common.signOut")}
          </Button>
        </form>
      </main>
    </>
  );
}
