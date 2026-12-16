"use client";
import { EVIDENCE_LABEL, HORIZON_LABEL, type EvidenceClass, type Horizon, type Metric, type SimResult } from "@whatif/engine";
import clsx from "clsx";
import { Lightbulb } from "lucide-react";
import { useState } from "react";
import { EV_VAR, Evidence, fmt } from "./ui";
import { progress } from "@/lib/progress";

/* ---------- Metrics with traceable calculations ---------- */

export function Metrics({ metrics }: { metrics: Metric[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!metrics.length) return null;
  return (
    <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-3">
      {metrics.map((m) => (
        <button key={m.key} onClick={() => { if (open !== m.key) progress.openedTrace(); setOpen(open === m.key ? null : m.key); }} aria-expanded={open === m.key}
          className="cursor-pointer bg-surface p-4 text-left transition-colors hover:bg-surface-2">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs text-ink-2">{m.label}</span>
            <Evidence ev={m.evidence} compact />
          </div>
          <div className="num mt-1.5 text-xl font-medium text-ink">{fmt(m.value, m.unit)}</div>
          {m.baseline !== undefined && <div className="num mt-0.5 text-[11px] text-ink-3">today / reference: {fmt(m.baseline, m.unit)}</div>}
          {open === m.key && (
            <div className="mt-3 rounded-lg bg-surface-2 p-2.5 text-[11.5px] leading-relaxed text-ink-2">
              <div className="num text-ink">{m.trace.formula}</div>
              {m.trace.values && <div className="num mt-1 text-ink-3">{Object.entries(m.trace.values).map(([k, v]) => `${k} = ${v}`).join(" · ")}</div>}
              <div className="mt-1.5" style={{ color: EV_VAR[m.evidence] }}>{EVIDENCE_LABEL[m.evidence]}</div>
            </div>
          )}
        </button>
      ))}
    </div>
  );
}

/* ---------- Consequence timeline ---------- */

const ORDER_LABEL = { direct: "Direct", indirect: "Indirect", cascade: "Cascading", unintended: "Unintended" } as const;

export function Consequences({ result }: { result: SimResult }) {
  const horizons: Horizon[] = ["immediate", "short", "medium", "long"];
  const [filter, setFilter] = useState<string>("all");
  const shown = result.consequences.filter((c) => filter === "all" || c.order === filter);
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter consequences">
        {["all", "direct", "indirect", "cascade", "unintended"].map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={clsx("cursor-pointer rounded-full border px-2.5 py-1 text-xs", filter === f ? "border-accent bg-accent-soft text-ink" : "border-line text-ink-2 hover:border-line-strong")}>
            {f === "all" ? "All" : ORDER_LABEL[f as keyof typeof ORDER_LABEL]}
          </button>
        ))}
      </div>
      <ol className="relative grid gap-5 md:grid-cols-4 md:gap-3">
        {horizons.map((h) => {
          const items = shown.filter((c) => c.horizon === h);
          return (
            <li key={h} className="min-w-0">
              <div className="mb-2 flex items-center gap-2">
                <span className="size-2 rounded-full bg-accent" />
                <span className="eyebrow">{HORIZON_LABEL[h]}</span>
              </div>
              <div className="flex flex-col gap-2">
                {items.length === 0 && <p className="text-xs text-ink-3">—</p>}
                {items.map((c) => (
                  <article key={c.id} className="rounded-xl border border-line bg-surface p-3" style={{ borderLeft: `3px solid ${EV_VAR[c.evidence]}` }}>
                    <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-3">{ORDER_LABEL[c.order]}</span>
                      <Evidence ev={c.evidence} />
                    </div>
                    <h4 className="text-[13.5px] font-semibold leading-snug text-ink">{c.title}</h4>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-ink-2">{c.detail}</p>
                  </article>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      {result.unchanged.length > 0 && (
        <div className="mt-5 rounded-xl bg-surface-2 p-3.5">
          <div className="eyebrow mb-1.5">What stays the same</div>
          <ul className="grid gap-1 text-[12.5px] text-ink-2 sm:grid-cols-2">{result.unchanged.map((u) => <li key={u}>· {u}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

/* ---------- You Didn't Think About This ---------- */

const INSIGHT_LABEL = { "hidden-variable": "Hidden variable", dependency: "Overlooked dependency", "trade-off": "Trade-off", assumption: "Critical assumption", "failure-point": "Failure point", rare: "Rare possibility", interpretation: "Another way to read it" } as const;

export function Insights({ result }: { result: SimResult }) {
  return (
    <ul className="flex flex-col gap-3">
      {result.insights.map((i) => (
        <li key={i.title} className="flex gap-3">
          <Lightbulb size={16} className="mt-0.5 shrink-0 text-accent" />
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-3">{INSIGHT_LABEL[i.kind]}</div>
            <div className="text-[13.5px] font-semibold text-ink">{i.title}</div>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-2">{i.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Reality Check ---------- */

export function RealityCheck({ result, method }: { result: SimResult; method: string }) {
  const counts = new Map<EvidenceClass, number>();
  [...result.metrics.map((m) => m.evidence), ...result.consequences.map((c) => c.evidence), ...result.assumptions.map((a) => a.evidence)].forEach((e) => counts.set(e, (counts.get(e) ?? 0) + 1));
  const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
  const order: EvidenceClass[] = ["established", "evidence", "model", "conditional", "speculative", "fictional"];
  return (
    <div className="flex flex-col gap-5 text-[12.5px]">
      <div>
        <div className="mb-2 flex h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          {order.map((e) => counts.get(e) ? <span key={e} style={{ width: `${(counts.get(e)! / total) * 100}%`, background: EV_VAR[e] }} /> : null)}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {order.filter((e) => counts.get(e)).map((e) => <li key={e} className="flex items-center gap-1.5"><Evidence ev={e} /> <span className="num text-ink-3">{counts.get(e)}</span></li>)}
        </ul>
      </div>
      <div>
        <div className="eyebrow mb-1">Method</div>
        <p className="text-ink-2">{method}</p>
      </div>
      <div>
        <div className="eyebrow mb-1.5">Assumptions</div>
        <ul className="flex flex-col gap-2">
          {result.assumptions.map((a) => (
            <li key={a.text} className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: EV_VAR[a.evidence] }} /><span className="text-ink-2">{a.text} <span className="text-ink-3">— {EVIDENCE_LABEL[a.evidence]}{a.source ? `, ${a.source}` : ""}</span></span></li>
          ))}
        </ul>
      </div>
      <div>
        <div className="eyebrow mb-1.5">Limitations</div>
        <ul className="flex flex-col gap-1 text-ink-2">{result.limitations.map((l) => <li key={l}>· {l}</li>)}</ul>
      </div>
      {result.sources.length > 0 && (
        <div>
          <div className="eyebrow mb-1.5">Sources</div>
          <ul className="flex flex-col gap-1.5 text-ink-2">
            {result.sources.map((s) => (
              <li key={s.label}><span className="text-ink">{s.label}.</span> {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-accent">{s.citation}</a> : s.citation}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="num rounded-lg bg-surface-2 p-2.5 text-[11px] text-ink-3">
        Reproduce: {result.pluginId}@{result.pluginVersion} · scenario {result.scenarioId} · seed {result.seed}
      </div>
    </div>
  );
}
