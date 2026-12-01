import type { Inputs, ModelPlugin, SimResult } from "../contracts";
import { hasAny, normal, quantile, readQuantities, rng, sig } from "../util";

const RUNS = 2000;

export interface StartupParams {
  capital: number; price: number; margin: number; fixed: number; initial: number;
  growth: number; volatility: number; churn: number; months: number;
}

/** Monte Carlo cash-flow model. Each run draws a monthly growth rate from N(growth, volatility). */
export function simulateStartup(p: StartupParams, seed: number) {
  const r = rng(seed);
  const cash: number[][] = Array.from({ length: p.months + 1 }, () => []);
  const alive = new Array(p.months + 1).fill(0);
  const breakEven: number[] = [];
  const finals: number[] = [];
  for (let run = 0; run < RUNS; run++) {
    let c = p.capital;
    let cust = p.initial;
    let dead = false;
    let be = -1;
    cash[0].push(c); alive[0]++;
    for (let m = 1; m <= p.months; m++) {
      if (!dead) {
        const g = Math.max(-0.5, p.growth / 100 + (p.volatility / 100) * normal(r));
        cust = Math.max(0, cust * (1 + g) - cust * (p.churn / 100));
        const gross = cust * p.price * (p.margin / 100);
        c += gross - p.fixed;
        if (be < 0 && gross >= p.fixed) be = m;
        if (c < 0) { dead = true; c = 0; }
      }
      cash[m].push(c);
      if (!dead) alive[m]++;
    }
    if (be > 0) breakEven.push(be);
    finals.push(dead ? 0 : c);
  }
  const bands = cash.map((arr) => { const s = arr.slice().sort((a, b) => a - b); return { p10: quantile(s, 0.1), p50: quantile(s, 0.5), p90: quantile(s, 0.9) }; });
  breakEven.sort((a, b) => a - b);
  return { bands, survival: alive.map((a) => a / RUNS), breakEven, finals, runs: RUNS };
}

/** Percent that never shows a misleading "0%" or "100%" for rare outcomes. */
function pct(x: number) {
  if (x > 0 && x < 0.005) return "<1%";
  if (x < 1 && x > 0.995) return ">99%";
  return `${Math.round(x * 100)}%`;
}

function inr(n: number) {
  const a = Math.abs(n);
  const s = a >= 1e7 ? `${sig(a / 1e7)} crore` : a >= 1e5 ? `${sig(a / 1e5)} lakh` : Math.round(a).toLocaleString("en-IN");
  return `${n < 0 ? "−" : ""}₹${s}`;
}

