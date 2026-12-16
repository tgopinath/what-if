"use client";
import { getPlugin, simulate, type Inputs, type SimResult, type Visual } from "@whatif/engine";
import clsx from "clsx";
import { GitBranch, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { progress } from "@/lib/progress";
import { VisualView } from "@/components/charts";
import { Button, PageHeader, Section, fmt } from "@/components/ui";
import { store, useSims } from "@/lib/store";

interface Future { key: string; name: string; kind: "branch" | "scenario"; inputs: Inputs; scenarioId: string; seed: number; branchId?: string }

export function Futures() {
  const params = useSearchParams();
  const router = useRouter();
  const sims = useSims();
  const id = params.get("id") ?? sims.find((s) => s.branches.length)?.id ?? sims[0]?.id;
  const sim = sims.find((s) => s.id === id);
  const plugin = sim ? getPlugin(sim.pluginId) : null;
  const base = sim?.versions.at(-1)?.inputs ?? sim?.branches[0]?.inputs ?? {};

  const futures: Future[] = useMemo(() => {
    if (!sim || !plugin) return [];
    return [
      ...sim.branches.map((b) => ({ key: `b-${b.id}`, name: b.name, kind: "branch" as const, inputs: b.inputs, scenarioId: b.scenarioId, seed: b.seed, branchId: b.id })),
      ...plugin.scenarios.map((s) => ({ key: `s-${s.id}`, name: s.label, kind: "scenario" as const, inputs: base, scenarioId: s.id, seed: 42 })),
    ];
  }, [sim, plugin, base]);

  const [picked, setPicked] = useState<string[] | null>(null);
  const [seriesIdx, setSeriesIdx] = useState(0);
  const selected = (picked ?? futures.slice(0, 3).map((f) => f.key)).filter((k) => futures.some((f) => f.key === k));
  const runs = useMemo(
    () => futures.filter((f) => selected.includes(f.key)).map((f) => ({ f, r: simulate({ pluginId: sim!.pluginId, inputs: f.inputs, scenarioId: f.scenarioId, seed: f.seed, question: sim!.question, domains: sim!.domains }) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [futures, selected.join(",")],
  );
  // counts once per visit, when two or more futures are side by side
  const counted = useRef(false);
  useEffect(() => {
    if (runs.length >= 2 && !counted.current) { counted.current = true; progress.compared(); }
  }, [runs.length]);

  if (!sims.length) {
    return (
      <div>
        <PageHeader title="Parallel Futures" subtitle="Branch a simulation into alternate versions and compare them side by side." />
        <Section><p className="text-ink-2">No saved simulations yet. Open one in the <Link href="/lab?q=What%20if%20I%20chose%20a%20different%20career%3F" className="text-accent hover:underline">Simulation Lab</Link> and press <b>Branch</b> to create alternate futures.</p></Section>
      </div>
    );
  }

  const toggle = (k: string) => setPicked(selected.includes(k) ? selected.filter((x) => x !== k) : [...selected, k].slice(-4));
  const firstLine = runs[0]?.r.visuals.find((v) => v.kind === "line");
  const seriesNames = firstLine && firstLine.kind === "line" ? firstLine.series.map((x) => x.label) : [];
  const combined = combine(runs.map(({ f, r }) => ({ name: f.name, r })), Math.min(seriesIdx, Math.max(0, seriesNames.length - 1)));
  const keys = plugin ? plugin.inputs.map((p) => p.key) : [];
  const effective = runs.map(({ f }) => ({ ...f.inputs, ...(plugin?.scenarios.find((s) => s.id === f.scenarioId)?.overrides ?? {}) }));
  const shared = keys.filter((k) => effective.every((e) => String(e[k]) === String(effective[0]?.[k])));
  const differ = keys.filter((k) => !shared.includes(k));
  const label = (k: string) => plugin?.inputs.find((p) => p.key === k)?.label ?? k;
  const unit = (k: string) => { const p = plugin?.inputs.find((x) => x.key === k); return p?.kind === "number" ? p.unit : undefined; };
  const show = (k: string, v: unknown) => { const p = plugin?.inputs.find((x) => x.key === k); if (p?.kind === "select") return p.options.find((o) => o.value === v)?.label ?? String(v); if (p?.kind === "toggle") return v ? "On" : "Off"; return fmt(v as number, unit(k)); };

  return (
    <div className="rise">
      <PageHeader title="Parallel Futures" subtitle="Alternate versions of the same starting situation, compared across time. These are model runs under different assumptions — not predictions, and not parallel universes.">
        <select aria-label="Simulation" value={id} onChange={(e) => { setPicked(null); router.replace(`/futures?id=${e.target.value}`); }} className="h-10 max-w-xs cursor-pointer rounded-full border border-line bg-surface px-4 text-sm text-ink">
          {sims.map((s) => <option key={s.id} value={s.id}>{s.question}</option>)}
        </select>
      </PageHeader>

      {sim && plugin && (
        <div className="grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
          <Section eyebrow="Futures" title="Pick up to four">
            <ul className="flex flex-col gap-1.5">
              {futures.map((f) => (
                <li key={f.key} className="flex items-center gap-2">
                  <label className={clsx("flex flex-1 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-[13px]", selected.includes(f.key) ? "border-accent bg-accent-soft text-ink" : "border-line text-ink-2")}>
                    <input type="checkbox" checked={selected.includes(f.key)} onChange={() => toggle(f.key)} className="accent-[var(--accent)]" />
                    {f.kind === "branch" && <GitBranch size={13} />}
                    <span className="truncate">{f.name}</span>
                  </label>
                  {f.branchId && <button aria-label={`Delete ${f.name}`} onClick={() => store.removeBranch(sim.id, f.branchId!)} className="cursor-pointer p-1 text-ink-3 hover:text-ink"><Trash2 size={14} /></button>}
                </li>
              ))}
            </ul>
            <Link href={`/lab?id=${sim.id}`}><Button variant="outline" size="sm" className="mt-4 w-full">Open in Simulation Lab</Button></Link>
          </Section>

          <div className="flex min-w-0 flex-col gap-6">
            {combined && (
              <Section action={seriesNames.length > 1 ? (
                <label className="flex items-center gap-2 text-xs text-ink-3">Compare
                  <select value={seriesIdx} onChange={(e) => setSeriesIdx(Number(e.target.value))} className="h-8 cursor-pointer rounded-full border border-line bg-surface px-3 text-xs text-ink">
                    {seriesNames.map((n, i) => <option key={n} value={i}>{n}</option>)}
                  </select>
                </label>
              ) : null}>
                <VisualView v={combined} />
              </Section>
            )}

            <div className={clsx("grid gap-4", runs.length >= 3 ? "xl:grid-cols-3" : "md:grid-cols-2")}>
              {runs.map(({ f, r }) => (
                <Section key={f.key} eyebrow={f.kind === "branch" ? "Your branch" : "Scenario"} title={f.name}>
                  <p className="text-[13px] leading-relaxed text-ink-2">{r.headline}</p>
                </Section>
              ))}
            </div>

            <Section eyebrow="Outcome differences" title="Side by side">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-[13px]">
                  <thead><tr className="border-b border-line text-ink-3"><th className="py-2 pr-4 font-medium">Result</th>{runs.map(({ f }) => <th key={f.key} className="py-2 pr-4 font-medium">{f.name}</th>)}</tr></thead>
                  <tbody>
                    {(runs[0]?.r.metrics ?? []).map((m) => (
                      <tr key={m.key} className="border-b border-line/60">
                        <td className="py-2 pr-4 text-ink-2">{m.label}</td>
                        {runs.map(({ f, r }) => { const x = r.metrics.find((y) => y.key === m.key); return <td key={f.key} className="num py-2 pr-4 text-ink">{x ? fmt(x.value, x.unit) : "—"}</td>; })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            <div className="grid gap-6 md:grid-cols-2">
              <Section eyebrow="Different assumptions">
                {differ.length ? <ul className="flex flex-col gap-2 text-[13px]">{differ.map((k) => <li key={k}><div className="text-ink-2">{label(k)}</div><div className="num text-ink">{effective.map((e) => show(k, e[k])).join("  ·  ")}</div></li>)}</ul> : <p className="text-[13px] text-ink-3">These futures use the same inputs; they differ only in scenario logic or random seed.</p>}
              </Section>
              <Section eyebrow="Shared assumptions">
                <ul className="flex flex-col gap-1 text-[13px] text-ink-2">{shared.map((k) => <li key={k}>{label(k)}: <span className="num text-ink">{show(k, effective[0]?.[k])}</span></li>)}</ul>
              </Section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Overlay one chosen series of each future's first line chart. */
function combine(items: { name: string; r: SimResult }[], idx: number): Visual | null {
  const first = items[0]?.r.visuals.find((v) => v.kind === "line");
  if (!first || first.kind !== "line") return null;
  if (items.length === 1) return first;
  return {
    kind: "line", title: `${first.title} · ${first.series[idx]?.label ?? ""} — compared`, xLabel: first.xLabel, yLabel: first.yLabel,
    series: items.map(({ name, r }) => {
      const v = r.visuals.find((x) => x.kind === "line" && x.title === first.title);
      const s = v && v.kind === "line" ? v.series[idx] ?? v.series[0] : undefined;
      return { key: name, label: name, points: s ? s.points.map(({ x, y }) => ({ x, y })) : [] };
    }),
  };
}
