import type { MetadataRoute } from "next";
import { tokens } from "@sb/ui/tokens";

/** What a phone needs to install the staff app: name, icons, colours, and to open full-screen at Today. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "SB Car Rental Staff",
    short_name: "SB Staff",
    description: "Run the SB Car Rental counter: bookings, handovers, returns and cash.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: tokens.color.light["bg-base"],
    theme_color: tokens.color.light["bg-base"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
