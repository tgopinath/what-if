import type { Inputs, ModelPlugin, SimResult } from "../contracts";
import { hasAny, normal, quantile, rng, sig } from "../util";

const RUNS = 1500;

export interface PathParams { label: string; start: number; growth: number; gapMonths: number; failChance: number; fallback: number }

/** Monte Carlo of yearly income along one life path. A path can fail once (in its first 3 years) and fall back. */
export function simulatePath(p: PathParams, years: number, seed: number) {
  const r = rng(seed);
  const cum: number[][] = Array.from({ length: years + 1 }, () => []);
  const income: number[][] = Array.from({ length: years + 1 }, () => []);
  let failures = 0;
  for (let i = 0; i < RUNS; i++) {
    let inc = p.start;
    let total = 0;
    const failYear = r() < p.failChance / 100 ? 1 + Math.floor(r() * 3) : -1;
    if (failYear > 0) failures++;
    cum[0].push(0); income[0].push(0);
    for (let y = 1; y <= years; y++) {
      if (y === failYear) inc = p.fallback;
      else if (y > 1) inc = inc * (1 + (failYear > 0 && y > failYear ? 0.05 : p.growth / 100) + 0.04 * normal(r));
      const paidMonths = y === 1 ? Math.max(0, 12 - p.gapMonths) : 12;
      const earned = Math.max(0, inc) * (paidMonths / 12);
      total += earned;
      cum[y].push(total); income[y].push(earned);
    }
  }
  const band = (arr: number[][]) => arr.map((a) => { const s = a.slice().sort((x, y) => x - y); return { p10: quantile(s, 0.1), p50: quantile(s, 0.5), p90: quantile(s, 0.9) }; });
  return { cum: band(cum), income: band(income), failShare: failures / RUNS };
}

