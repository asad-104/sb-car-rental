"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Reveals its children once, the first time they scroll into view: a short fade and an 8px settle.
 * Content is visible without JavaScript and under reduced motion (the tokens set durations to 0 there).
 */
export function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "hidden" | "shown">("static");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Already on screen at load: never hide it.
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setState("shown");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    const r = requestAnimationFrame(() => setState((s) => (s === "static" ? "hidden" : s)));
    return () => {
      io.disconnect();
      cancelAnimationFrame(r);
    };
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-[opacity,transform] duration-(--dur-emphasized) ease-(--ease-spring) ${
        state === "hidden" ? "translate-y-2 opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      {children}
    </div>
  );
}
