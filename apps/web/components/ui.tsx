"use client";
import { EVIDENCE_LABEL, type EvidenceClass } from "@whatif/engine";
import clsx from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/* Small shadcn-style primitives on the WHAT IF? tokens. */

export function Button({ variant = "primary", size = "md", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline"; size?: "sm" | "md" }) {
  return (
    <button
      {...p}
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        size === "sm" ? "h-8 px-3 text-[13px]" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-accent text-accent-ink hover:opacity-90",
        variant === "outline" && "border border-line-strong text-ink hover:bg-surface-2",
        variant === "ghost" && "text-ink-2 hover:bg-surface-2 hover:text-ink",
        className,
      )}
    />
  );
}

export function Chip({ children, active, onClick, className }: { children: ReactNode; active?: boolean; onClick?: () => void; className?: string }) {
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      onClick={onClick}
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs whitespace-nowrap",
        active ? "border-accent bg-accent-soft text-ink" : "border-line text-ink-2",
        onClick && "cursor-pointer hover:border-line-strong",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export const EV_VAR: Record<EvidenceClass, string> = {
  established: "var(--ev-established)",
  evidence: "var(--ev-evidence)",
  model: "var(--ev-model)",
  conditional: "var(--ev-conditional)",
  speculative: "var(--ev-speculative)",
  fictional: "var(--ev-fictional)",
};

export function Evidence({ ev, compact }: { ev: EvidenceClass; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap" style={{ color: EV_VAR[ev] }} title={EVIDENCE_LABEL[ev]}>
      <span className="inline-block size-2 rounded-full" style={{ background: EV_VAR[ev] }} />
      {!compact && EVIDENCE_LABEL[ev]}
    </span>
  );
}

export function Section({ title, eyebrow, action, children, className }: { title?: ReactNode; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("card p-5", className)}>
      {(title || eyebrow || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div>
            {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
            {title && <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-4xl leading-tight text-ink sm:text-5xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-ink-2">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function fmt(v: number | string, unit?: string) {
  if (typeof v === "string") return v;
  const a = Math.abs(v);
  const s = a >= 1e9 ? `${+(v / 1e9).toPrecision(3)} bn` : a >= 1e6 ? `${+(v / 1e6).toPrecision(3)} M` : a >= 1e4 ? Math.round(v).toLocaleString("en-IN") : `${+v.toPrecision(4)}`;
  return unit && unit !== "₹" ? `${s} ${unit}` : unit === "₹" ? `₹${s}` : s;
}
