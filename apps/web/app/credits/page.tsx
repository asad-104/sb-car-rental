import type { Metadata } from "next";
import credits from "@/public/assets/img/credits.json";
import { SiteHeader } from "../_components/site-header";

export const metadata: Metadata = { title: "Photograph credits", robots: { index: false } };

type Credit = { id: string; alt: string; by: string; licence: string; licenceUrl: string; page: string; source: string };

export default function CreditsPage() {
  const photos = credits.photos as Credit[];
  return (
    <>
      <SiteHeader base="/" />
      <main id="top" className="page-plain">
        <div className="wrap stack-4">
          <h1>Photograph credits</h1>
          <p className="muted">Photographs on this site come from Wikimedia Commons under the licences below.</p>
          <ul className="rows">
            {photos.map((p) => (
              <li key={p.id}>
                <span className="rows__name">
                  <a className="link" href={p.page}>{p.alt}</a>
                </span>
                <p>
                  {p.by}, <a className="link" href={p.licenceUrl}>{p.licence}</a>, via {p.source}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  );
}
