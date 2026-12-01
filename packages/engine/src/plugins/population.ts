import type { Inputs, ModelPlugin, SimResult } from "../contracts";
import { hasAny, readQuantities, sig } from "../util";

const MAX_AGE = 320;
const B = 0.085; // Gompertz ageing rate per year (adult human mortality doubles every ~8 years)

/** Gompertz survival S(a) = exp(−(A/B)(e^{Ba} − 1)). */
function survival(A: number, a: number) {
  return Math.exp(-(A / B) * (Math.exp(B * a) - 1));
}
function lifeExpectancy(A: number) {
  let e = 0;
  for (let a = 0; a < MAX_AGE; a++) e += (survival(A, a) + survival(A, a + 1)) / 2;
  return e;
}
/** Find the Gompertz baseline hazard A that yields a target life expectancy (bisection in log space). */
export function solveA(e0: number) {
  let lo = -40, hi = 0; // ln A
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (lifeExpectancy(Math.exp(mid)) > e0) lo = mid; else hi = mid;
  }
  return Math.exp((lo + hi) / 2);
}

export interface CohortRun {
  years: number[];
  total: number[];
  medianAge: number[];
  share65: number[];
  dependency: number[];
  start: number[];
  end: number[];
}

/** Cohort-component projection, one-year age groups, closed population (no migration). */
export function project(p: { pop0: number; tfr: number; e0Now: number; e0Target: number; ramp: number; years: number; fertileExtends: boolean }): CohortRun {
  const A0 = solveA(p.e0Now);
  // Stable starting structure: S(a)·e^{−ra}, r ≈ 0.9 %/yr (roughly today's world growth).
  let pop = Array.from({ length: MAX_AGE }, (_, a) => survival(A0, a) * Math.exp(-0.009 * a));
  const k = p.pop0 / pop.reduce((s, x) => s + x, 0);
  pop = pop.map((x) => x * k);
  const start = pop.slice();
  const out: CohortRun = { years: [], total: [], medianAge: [], share65: [], dependency: [], start, end: [] };
  const record = (t: number) => {
    const total = pop.reduce((s, x) => s + x, 0);
    let acc = 0, med = 0;
    for (let a = 0; a < MAX_AGE; a++) { acc += pop[a]; if (acc >= total / 2) { med = a; break; } }
    const old = pop.slice(65).reduce((s, x) => s + x, 0);
    const work = pop.slice(15, 65).reduce((s, x) => s + x, 0);
    out.years.push(t); out.total.push(total); out.medianAge.push(med); out.share65.push(old / total); out.dependency.push(old / work);
  };
  record(0);
  for (let t = 1; t <= p.years; t++) {
    const e0 = p.e0Now + (p.e0Target - p.e0Now) * Math.min(1, t / Math.max(1, p.ramp));
    const A = solveA(e0);
    const fertEnd = p.fertileExtends ? Math.round(15 + 35 * (e0 / p.e0Now)) : 50;
    const span = fertEnd - 15;
    const women = pop.slice(15, Math.min(MAX_AGE, fertEnd)).reduce((s, x) => s + x, 0) / 2;
    const births = (p.tfr / span) * women;
    const next = new Array(MAX_AGE).fill(0);
    for (let a = MAX_AGE - 2; a >= 0; a--) {
      const q = survival(A, a + 1) / Math.max(survival(A, a), 1e-300);
      next[a + 1] = pop[a] * q;
    }
    next[0] = births;
    pop = next;
    record(t);
  }
  out.end = pop;
  return out;
}

function bins(pop: number[]) {
  const labels: string[] = [];
  const values: number[] = [];
  for (let a = 0; a < 200; a += 10) {
    labels.push(a >= 190 ? "190+" : `${a}–${a + 9}`);
    values.push(pop.slice(a, a >= 190 ? MAX_AGE : a + 10).reduce((s, x) => s + x, 0));
  }
  return { labels, values };
}

