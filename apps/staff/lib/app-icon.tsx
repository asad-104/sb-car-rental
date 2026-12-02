import { ImageResponse } from "next/og";
import { tokens } from "@sb/ui/tokens";

/**
 * The staff app's home-screen icon: "SB" in white on the brand colour, drawn full-bleed so every platform can apply
 * its own mask (iOS rounded square, Android circle). The letters stay inside the central 60% (the maskable safe
 * zone is 80%), so no mask ever cuts them.
 */
export function appIcon(size: number) {
  // The image renderer only has a regular-weight font (Geist Regular, bundled with Next), so the letters are
  // thickened with same-colour shadows all round a small circle: a bold look without shipping a font file.
  const ink = tokens.color.light["on-accent"];
  const r = size * 0.009;
  const bold = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 2 * Math.PI;
    return `${(r * Math.cos(a)).toFixed(2)}px ${(r * Math.sin(a)).toFixed(2)}px 0 ${ink}`;
  }).join(", ");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: tokens.color.light["brand-ink"],
          color: ink,
          textShadow: bold,
          fontSize: Math.round(size * 0.38),
          letterSpacing: Math.round(size * 0.004),
        }}
      >
        SB
      </div>
    ),
    { width: size, height: size },
  );
}
