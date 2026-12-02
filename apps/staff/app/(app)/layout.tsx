import { getTranslations } from "next-intl/server";
import { ToastProvider } from "@sb/ui";
import { requireStaff } from "@/lib/auth";
import { AppTabBar } from "./tab-bar";

/** Every signed-in staff screen: the page, then the bottom tab bar (content scrolls under its material). */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireStaff();
  const t = await getTranslations("nav");
  const tc = await getTranslations("common");
  return (
    <ToastProvider closeLabel={tc("close")}>
      <div className="flex flex-1 flex-col pb-[calc(3.25rem+env(safe-area-inset-bottom)+1.5rem)]">{children}</div>
      <AppTabBar navLabel={t("label")} labels={{ today: t("today"), cars: t("cars"), cash: t("cash"), me: t("me") }} />
    </ToastProvider>
  );
}
