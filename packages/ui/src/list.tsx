import type { ElementType, ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/** Inset grouped list (settings, forms, details): a rounded group with an optional header and footer. */
export function ListGroup({ header, footer, children }: { header?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      {header && <h2 className="px-4 text-(length:--t-footnote) font-normal text-ink-2">{header}</h2>}
      <ul className="ui-list overflow-hidden rounded-(--r-group) bg-surface-1">{children}</ul>
      {footer && <p className="px-4 text-(length:--t-footnote) text-ink-2">{footer}</p>}
    </section>
  );
}

type RowProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  leading?: ReactNode;
  /** Shows a chevron and makes the row a link (pass the app's Link as `as` for client navigation). */
  href?: string;
  as?: ElementType;
  onClick?: () => void;
  destructive?: boolean;
};

/** One row, at least 44pt tall; separators are hairlines inset to the text, never full width. */
export function ListRow({ title, subtitle, value, leading, href, as, onClick, destructive }: RowProps) {
  const interactive = Boolean(href || onClick);
  const Comp: ElementType = href ? (as ?? "a") : onClick ? "button" : "div";
  return (
    <li>
      <Comp
        {...(href ? { href } : {})}
        {...(onClick ? { onClick, type: "button" } : {})}
        className={`flex min-h-(--touch-min) w-full items-center gap-3 ps-4 text-start ${
          interactive ? "ui-focus transition-colors duration-(--dur-fast) active:bg-pressed" : ""
        }`}
      >
        {leading && <span className="flex shrink-0 items-center text-accent [&>svg]:size-5">{leading}</span>}
        <span className="flex min-h-(--touch-min) min-w-0 flex-1 items-center gap-3 py-2.5 pe-4 ui-row-sep">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className={`truncate text-(length:--t-body) ${destructive ? "text-st-red" : "text-ink"}`}>{title}</span>
            {subtitle && <span className="truncate text-(length:--t-subhead) text-ink-2">{subtitle}</span>}
          </span>
          {value != null && <span className="ui-num shrink-0 text-(length:--t-body) text-ink-2">{value}</span>}
          {href && <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-3 rtl:rotate-180" strokeWidth={2} />}
        </span>
      </Comp>
    </li>
  );
}