export const startup: ModelPlugin = {
  id: "business.startup-montecarlo",
  version: "1.0.0",
  title: "Starting a business",
  summary: "A Monte Carlo cash-flow model: 2,000 possible futures for your business, each with its own month-by-month customer growth, to show how likely it is to run out of money.",
  domains: ["Business & Entrepreneurship", "Economics & Global Finance", "Personal Life & Decisions"],
  methods: ["monte-carlo", "economic"],
  mode: "decision",
  examples: ["What if I started a company with ₹1 lakh?", "What if I opened a café with ₹10 lakh?"],
  inputs: [
    { kind: "number", key: "capital", label: "Starting money", min: 10_000, max: 100_000_000, step: 10_000, default: 100_000, unit: "₹", log: true, group: "Money" },
    { kind: "number", key: "fixed", label: "Monthly fixed costs", help: "Rent, salaries, tools", min: 0, max: 5_000_000, step: 1_000, default: 8_000, unit: "₹/month", group: "Money" },
    { kind: "number", key: "price", label: "Revenue per customer", min: 10, max: 100_000, step: 10, default: 500, unit: "₹/month", group: "Customers" },
    { kind: "number", key: "margin", label: "Gross margin", help: "Share of revenue left after direct costs", min: 5, max: 95, step: 1, default: 60, unit: "%", group: "Customers" },
    { kind: "number", key: "initial", label: "Customers in month 1", min: 1, max: 10_000, step: 1, default: 20, group: "Customers" },
    { kind: "number", key: "growth", label: "Average monthly growth", min: -10, max: 50, step: 0.5, default: 10, unit: "%", group: "Growth" },
    { kind: "number", key: "volatility", label: "Growth uncertainty", help: "How much growth varies month to month", min: 0, max: 50, step: 1, default: 15, unit: "% pts", group: "Growth" },
    { kind: "number", key: "churn", label: "Customers lost per month", min: 0, max: 30, step: 0.5, default: 4, unit: "%", group: "Growth" },
    { kind: "number", key: "months", label: "Months to simulate", min: 6, max: 60, step: 1, default: 36, unit: "months", group: "Time" },
  ],
  scenarios: [
    { id: "baseline", role: "baseline", label: "Your plan", description: "The numbers as you set them.", overrides: {} },
    { id: "fast", role: "optimistic", label: "Strong demand", description: "Growth averages 20% a month and fewer customers leave.", overrides: { growth: 20, churn: 3 } },
    { id: "slow", role: "pessimistic", label: "Slow traction", description: "Growth averages 5% a month and more customers leave.", overrides: { growth: 5, churn: 8 } },
    { id: "lean", role: "alternative", label: "Run leaner", description: "Halve fixed costs — e.g. work from home and skip early hires.", overrides: {} },
    { id: "price", role: "unexpected", label: "Charge double", description: "Double the price; growth slows a bit because fewer people buy.", overrides: {} },
  ],
  match(q) {
    return Math.min(1, hasAny(q, ["company", "startup", "start-up", "business", "café", "cafe", "shop", "restaurant", "store", "launch a product", "side hustle", "agency", "saas", "revenue", "customers"]) * 0.5);
  },
  extract(q) {
    const inputs: Inputs = {};
    const notes: string[] = [];
    const money = readQuantities(q).find((n) => n.unit === "currency" || /lakh|crore|lac/i.test(n.raw));
    if (money) { inputs.capital = money.value; notes.push(`Read starting money ${inr(money.value)}.`); }
    if (/café|cafe|restaurant|bakery/i.test(q)) { Object.assign(inputs, { price: 250, margin: 65, initial: 150, growth: 6, volatility: 10, churn: 10, fixed: 60_000 }); notes.push("A café: repeat visitors at ~₹250 a month each, higher rent."); }
    return { inputs, notes };
  },
  run(inputs, ctx): SimResult {
    const p = { ...(inputs as unknown as StartupParams) };
    if (ctx.scenarioId === "lean") p.fixed = p.fixed / 2;
    if (ctx.scenarioId === "price") { p.price *= 2; p.growth = p.growth * 0.7; }
    const s = simulateStartup(p, ctx.seed);
    const last = p.months;
    const surv = s.survival[last];
    const beShare = s.breakEven.length / s.runs;
    // Only report a "typical" break-even month when at least 1 in 20 futures reaches it.
    const beMed = beShare >= 0.05 ? quantile(s.breakEven, 0.5) : NaN;
    const runwayNoRevenue = p.fixed > 0 ? p.capital / p.fixed : Infinity;
    const firstDeath = s.survival.findIndex((x) => x < 0.9);

    const alive = s.finals.filter((x) => x > 0).sort((a, b) => a - b);
    const hist: { x0: number; x1: number; count: number }[] = [];
    if (alive.length) {
      const lo = alive[0], hi = quantile(alive, 0.98);
      const n = 14, w = (hi - lo) / n || 1;
      for (let i = 0; i < n; i++) hist.push({ x0: lo + i * w, x1: lo + (i + 1) * w, count: 0 });
      for (const v of alive) { const i = Math.min(n - 1, Math.floor((v - lo) / w)); hist[i].count++; }
    }

    return {
      pluginId: this.id, pluginVersion: this.version, scenarioId: ctx.scenarioId, inputs: { ...inputs, ...(ctx.scenarioId === "lean" ? { fixed: p.fixed } : {}), ...(ctx.scenarioId === "price" ? { price: p.price, growth: p.growth } : {}) }, seed: ctx.seed,
      headline: `Starting with ${inr(p.capital)} and ${inr(p.fixed)} a month in fixed costs, the business is still solvent after ${last} months in ${pct(surv)} of 2,000 simulated futures. ${Number.isFinite(beMed) ? `When it breaks even, that usually happens around month ${Math.round(beMed)}.` : `Monthly earnings cover costs in only ${pct(beShare)} of them.`} With no revenue at all, the money would last ${Number.isFinite(runwayNoRevenue) ? `${sig(runwayNoRevenue, 2)} months` : "indefinitely"}.`,
      metrics: [
        { key: "survival", label: `Still solvent after ${last} months`, value: pct(surv), unit: "of futures", evidence: "model", trace: { formula: "share of 2,000 runs with cash ≥ 0 at every month", values: { seed: ctx.seed } } },
        { key: "be", label: "Typical break-even month", value: Number.isFinite(beMed) ? Math.round(beMed) : "Rarely reached", evidence: "model", trace: { formula: "median first month where customers × price × margin ≥ fixed costs" } },
        { key: "beShare", label: "Futures that ever break even", value: pct(beShare), evidence: "model", trace: { formula: "runs reaching break-even ÷ 2,000" } },
        { key: "runway", label: "Runway with zero revenue", value: Number.isFinite(runwayNoRevenue) ? sig(runwayNoRevenue, 2) : "∞", unit: "months", evidence: "established", trace: { formula: "capital ÷ fixed costs", values: { capital: p.capital, fixed: p.fixed } } },
        { key: "p50", label: `Typical cash at month ${last}`, value: inr(s.bands[last].p50), evidence: "model", trace: { formula: "50th percentile of cash across runs (failed runs count as ₹0)" } },
        { key: "p90", label: `Cash in a lucky future (top 10%)`, value: inr(s.bands[last].p90), evidence: "model", trace: { formula: "90th percentile of cash across runs" } },
        { key: "need", label: "Customers needed to cover costs", value: Math.ceil(p.fixed / (p.price * (p.margin / 100))), evidence: "established", trace: { formula: "fixed ÷ (price × margin)", values: { fixed: p.fixed, price: p.price, margin: `${p.margin}%` } } },
      ],
      visuals: [
        {
          kind: "line", title: "Cash in the bank", xLabel: "Month", yLabel: "₹", band: true,
          series: [{ key: "cash", label: "Typical (median)", unit: "₹", points: s.bands.map((b, m) => ({ x: m, y: Math.round(b.p50), lo: Math.round(b.p10), hi: Math.round(b.p90) })) }],
          note: "Shaded band: 80% of futures fall inside it (10th–90th percentile).",
        },
        {
          kind: "line", title: "Chance the business is still running", xLabel: "Month", yLabel: "%",
          series: [{ key: "surv", label: "Still solvent", unit: "%", points: s.survival.map((v, m) => ({ x: m, y: Math.round(v * 1000) / 10 })) }],
        },
        ...(hist.length ? [{ kind: "histogram" as const, title: `Cash at month ${last} in futures that survived`, bins: hist.map((h) => ({ ...h, x0: Math.round(h.x0), x1: Math.round(h.x1) })), unit: "₹" }] : []),
      ],
      consequences: [
        { id: "burn", horizon: "immediate", order: "direct", evidence: "established", title: "The clock starts", detail: `Every month costs ${inr(p.fixed)} before any sales. You need ${Math.ceil(p.fixed / (p.price * (p.margin / 100)))} paying customers to cover that.` },
        { id: "risk", horizon: "short", order: "direct", evidence: "model", title: firstDeath > 0 ? `First failures appear around month ${firstDeath}` : "Early months are survivable", detail: firstDeath > 0 ? `By month ${firstDeath}, 1 in 10 simulated futures has already run out of money.` : "Fewer than 1 in 10 futures fail in the period simulated." },
        { id: "be", horizon: "medium", order: "direct", evidence: "model", title: Number.isFinite(beMed) ? `Break-even around month ${Math.round(beMed)}` : "Break-even is rarely reached", detail: `${pct(beShare)} of futures ever earn enough each month to cover costs.` },
        { id: "life", horizon: "medium", order: "indirect", evidence: "speculative", title: "Your own income and time", detail: "Fixed costs here don't include a salary for you. Months without pay affect savings, stress and family — worth planning for separately." },
        { id: "scale", horizon: "long", order: "cascade", evidence: "speculative", title: "Success creates new costs", detail: "If growth continues, you'll need to hire, raise prices or invest — fixed costs rarely stay flat as a business grows." },
      ],
      unchanged: ["Your fixed costs stay flat for the whole period", "Price and margin don't change", "No loans, investment or taxes"],
      graph: {
        root: "start",
        nodes: [
          { id: "start", label: `Start with ${inr(p.capital)}`, direction: 0 },
          { id: "runway", label: "Runway", direction: 1 },
          { id: "cust", label: "Customer growth", direction: 0, whatIf: "What if my customers doubled every month?" },
          { id: "price", label: "Price", direction: 0, whatIf: "What if I doubled my prices?" },
          { id: "churn", label: "Customers leaving", direction: 0 },
          { id: "rev", label: "Revenue", direction: 1 },
          { id: "hire", label: "Hiring", direction: 1, whatIf: "What if I hired my first employee?" },
          { id: "stress", label: "Personal finances", direction: -1, whatIf: "What if I quit my job for my business?" },
        ],
        edges: [
          { from: "start", to: "runway", strength: "established" },
          { from: "cust", to: "rev", strength: "established" },
          { from: "price", to: "rev", strength: "established" },
          { from: "price", to: "cust", strength: "likely", note: "Higher prices usually slow growth" },
          { from: "churn", to: "cust", strength: "established" },
          { from: "rev", to: "runway", strength: "established" },
          { from: "rev", to: "hire", strength: "likely" },
          { from: "runway", to: "stress", strength: "speculative" },
        ],
      },
      insights: [
        { kind: "failure-point", title: "Churn quietly caps your size", detail: `Losing ${p.churn}% of customers a month means growth must beat ${p.churn}% just to stand still.` },
        { kind: "hidden-variable", title: "Your growth guess drives everything", detail: "Small changes in average growth swing survival far more than doubling your starting money. Try the scenarios to feel how sensitive it is." },
        { kind: "trade-off", title: "Lean costs vs. speed", detail: "Halving fixed costs (“Run leaner”) usually buys more survival than extra capital — but may slow you down in practice." },
        { kind: "assumption", title: "You aren't paying yourself", detail: "The model has no founder salary. If you need income from the business, add it to fixed costs." },
      ],
      assumptions: [
        { text: "Monthly growth is random each month, drawn from a normal distribution with the average and spread you set.", evidence: "model" },
        { text: "A business that runs out of cash stops (no extra loans or investment).", evidence: "conditional" },
        { text: "All the default numbers are illustrative — replace them with your own.", evidence: "conditional" },
      ],
      limitations: this.limitations,
      sources: [{ label: "Monte Carlo method", citation: "Metropolis & Ulam (1949). The Monte Carlo Method. J. Am. Stat. Assoc. 44(247):335–341.", year: 1949 }],
      warnings: ["Financial projections are uncertain. This is an exploration of your own assumptions, not financial advice."],
    };
  },
  limitations: ["No taxes, loans, seasonality or competitor response.", "Growth is independent month to month (no momentum).", "Not financial advice."],
};
