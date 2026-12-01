import { getTranslations } from "next-intl/server";
import { requireStaff } from "@/lib/auth";
import { TabBar } from "./tab-bar";

/** Every signed-in staff screen: the page, then the bottom tab bar. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireStaff();
  const t = await getTranslations("nav");
  return (
    <>
      <div className="flex flex-1 flex-col pb-24">{children}</div>
      <TabBar
        tabs={[
          { href: "/", label: t("today"), icon: "today" },
          { href: "/cars", label: t("cars"), icon: "cars" },
          { href: "/me", label: t("me"), icon: "me" },
        ]}
      />
    </>
  );
}