export const career: ModelPlugin = {
  id: "personal.career-paths",
  version: "1.0.0",
  title: "Comparing life paths",
  summary: "Compares up to three career paths over time with a Monte Carlo income model: yearly raises vary, and a risky path can fail and fall back to a regular job.",
  domains: ["Personal Life & Decisions", "Education & Knowledge", "Economics & Global Finance"],
  methods: ["monte-carlo", "decision-tree", "scenario"],
  mode: "comparison",
  examples: ["What if I chose a different career?", "What if I moved to Japan for work?", "What if I quit my job to start a business?"],
  inputs: [
    { kind: "number", key: "aStart", label: "A · Stay: income now", min: 0, max: 200, step: 0.5, default: 12, unit: "₹ lakh/yr", group: "Path A — stay" },
    { kind: "number", key: "aGrowth", label: "A · Yearly raise", min: -5, max: 30, step: 0.5, default: 7, unit: "%", group: "Path A — stay" },
    { kind: "number", key: "bStart", label: "B · Switch: starting income", min: 0, max: 200, step: 0.5, default: 8, unit: "₹ lakh/yr", group: "Path B — switch field" },
    { kind: "number", key: "bGrowth", label: "B · Yearly raise", min: -5, max: 40, step: 0.5, default: 14, unit: "%", group: "Path B — switch field" },
    { kind: "number", key: "bGap", label: "B · Months retraining", min: 0, max: 24, step: 1, default: 6, unit: "months", group: "Path B — switch field" },
    { kind: "number", key: "bFail", label: "B · Chance it doesn't work out", min: 0, max: 90, step: 1, default: 20, unit: "%", group: "Path B — switch field" },
    { kind: "number", key: "cStart", label: "C · Own business: first-year income", min: 0, max: 200, step: 0.5, default: 4, unit: "₹ lakh/yr", group: "Path C — start a business" },
    { kind: "number", key: "cGrowth", label: "C · Yearly growth if it works", min: 0, max: 80, step: 1, default: 35, unit: "%", group: "Path C — start a business" },
    { kind: "number", key: "cFail", label: "C · Chance the business fails", min: 0, max: 95, step: 1, default: 55, unit: "%", group: "Path C — start a business" },
    { kind: "number", key: "years", label: "Years to compare", min: 3, max: 30, step: 1, default: 10, unit: "years", group: "Time" },
  ],
  scenarios: [
    { id: "baseline", role: "baseline", label: "Your estimates", description: "The three paths as you described them.", overrides: {} },
    { id: "downturn", role: "pessimistic", label: "Economic downturn", description: "Raises shrink everywhere and risky paths fail more often.", overrides: {} },
    { id: "boom", role: "optimistic", label: "Hot job market", description: "The new field is in demand: faster raises, lower failure risk.", overrides: {} },
  ],
  match(q) {
    return Math.min(1, hasAny(q, ["career", "my job", "quit", "switch to", "become a", "profession", "move to", "moved to", "degree", "study abroad", "different path", "should i"]) * 0.45 + (/\bI\b/.test(q) ? 0.1 : 0));
  },
  extract(q) {
    const inputs: Inputs = {};
    const notes: string[] = [];
    if (/software|developer|programming|coding/i.test(q)) { inputs.bStart = 7; inputs.bGrowth = 15; notes.push("Path B set up as a switch into software development."); }
    if (/japan|abroad|another country|move to/i.test(q)) { inputs.bStart = 18; inputs.bGrowth = 6; inputs.bGap = 4; inputs.bFail = 25; notes.push("Path B set up as moving abroad: higher income, slower raises, higher cost of living not included."); }
    return { inputs, notes };
  },
  run(inputs, ctx): SimResult {
    const i = inputs as Record<string, number>;
    const years = i.years;
    const mod = ctx.scenarioId === "downturn" ? { g: -4, f: 15 } : ctx.scenarioId === "boom" ? { g: 3, f: -10 } : { g: 0, f: 0 };
    const clampF = (x: number) => Math.min(95, Math.max(0, x + mod.f));
    const A: PathParams = { label: "A · Stay", start: i.aStart, growth: i.aGrowth + mod.g / 2, gapMonths: 0, failChance: 0, fallback: i.aStart };
    const Bp: PathParams = { label: "B · Switch field", start: i.bStart, growth: i.bGrowth + mod.g, gapMonths: i.bGap, failChance: clampF(i.bFail), fallback: i.aStart * 0.9 };
    const Cp: PathParams = { label: "C · Own business", start: i.cStart, growth: i.cGrowth + mod.g * 2, gapMonths: 0, failChance: clampF(i.cFail), fallback: i.aStart * 0.85 };
    const paths = [A, Bp, Cp].map((p, k) => ({ p, s: simulatePath(p, years, ctx.seed + k * 7919) }));
    const endMed = paths.map(({ s }) => s.cum[years].p50);
    const best = endMed.indexOf(Math.max(...endMed));
    const crossover = (k: number) => { const idx = paths[k].s.cum.findIndex((b, y) => y > 0 && b.p50 > paths[0].s.cum[y].p50); return idx > 0 ? idx : undefined; };
    const xB = crossover(1), xC = crossover(2);
    const L = (n: number) => `₹${sig(n, 3)} lakh`;

    return {
      pluginId: this.id, pluginVersion: this.version, scenarioId: ctx.scenarioId, inputs, seed: ctx.seed,
      headline: `Over ${years} years, the typical total earnings are ${L(endMed[0])} if you stay, ${L(endMed[1])} if you switch field and ${L(endMed[2])} if you start a business. ${paths[best].p.label.slice(4)} comes out ahead on money alone${best === 2 ? ", but with by far the widest spread of outcomes" : ""}. Money is only one part of this decision.`,
      metrics: [
        ...paths.map(({ p, s }, k) => ({ key: `cum${k}`, label: `${p.label}: typical ${years}-year earnings`, value: L(s.cum[years].p50), evidence: "model" as const, trace: { formula: "median over 1,500 runs of Σ yearly income", values: { start: p.start, raise: `${sig(p.growth, 3)}%`, fail: `${p.failChance}%` } } })),
        { key: "spreadC", label: "C · Range of outcomes (10th–90th pct.)", value: `${L(paths[2].s.cum[years].p10)} – ${L(paths[2].s.cum[years].p90)}`, evidence: "model", trace: { formula: "10th and 90th percentile of cumulative earnings" } },
        { key: "xB", label: "B overtakes A (typical case)", value: xB ? `Year ${xB}` : "Not within period", evidence: "model", trace: { formula: "first year median cumulative B > median cumulative A" } },
        { key: "xC", label: "C overtakes A (typical case)", value: xC ? `Year ${xC}` : "Not within period", evidence: "model", trace: { formula: "first year median cumulative C > median cumulative A" } },
      ],
      visuals: [
        {
          kind: "line", title: "Total earned so far (typical case)", xLabel: "Years from now", yLabel: "₹ lakh", band: true,
          series: paths.map(({ p, s }, k) => ({ key: `p${k}`, label: p.label, unit: "₹ lakh", points: s.cum.map((b, y) => ({ x: y, y: sig(b.p50, 4), lo: sig(b.p10, 4), hi: sig(b.p90, 4) })) })),
          note: "Lines: median of 1,500 simulated futures per path. Bands: 10th–90th percentile.",
        },
        {
          kind: "bar", title: `Yearly income in year ${years}`, categories: ["Unlucky (10th pct.)", "Typical", "Lucky (90th pct.)"], unit: "₹ lakh/yr",
          series: paths.map(({ p, s }, k) => ({ key: `p${k}`, label: p.label, values: [sig(s.income[years].p10, 3), sig(s.income[years].p50, 3), sig(s.income[years].p90, 3)] })),
        },
      ],
      consequences: [
        { id: "drop", horizon: "immediate", order: "direct", evidence: "conditional", title: "A switch usually starts with a dip", detail: `Path B starts at ${L(i.bStart)} a year after ${i.bGap} months of retraining; path C at ${L(i.cStart)}.` },
        { id: "risk", horizon: "short", order: "direct", evidence: "model", title: "Risk shows up in the first three years", detail: `In this model, ${Math.round(paths[1].s.failShare * 100)}% of B futures and ${Math.round(paths[2].s.failShare * 100)}% of C futures fall back to a regular job.` },
        { id: "cross", horizon: "medium", order: "direct", evidence: "model", title: xB || xC ? "The new paths can catch up" : "Staying stays ahead on money", detail: xB || xC ? `${xB ? `B catches up with A in year ${xB}. ` : ""}${xC ? `C catches up in year ${xC}.` : ""}` : "Within this period, neither switch catches up in the typical case." },
        { id: "life", horizon: "medium", order: "indirect", evidence: "speculative", title: "Skills, network and identity change", detail: "A new path builds different skills and relationships. These are hard to model but often matter more than the income difference." },
        { id: "regret", horizon: "long", order: "unintended", evidence: "speculative", title: "Options open and close", detail: "Some paths are easy to return from (a career switch), others less so (savings spent on a business). Reversibility is worth weighing." },
      ],
      unchanged: ["Cost of living and taxes", "Your savings and investment returns", "Family and health circumstances"],
      graph: {
        root: "choice",
        nodes: [
          { id: "choice", label: "Your choice", direction: 0 },
          { id: "income", label: "Income", direction: 0 },
          { id: "skills", label: "Skills", direction: 1, whatIf: "What if I learned a completely new skill?" },
          { id: "risk", label: "Financial risk", direction: 1 },
          { id: "time", label: "Free time", direction: 0, whatIf: "What if everyone worked only four hours per day?" },
          { id: "savings", label: "Savings", direction: 0 },
          { id: "family", label: "Family life", direction: 0 },
          { id: "network", label: "Network", direction: 1 },
        ],
        edges: [
          { from: "choice", to: "income", strength: "established" },
          { from: "choice", to: "skills", strength: "established" },
          { from: "choice", to: "risk", strength: "likely" },
          { from: "income", to: "savings", strength: "established" },
          { from: "risk", to: "savings", strength: "likely" },
          { from: "choice", to: "time", strength: "speculative" },
          { from: "time", to: "family", strength: "speculative" },
          { from: "skills", to: "network", strength: "likely" },
          { from: "network", to: "income", strength: "speculative" },
        ],
      },
      insights: [
        { kind: "assumption", title: "These are your guesses, not predictions about you", detail: "The model can't know how any one person's career will go. It shows what your own estimates imply, and how sensitive the result is to them." },
        { kind: "hidden-variable", title: "The fallback matters as much as the dream", detail: "What you'd earn if the switch fails (set at 85–90% of today's income) quietly protects the downside of B and C." },
        { kind: "trade-off", title: "Typical vs. lucky outcomes", detail: "A business often has a lower typical outcome but a much higher lucky one. Which you weigh more is a personal choice." },
        { kind: "dependency", title: "Timing in life", detail: "The first two years cost the most. Savings, dependants and loans decide whether you can absorb them." },
      ],
      assumptions: [
        { text: "Every income figure is an estimate you control. Defaults are illustrative.", evidence: "conditional" },
        { text: "Yearly raises vary randomly by about ±4 percentage points.", evidence: "model" },
        { text: "A failed path falls back to 85–90% of today's income, then grows 5% a year.", evidence: "conditional" },
      ],
      limitations: this.limitations,
      sources: [],
      warnings: ["This compares your own assumptions. It can't predict an individual's career, and it isn't financial advice."],
    };
  },
  limitations: ["Money only — satisfaction, health and relationships are discussed, not modelled.", "No taxes, inflation or cost of living.", "Failure can happen only once, in the first three years."],
};
