"use client";

import { useEffect } from "react";

/**
 * Registers the service worker (offline screen only, see public/sw.js). Browsers allow service workers only on
 * https and localhost, so on a phone opening the dev server over Wi-Fi (http://192.168.x.x) this quietly does
 * nothing; the app still works, just without the offline screen.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Not fatal: the app works without it.
    });
  }, []);
  return null;
}
