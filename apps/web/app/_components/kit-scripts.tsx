"use client";

import { useEffect } from "react";

const KIT = ["/assets/system.js", "/assets/motion/motion.js", "/assets/layout/layout.js"];

/**
 * Loads the design kit's scripts (public/assets) once React has hydrated. They add attributes and buttons to the
 * page, so running them before hydration makes React's tree and the DOM disagree.
 * Pages that use the kit are full page loads (plain <a> links), so each runs the kit once.
 */
export function KitScripts() {
  useEffect(() => {
    // Wait for the whole page (streamed Suspense parts included) to load and hydrate before the kit edits it.
    const run = () => setTimeout(load, 0);
    if (document.readyState === "complete") run();
    else window.addEventListener("load", run, { once: true });
    return () => window.removeEventListener("load", run);
  }, []);
  return null;
}

function load() {
  for (const src of KIT) {
    if (document.querySelector(`script[src="${src}"]`)) continue;
    const s = document.createElement("script");
    s.type = "module";
    s.src = src;
    document.body.append(s);
  }
}
