"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Detent = "medium" | "large";
const HEIGHT: Record<Detent, number> = { medium: 0.5, large: 0.92 };

/**
 * Bottom sheet with detents (medium, large), a grabber and drag to dismiss. It follows the finger, then settles
 * by position and velocity on the soft spring; a drag can be caught mid-settle because settling is a CSS
 * transition on transform. Escape and the dimmed backdrop close it; focus returns to what opened it.
 */
export function Sheet({ open, onClose, title, children, detents = ["medium", "large"] }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; detents?: Detent[];
}) {
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const first: Detent = detents[0] ?? "medium";
  const [detent, setDetent] = useState<Detent>(first);
  const [drag, setDrag] = useState<number | null>(null); // px the sheet is pulled down from its detent
  const start = useRef({ y: 0, t: 0 });
  // Rendered into <body>: an ancestor with a backdrop filter (a translucent bar) would otherwise trap the sheet.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);

  useEffect(() => {
    if (open) {
      opener.current = document.activeElement;
      setDetent(first);
      requestAnimationFrame(() => panel.current?.focus());
    } else if (opener.current instanceof HTMLElement) opener.current.focus();
  }, [open, first]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    start.current = { y: e.clientY, t: performance.now() };
    setDrag(0);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (drag === null) return;
    const dy = e.clientY - start.current.y;
    setDrag(dy < 0 ? dy / 3 : dy); // resist pulling up past the detent
  };
  const settle = useCallback(
    (e: React.PointerEvent) => {
      if (drag === null) return;
      const dy = e.clientY - start.current.y;
      const v = dy / Math.max(1, performance.now() - start.current.t); // px per ms
      const h = window.innerHeight;
      setDrag(null);
      if (dy > h * 0.25 || v > 0.6) {
        if (detent === "large" && detents.includes("medium") && dy < h * 0.45) setDetent("medium");
        else onClose();
      } else if ((dy < -40 || v < -0.6) && detents.includes("large")) setDetent("large");
    },
    [drag, detent, detents, onClose],
  );

  // The panel is always the large height; the medium detent just sits lower. Only transform animates.
  const rest = (HEIGHT.large - HEIGHT[detent]) * 100; // dvh below the large position
  const offset = open ? Math.max(drag ?? 0, -40) : 0;

  if (!host) return null;
  return createPortal(
    <div aria-hidden={!open} inert={!open} className={`fixed inset-0 z-40 ${open ? "" : "pointer-events-none"}`}>
      <button
        type="button"
        tabIndex={-1}
        aria-label={title}
        onClick={onClose}
        className={`absolute inset-0 bg-ink-40 transition-opacity duration-(--dur-panel) ease-(--ease-standard) ${open ? "opacity-100" : "opacity-0"}`}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-w-lg flex-col rounded-t-(--r-card) bg-raised shadow-(--shadow-3) outline-none"
        style={{
          height: `${HEIGHT.large * 100}dvh`,
          transform: open ? `translateY(calc(${rest}dvh + ${offset}px))` : "translateY(100%)",
          transition: drag !== null ? "none" : "transform var(--dur-spring-soft) var(--ease-spring-soft)",
        }}
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={settle}
          onPointerCancel={settle}
          className="flex cursor-grab touch-none flex-col items-center gap-2 pt-2 pb-3"
        >
          <span aria-hidden className="h-1.5 w-9 rounded-full bg-ink-20" />
          <p className="text-(length:--t-body) font-semibold">{title}</p>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-(--margin) pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>,
    host,
  );
}
