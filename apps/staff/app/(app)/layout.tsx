import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/lib/auth";
import { AppTabBar } from "./tab-bar";

/** Every signed-in staff screen: the page, then the bottom tab bar (content scrolls under its material). */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireStaff();
  const t = await getTranslations("nav");
  return (
    <>
      <div className="flex flex-1 flex-col pb-[calc(3.25rem+env(safe-area-inset-bottom)+1.5rem)]">{children}</div>
      <AppTabBar navLabel={t("label")} labels={{ today: t("today"), cars: t("cars"), me: t("me") }} />
    </>
  );
}
