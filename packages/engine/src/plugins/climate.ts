import type { Inputs, ModelPlugin, SimResult } from "../contracts";
import { hasAny, readQuantities, sig } from "../util";

const F2X = 5.35 * Math.log(2); // W/m² for doubled CO₂ (Myhre et al. 1998)

/**
 * Two-layer energy-balance model (Held et al. 2010):
 *   C  dT/dt  = F − λT − γ(T − T_d)
 *   C_d dT_d/dt = γ(T − T_d)
 * with F = 5.35 ln(CO₂ / 280) and λ = F₂ₓ / ECS.
 */
export function runClimate(p: { ppm0: number; growth: number; policy: string; peakIn: number; ecs: number; years: number; t0: number }) {
  const C = 8, Cd = 100, gamma = 0.7;
  const lambda = F2X / p.ecs;
  let T = p.t0, Td = p.t0 * 0.35, ppm = p.ppm0;
  const out = [{ year: 0, ppm, T }];
  for (let t = 1; t <= p.years; t++) {
    let inc = p.growth;
    if (p.policy !== "continue") {
      inc = t < p.peakIn ? p.growth * (1 - t / p.peakIn) : p.policy === "netzero" ? -0.4 : 0;
    }
    ppm = Math.max(280, ppm + inc);
    const F = 5.35 * Math.log(ppm / 280);
    const dT = (F - lambda * T - gamma * (T - Td)) / C;
    const dTd = (gamma * (T - Td)) / Cd;
    T += dT; Td += dTd;
    out.push({ year: t, ppm, T });
  }
  return out;
}