export const population: ModelPlugin = {
  id: "society.cohort-population",
  version: "1.0.0",
  title: "Lifespan & population",
  summary: "A cohort-component population model: people are born, age one year at a time and die according to a Gompertz mortality curve fitted to your chosen life expectancy.",
  domains: ["Biology & Human Body", "Humanity & Society", "Economics & Global Finance", "Healthcare & Medical Science"],
  methods: ["population", "system-dynamics"],
  mode: "forecast",
  examples: ["What if humans could live for 200 years?", "What if every family had only one child?"],
  inputs: [
    { kind: "number", key: "e0Target", label: "Life expectancy after the change", min: 30, max: 250, step: 1, default: 200, unit: "years", group: "Change" },
    { kind: "number", key: "ramp", label: "Years until everyone has it", help: "How long the change takes to reach everyone", min: 1, max: 100, step: 1, default: 30, unit: "years", group: "Change" },
    { kind: "number", key: "tfr", label: "Children per woman", min: 0.5, max: 6, step: 0.1, default: 2.2, group: "Population" },
    { kind: "toggle", key: "fertileExtends", label: "Fertile years extend with lifespan", default: false, group: "Population" },
    { kind: "number", key: "pop0", label: "Starting population", min: 0.001, max: 12, step: 0.1, default: 8.1, unit: "billion", group: "Population" },
    { kind: "number", key: "e0Now", label: "Life expectancy today", min: 30, max: 90, step: 1, default: 73, unit: "years", group: "Population" },
    { kind: "number", key: "years", label: "Years to simulate", min: 10, max: 300, step: 10, default: 150, unit: "years", group: "Time" },
  ],
  scenarios: [
    { id: "baseline", role: "baseline", label: "Fertility holds", description: "Families keep having children at today's global rate.", overrides: {} },
    { id: "low", role: "optimistic", label: "Fewer children", description: "People living far longer choose smaller families (1.5 per woman), easing growth.", overrides: { tfr: 1.5 } },
    { id: "high", role: "pessimistic", label: "Baby boom", description: "Fertility rises to 3 per woman alongside longer lives.", overrides: { tfr: 3 } },
    { id: "fertile", role: "unexpected", label: "Longer fertile years", description: "Lifespan extension also extends the years people can have children.", overrides: { fertileExtends: true } },
  ],
  match(q) {
    return Math.min(1, hasAny(q, ["live for", "lifespan", "life expectancy", "longevity", "immortal", "aging", "ageing", "population", "birth rate", "one child", "fertility", "never die", "children per"]) * 0.5);
  },
  extract(q) {
    const inputs: Inputs = {};
    const notes: string[] = [];
    for (const n of readQuantities(q)) {
      if (n.unit?.startsWith("year") && n.value >= 30 && n.value <= 250 && /live|lifespan|life expectancy|age/i.test(q)) {
        inputs.e0Target = n.value; notes.push(`Read a life expectancy of ${n.value} years.`);
      }
    }
    if (/immortal|never die|forever/i.test(q)) { inputs.e0Target = 250; notes.push("Immortality can't be modelled with a mortality curve; using 250 years, the maximum, as a stand-in."); }
    if (/one child|single child/i.test(q)) { inputs.tfr = 1; inputs.e0Target = 73; notes.push("One child per family → 1 child per woman."); }
    return { inputs, notes };
  },
  run(inputs, ctx): SimResult {
    const p = {
      pop0: inputs.pop0 as number, tfr: inputs.tfr as number, e0Now: inputs.e0Now as number, e0Target: inputs.e0Target as number,
      ramp: inputs.ramp as number, years: inputs.years as number, fertileExtends: inputs.fertileExtends as boolean,
    };
    const r = project(p);
    const ref = project({ ...p, e0Target: p.e0Now });
    const last = r.total.length - 1;
    const step = Math.max(1, Math.round(p.years / 60));
    const pick = (arr: number[]) => r.years.filter((_, i) => i % step === 0 || i === last).map((t) => ({ x: t, y: sig(arr[t], 4) }));
    const pickRef = (arr: number[]) => ref.years.filter((_, i) => i % step === 0 || i === last).map((t) => ({ x: t, y: sig(arr[t], 4) }));
    const s = bins(r.start), e = bins(r.end);
    const peak = Math.max(...r.total);
    const growth = r.total[last] / r.total[0];
    const longer = p.e0Target > p.e0Now;

    return {
      pluginId: this.id, pluginVersion: this.version, scenarioId: ctx.scenarioId, inputs, seed: ctx.seed,
      headline: `If life expectancy moves from ${p.e0Now} to ${p.e0Target} years over ${p.ramp} years, with ${p.tfr} children per woman, the population goes from ${sig(p.pop0)} to ${sig(r.total[last])} billion after ${p.years} years (vs ${sig(ref.total[last])} billion with no change). The median age becomes ${r.medianAge[last]}, and there are ${sig(r.dependency[last], 2)} people over 65 for every working-age person.`,
      metrics: [
        { key: "popEnd", label: `Population after ${p.years} years`, value: sig(r.total[last]), baseline: sig(ref.total[last]), unit: "billion", evidence: "model", trace: { formula: "P(t+1) = Σ P(a,t)·S(a+1)/S(a) + births", values: { tfr: p.tfr, e0: p.e0Target } } },
        { key: "peak", label: "Peak population", value: sig(peak), unit: "billion", evidence: "model", trace: { formula: "max over t of P(t)" } },
        { key: "median", label: "Median age at the end", value: r.medianAge[last], baseline: ref.medianAge[last], unit: "years", evidence: "model", trace: { formula: "age at which cumulative population reaches 50%" } },
        { key: "old", label: "Share aged 65+", value: `${Math.round(r.share65[last] * 100)}%`, baseline: `${Math.round(ref.share65[last] * 100)}%`, evidence: "model", trace: { formula: "P(65+) ÷ P(total)" } },
        { key: "dep", label: "People 65+ per working-age person", value: sig(r.dependency[last], 2), baseline: sig(ref.dependency[last], 2), evidence: "model", trace: { formula: "P(65+) ÷ P(15–64)" } },
        { key: "births", label: "Births needed to replace each generation", value: "≈ 2.1 per woman", evidence: "established", trace: { formula: "replacement fertility (for low child mortality)" } },
      ],
      visuals: [
        {
          kind: "line", title: "World population", xLabel: "Years from now", yLabel: "billion",
          series: [
            { key: "with", label: `Life expectancy → ${p.e0Target}`, unit: "billion", points: pick(r.total) },
            { key: "ref", label: "No change", unit: "billion", points: pickRef(ref.total) },
          ],
        },
        {
          kind: "pyramid", title: `Age structure: today vs in ${p.years} years`, groups: s.labels,
          left: { label: "Today", values: s.values.map((v) => sig(v, 3)) },
          right: { label: `Year ${p.years}`, values: e.values.map((v) => sig(v, 3)) },
          unit: "billion", note: "Both sexes combined, 10-year age groups.",
        },
        {
          kind: "line", title: "Median age", xLabel: "Years from now", yLabel: "years",
          series: [
            { key: "med", label: "With the change", points: pick(r.medianAge) },
            { key: "medref", label: "No change", points: pickRef(ref.medianAge) },
          ],
        },
      ],
      consequences: [
        { id: "deaths", horizon: "immediate", order: "direct", evidence: "model", title: longer ? "Far fewer deaths each year" : "More deaths each year", detail: `Mortality at every age changes so that average lifespan moves toward ${p.e0Target} years. Births continue as before, so the population ${longer ? "starts growing faster" : "shrinks"}.` },
        { id: "grow", horizon: "short", order: "direct", evidence: "model", title: growth > 1.05 ? "Population keeps climbing" : growth < 0.95 ? "Population shrinks" : "Population levels off", detail: `By year ${p.years} the model reaches ${sig(r.total[last])} billion people (peak ${sig(peak)} billion).` },
        { id: "age", horizon: "medium", order: "direct", evidence: "model", title: "Society gets much older", detail: `The median person is ${r.medianAge[last]} years old. ${Math.round(r.share65[last] * 100)}% of people are over 65, compared with ${Math.round(ref.share65[last] * 100)}% without the change.` },
        { id: "pension", horizon: "medium", order: "indirect", evidence: "evidence", title: "Retirement and pensions break as designed today", detail: `Pension systems assume a few years of retirement. With ${sig(r.dependency[last], 2)} people over 65 per working-age adult, either retirement ages rise a lot or each worker supports far more retirees.` },
        { id: "resources", horizon: "long", order: "cascade", evidence: "speculative", title: "Pressure on food, housing and energy", detail: "More people alive at once means more demand for land, food and energy — unless fertility falls, which is historically what happens as societies age and grow richer." },
        { id: "careers", horizon: "long", order: "unintended", evidence: "speculative", title: "Careers, marriage and inheritance change shape", detail: "A 200-year life might hold several careers and relationships; wealth could stay concentrated in older generations far longer." },
      ],
      unchanged: ["The number of children each woman has (unless you change it)", "The age range when people can have children (unless you switch it on)", "No migration — the world is one closed population"],
      graph: {
        root: "life",
        nodes: [
          { id: "life", label: `Lifespan → ${p.e0Target}`, direction: longer ? 1 : -1 },
          { id: "pop", label: "Population size", direction: longer ? 1 : -1, whatIf: "What if the world population doubled?" },
          { id: "age", label: "Median age", direction: longer ? 1 : -1 },
          { id: "pension", label: "Pension costs", direction: longer ? 1 : -1, whatIf: "What if the retirement age was 100?" },
          { id: "work", label: "Working years", direction: longer ? 1 : -1 },
          { id: "food", label: "Food & housing demand", direction: longer ? 1 : -1, whatIf: "What if food production had to double?" },
          { id: "fert", label: "Desire for children", direction: longer ? -1 : 1 },
          { id: "wealth", label: "Wealth concentration", direction: longer ? 1 : 0 },
          { id: "health", label: "Healthcare demand", direction: 1 },
        ],
        edges: [
          { from: "life", to: "pop", strength: "established" },
          { from: "life", to: "age", strength: "established" },
          { from: "age", to: "pension", strength: "established" },
          { from: "age", to: "health", strength: "likely" },
          { from: "life", to: "work", strength: "likely" },
          { from: "pop", to: "food", strength: "established" },
          { from: "age", to: "fert", strength: "likely", note: "Ageing, richer societies tend to have fewer children" },
          { from: "fert", to: "pop", strength: "likely" },
          { from: "life", to: "wealth", strength: "speculative" },
        ],
      },
      insights: [
        { kind: "hidden-variable", title: "Fertility, not lifespan, decides long-run growth", detail: `Longer lives give a one-off boost while fewer people die. After that, growth depends on children per woman. At ${p.tfr} the population ${p.tfr > 2.1 ? "keeps growing" : "eventually shrinks"} whatever the lifespan.` },
        { kind: "assumption", title: "Do people stay fertile longer too?", detail: "If the fertile window grows with lifespan, each woman has her children over many more years — try the “Longer fertile years” scenario to see the difference." },
        { kind: "trade-off", title: "Healthy years vs. old years", detail: "This model doesn't say whether the extra years are healthy. If they are, people can work longer and the pension problem shrinks; if not, healthcare demand explodes." },
        { kind: "dependency", title: "The change takes time to reach everyone", detail: `Here it takes ${p.ramp} years. Unequal access would create a split population — a social effect this model doesn't capture.` },
      ],
      assumptions: [
        { text: "Mortality follows a Gompertz curve (risk of death doubles about every 8 years of adult age); lifespan change lowers that risk at every age.", evidence: "evidence", source: "Gompertz (1825)" },
        { text: "No migration; one combined world population; half of people are women.", evidence: "conditional" },
        { text: "Children are born to women aged 15–49 at a constant rate unless “fertile years extend” is on.", evidence: "conditional" },
        { text: "Starting age structure is a stable population growing ~0.9%/yr — close to but not the real 2025 pyramid.", evidence: "model" },
      ],
      limitations: this.limitations,
      sources: [
        { label: "Gompertz law of mortality", citation: "Gompertz, B. (1825). On the nature of the function expressive of the law of human mortality. Phil. Trans. R. Soc. 115:513–583.", year: 1825 },
        { label: "Cohort-component method", citation: "Preston, Heuveline & Guillot (2001). Demography: Measuring and Modeling Population Processes. Blackwell.", year: 2001 },
        { label: "World population 2024 (~8.1 bn)", citation: "UN DESA, World Population Prospects 2024.", url: "https://population.un.org/wpp/", year: 2024 },
      ],
      warnings: [],
    };
  },
  limitations: ["Fertility is held fixed; in reality it responds to longevity, wealth and policy.", "No regional detail, migration or sex-specific mortality.", "Infant and child mortality aren't modelled separately."],
};
