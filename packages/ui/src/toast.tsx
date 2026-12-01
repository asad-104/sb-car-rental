"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";

type Toast = { id: number; kind: "success" | "error"; message: string };
const Ctx = createContext<(kind: Toast["kind"], message: string) => void>(() => {});

/** Confirms every write in plain words. Errors stay until dismissed; others leave after 4 s, paused on hover/focus. */
export function ToastProvider({ children, closeLabel }: { children: ReactNode; closeLabel: string }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const show = useCallback((kind: Toast["kind"], message: string) => {
    setToasts((t) => [...t.slice(-2), { id: next.current++, kind, message }]);
  }, []);
  const remove = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));

  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-(--margin)">
        {toasts.map((t) => (
          <ToastView key={t.id} toast={t} onDone={() => remove(t.id)} closeLabel={closeLabel} />
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);

function ToastView({ toast, onDone, closeLabel }: { toast: Toast; onDone: () => void; closeLabel: string }) {
  const [shown, setShown] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(r);
  }, []);
  useEffect(() => {
    if (toast.kind === "error" || paused) return;
    const t = setTimeout(onDone, 4000);
    return () => clearTimeout(t);
  }, [toast.kind, paused, onDone]);

  const Icon = toast.kind === "error" ? CircleAlert : CircleCheck;
  return (
    <div
      role={toast.kind === "error" ? "alert" : "status"}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`ui-material pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-(--r-cell) px-4 py-3 shadow-(--shadow-2) transition-[opacity,transform] duration-(--dur-spring-bounce) ease-(--ease-spring-bounce) ${
        shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
      }`}
    >
      <Icon aria-hidden className={`size-5 shrink-0 ${toast.kind === "error" ? "text-st-red" : "text-st-green"}`} />
      <p className="flex-1 text-(length:--t-subhead)">{toast.message}</p>
      <button type="button" onClick={onDone} className="ui-focus -me-2 min-h-(--touch-min) px-2 text-(length:--t-subhead) font-semibold text-accent-ink">
        {closeLabel}
      </button>
    </div>
  );
}