export const climate: ModelPlugin = {
  id: "earth.climate-ebm",
  version: "1.0.0",
  title: "Climate response to CO₂",
  summary: "A two-layer energy-balance climate model: CO₂ traps heat (logarithmic forcing), the surface and upper ocean warm, and the deep ocean slowly absorbs heat.",
  domains: ["Earth & Natural Phenomena", "Environment & Ecology", "Energy & Resources", "Government & Geopolitics"],
  methods: ["physics", "system-dynamics", "scenario"],
  mode: "forecast",
  examples: ["What if every country switched to renewable energy?", "What if CO₂ emissions kept growing until 2100?"],
  inputs: [
    { kind: "select", key: "policy", label: "What happens to emissions", group: "Change", default: "netzero",
      options: [
        { value: "continue", label: "Keep rising as today", help: "CO₂ concentration keeps rising at today's pace" },
        { value: "peak", label: "Peak, then hold", help: "Growth slows to zero, concentration stays flat" },
        { value: "netzero", label: "Switch to clean energy", help: "Growth falls to zero, then natural sinks slowly lower CO₂" },
      ] },
    { kind: "number", key: "peakIn", label: "Years to complete the switch", min: 5, max: 80, step: 1, default: 25, unit: "years", group: "Change" },
    { kind: "number", key: "growth", label: "CO₂ rise today", min: 0, max: 5, step: 0.1, default: 2.4, unit: "ppm/yr", group: "Today" },
    { kind: "number", key: "ppm0", label: "CO₂ today", min: 280, max: 600, step: 1, default: 425, unit: "ppm", group: "Today" },
    { kind: "number", key: "t0", label: "Warming so far", min: 0, max: 3, step: 0.05, default: 1.3, unit: "°C", group: "Today" },
    { kind: "number", key: "ecs", label: "Climate sensitivity", help: "Eventual warming from doubled CO₂. IPCC likely range 2.5–4 °C.", min: 1.5, max: 6, step: 0.1, default: 3, unit: "°C", group: "Science" },
    { kind: "number", key: "years", label: "Years to simulate", min: 10, max: 200, step: 5, default: 100, unit: "years", group: "Time" },
  ],
  scenarios: [
    { id: "baseline", role: "baseline", label: "As set", description: "Your emissions path with the central climate sensitivity (3 °C).", overrides: {} },
    { id: "nothing", role: "pessimistic", label: "Nothing changes", description: "CO₂ keeps rising at today's pace.", overrides: { policy: "continue" } },
    { id: "slow", role: "alternative", label: "Slower switch", description: "The same switch takes 50 years.", overrides: { peakIn: 50 } },
    { id: "sensitive", role: "unexpected", label: "More sensitive climate", description: "Climate sensitivity is 4.5 °C — inside the very-likely range, at its upper end.", overrides: { ecs: 4.5 } },
  ],
  match(q) {
    return Math.min(1, hasAny(q, ["climate", "global warming", "temperature", "co2", "co₂", "carbon emission", "emissions", "renewable", "fossil fuel", "coal", "greenhouse", "net zero", "solar power", "electric", "ice age"]) * 0.45);
  },
  extract(q) {
    const inputs: Inputs = {};
    const notes: string[] = [];
    if (/renewable|net zero|stopped (using )?fossil|clean energy|all vehicles became electric|switch/i.test(q)) { inputs.policy = "netzero"; notes.push("Read as: emissions fall to zero as the switch completes."); }
    if (/kept growing|keep growing|business as usual|nothing/i.test(q)) inputs.policy = "continue";
    if (/electric/i.test(q)) { inputs.growth = 2.4; inputs.peakIn = 40; notes.push("Vehicles are ~15–20% of CO₂ emissions; treating this as a partial, slower switch. Adjust if you mean a wider change."); inputs.policy = "peak"; }
    const yr = readQuantities(q).find((n) => n.unit?.startsWith("year"));
    if (yr && yr.value <= 80) inputs.peakIn = yr.value;
    return { inputs, notes };
  },
  run(inputs, ctx): SimResult {
    const p = inputs as unknown as { ppm0: number; growth: number; policy: string; peakIn: number; ecs: number; years: number; t0: number };
    const mid = runClimate(p);
    const lo = runClimate({ ...p, ecs: Math.max(1.5, p.ecs - 0.5) });
    const hi = runClimate({ ...p, ecs: p.ecs + 1 });
    const bau = runClimate({ ...p, policy: "continue" });
    const last = mid[mid.length - 1];
    const peakT = Math.max(...mid.map((d) => d.T));
    const peakYear = mid.find((d) => d.T === peakT)!.year;
    const cross = (lim: number) => mid.find((d) => d.T >= lim)?.year;
    const c15 = cross(1.5), c2 = cross(2);
    const eq = p.ecs * Math.log(last.ppm / 280) / Math.log(2);

    return {
      pluginId: this.id, pluginVersion: this.version, scenarioId: ctx.scenarioId, inputs, seed: ctx.seed,
      headline: `${p.policy === "continue" ? "If CO₂ keeps rising as today" : p.policy === "peak" ? `If CO₂ growth slows to zero over ${p.peakIn} years` : `If the world completes a switch to clean energy over ${p.peakIn} years`}, warming reaches about ${sig(last.T, 2)} °C above pre-industrial after ${p.years} years (range ${sig(lo[lo.length - 1].T, 2)}–${sig(hi[hi.length - 1].T, 2)} °C across climate sensitivities), compared with ${sig(bau[bau.length - 1].T, 2)} °C if nothing changes.`,
      metrics: [
        { key: "Tend", label: `Warming after ${p.years} years`, value: sig(last.T, 2), baseline: sig(bau[bau.length - 1].T, 2), unit: "°C", evidence: "model", trace: { formula: "C dT/dt = F − λT − γ(T − T_d); λ = 3.71 ÷ ECS", values: { ECS: p.ecs, C: 8, Cd: 100, γ: 0.7 } } },
        { key: "peak", label: "Peak warming", value: sig(peakT, 2), unit: "°C", evidence: "model", trace: { formula: "max over t of T(t)", values: { year: peakYear } } },
        { key: "ppm", label: `CO₂ after ${p.years} years`, value: Math.round(last.ppm), baseline: Math.round(bau[bau.length - 1].ppm), unit: "ppm", evidence: "conditional", trace: { formula: "ppm(t+1) = ppm(t) + annual rise (set by the path you chose)" } },
        { key: "F", label: "Extra heat trapped", value: sig(5.35 * Math.log(last.ppm / 280), 3), unit: "W/m²", evidence: "established", trace: { formula: "F = 5.35 × ln(CO₂ ÷ 280)", values: { CO2: Math.round(last.ppm) } } },
        { key: "c15", label: "Passes 1.5 °C", value: c15 !== undefined ? `in ${c15} yrs` : "Not passed", evidence: "model", trace: { formula: "first t where T ≥ 1.5" } },
        { key: "c2", label: "Passes 2 °C", value: c2 !== undefined ? `in ${c2} yrs` : "Not passed", evidence: "model", trace: { formula: "first t where T ≥ 2" } },
        { key: "eq", label: "Eventual warming if CO₂ stayed at the final level", value: sig(eq, 2), unit: "°C", evidence: "model", trace: { formula: "ECS × log₂(CO₂ ÷ 280)" } },
      ],
      visuals: [
        {
          kind: "line", title: "Global warming above pre-industrial", xLabel: "Years from now", yLabel: "°C", band: true,
          series: [
            { key: "T", label: "Your path", unit: "°C", points: mid.map((d, i) => ({ x: d.year, y: sig(d.T, 3), lo: sig(lo[i].T, 3), hi: sig(hi[i].T, 3) })) },
            { key: "bau", label: "If nothing changes", unit: "°C", points: bau.map((d) => ({ x: d.year, y: sig(d.T, 3) })) },
          ],
          note: `Band: climate sensitivity ${sig(Math.max(1.5, p.ecs - 0.5), 2)}–${sig(p.ecs + 1, 2)} °C.`,
        },
        {
          kind: "line", title: "CO₂ in the atmosphere", xLabel: "Years from now", yLabel: "ppm",
          series: [
            { key: "ppm", label: "Your path", unit: "ppm", points: mid.map((d) => ({ x: d.year, y: Math.round(d.ppm) })) },
            { key: "bau", label: "If nothing changes", unit: "ppm", points: bau.map((d) => ({ x: d.year, y: Math.round(d.ppm) })) },
          ],
        },
      ],
      consequences: [
        { id: "lag", horizon: "immediate", order: "direct", evidence: "established", title: "Warming doesn't stop when emissions do", detail: "The oceans are still catching up with heat already trapped, so temperatures keep rising for years after emissions fall." },
        { id: "energy", horizon: "short", order: "direct", evidence: "evidence", title: p.policy === "continue" ? "Fossil fuels stay dominant" : "Energy systems are rebuilt", detail: p.policy === "continue" ? "Emissions and air pollution continue at today's level." : "Power grids, transport and industry shift to electricity from clean sources, with large up-front investment and new supply chains for metals." },
        { id: "peak", horizon: "medium", order: "direct", evidence: "model", title: `Warming peaks near ${sig(peakT, 2)} °C`, detail: `${peakYear < p.years ? `The peak arrives around year ${peakYear}, then temperature slowly eases.` : "Within this period temperatures are still rising."}` },
        { id: "impacts", horizon: "long", order: "indirect", evidence: "evidence", title: "Heat, rain and sea level follow temperature", detail: "Each extra tenth of a degree raises the frequency of extreme heat and heavy rain. Sea level keeps rising for centuries regardless, because ice sheets respond slowly." },
        { id: "geo", horizon: "long", order: "cascade", evidence: "speculative", title: "Who holds power shifts", detail: "Countries exporting oil and gas lose income; those with sun, wind, lithium or copper gain importance." },
      ],
      unchanged: ["The Sun's output and Earth's orbit", "Other greenhouse gases and air pollution (held at today's effect)", "Land use and forests"],
      graph: {
        root: "em",
        nodes: [
          { id: "em", label: "CO₂ emissions", direction: p.policy === "continue" ? 1 : -1 },
          { id: "ppm", label: "CO₂ in the air", direction: p.policy === "netzero" ? -1 : 1 },
          { id: "T", label: "Global temperature", direction: 1, whatIf: "What if global temperature rose 3°C?" },
          { id: "sea", label: "Sea level", direction: 1, whatIf: "What if sea level rose 1 metre?" },
          { id: "heat", label: "Extreme heat", direction: 1 },
          { id: "crops", label: "Crop yields", direction: -1, whatIf: "What if wheat yields fell 20%?" },
          { id: "oil", label: "Oil-exporter income", direction: p.policy === "continue" ? 0 : -1, whatIf: "What if oil prices doubled?" },
          { id: "metals", label: "Demand for lithium & copper", direction: p.policy === "continue" ? 0 : 1 },
          { id: "air", label: "Air pollution", direction: p.policy === "continue" ? 0 : -1 },
        ],
        edges: [
          { from: "em", to: "ppm", strength: "established" },
          { from: "ppm", to: "T", strength: "established" },
          { from: "T", to: "sea", strength: "established" },
          { from: "T", to: "heat", strength: "established" },
          { from: "heat", to: "crops", strength: "likely" },
          { from: "em", to: "oil", strength: "likely" },
          { from: "em", to: "metals", strength: "likely" },
          { from: "em", to: "air", strength: "established", note: "Burning fossil fuels also produces air pollution" },
        ],
      },
      insights: [
        { kind: "rare", title: "Cleaner air may cause a small warming bump", detail: "Burning fossil fuels also produces aerosols that reflect sunlight. Removing them quickly can briefly add warming — not included in this model." },
        { kind: "hidden-variable", title: "Climate sensitivity is the biggest unknown", detail: "The same emissions give very different warming depending on it. The shaded band shows how wide that is." },
        { kind: "dependency", title: "Speed matters more than the end point", detail: "Warming is roughly set by total CO₂ ever emitted, so a 25-year switch beats a 50-year one by far more than the end state suggests." },
        { kind: "trade-off", title: "New dependencies replace old ones", detail: "Clean energy reduces dependence on oil and gas but increases dependence on mined metals and grid storage." },
      ],
      assumptions: [
        { text: "CO₂ forcing F = 5.35 ln(C/280) W/m².", evidence: "established", source: "Myhre et al. 1998" },
        { text: "Two-layer model with heat capacities 8 and 100 W·yr/m²/K and exchange 0.7 W/m²/K — standard textbook values, not tuned to observations.", evidence: "model", source: "Held et al. 2010" },
        { text: "Non-CO₂ gases and aerosols are held at today's net effect; the CO₂ path is set directly, without a carbon-cycle model.", evidence: "conditional" },
        { text: "Climate sensitivity default 3 °C (IPCC AR6 best estimate; likely range 2.5–4 °C).", evidence: "evidence", source: "IPCC AR6 WG1" },
      ],
      limitations: this.limitations,
      sources: [
        { label: "CO₂ forcing", citation: "Myhre, G. et al. (1998). New estimates of radiative forcing due to well mixed greenhouse gases. GRL 25(14):2715–2718.", year: 1998 },
        { label: "Two-layer model", citation: "Held, I. et al. (2010). Probing the fast and slow components of global warming. J. Climate 23:2418–2427.", year: 2010 },
        { label: "Climate sensitivity", citation: "IPCC (2021). AR6 Working Group I, Summary for Policymakers.", url: "https://www.ipcc.ch/report/ar6/wg1/", year: 2021 },
      ],
      warnings: [],
    };
  },
  limitations: ["No carbon cycle, regional climate or sea-level model.", "Aerosol and non-CO₂ forcing held constant.", "Global mean only."],
};
