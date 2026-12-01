import { notFound } from "next/navigation";
import { Gallery } from "./gallery";

export const metadata = { title: "Design system" };

/** Component gallery (apple-grade-ui section 1.3). Development only: production builds answer 404. */
export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Gallery />;
}
