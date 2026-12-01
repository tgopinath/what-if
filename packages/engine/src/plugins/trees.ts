import type { Inputs, ModelPlugin, SimResult } from "../contracts";
import { hasAny, readQuantities, sig } from "../util";

/** Illustrative growth curves per tree: CO₂ stored follows a logistic curve to a mature stock. */
const SPECIES = {
  fast: { label: "Fast-growing plantation", cmax: 0.8, t50: 12, k: 0.35, water: 60 },
  native: { label: "Mixed native forest", cmax: 1.6, t50: 25, k: 0.17, water: 45 },
  fruit: { label: "Fruit / agroforestry trees", cmax: 0.6, t50: 10, k: 0.3, water: 70 },
} as const;
type SpeciesKey = keyof typeof SPECIES;

export function co2PerTree(sp: SpeciesKey, age: number) {
  const s = SPECIES[sp];
  const f = (t: number) => s.cmax / (1 + Math.exp(-s.k * (t - s.t50)));
  return Math.max(0, f(age) - f(0)); // tonnes CO₂ stored by a tree of this age
}

export const trees: ModelPlugin = {
  id: "ecology.tree-plantation",
  version: "1.0.0",
  title: "Planting trees",
  summary: "Tracks surviving trees year by year and how much CO₂ they store, using a logistic growth curve per tree, plus the land and water they need.",
  domains: ["Environment & Ecology", "Agriculture & Food Systems", "Earth & Natural Phenomena"],
  methods: ["ecological", "deterministic", "system-dynamics"],
  mode: "decision",
  examples: ["What if I planted one million trees?", "What if I planted 500 trees on my farm?"],
  inputs: [
    { kind: "number", key: "count", label: "Trees planted", min: 10, max: 1_000_000_000, step: 10, default: 1_000_000, log: true, group: "Planting" },
    { kind: "select", key: "species", label: "Kind of trees", group: "Planting", options: Object.entries(SPECIES).map(([value, s]) => ({ value, label: s.label })), default: "native" },
    { kind: "number", key: "spacing", label: "Space between trees", min: 1.5, max: 10, step: 0.5, default: 3, unit: "m", group: "Planting" },
    { kind: "number", key: "survival1", label: "Saplings surviving year one", min: 10, max: 100, step: 1, default: 70, unit: "%", group: "Care" },
    { kind: "number", key: "mortality", label: "Trees lost each year after", min: 0, max: 10, step: 0.1, default: 1, unit: "%", group: "Care" },
    { kind: "number", key: "years", label: "Years to simulate", min: 5, max: 100, step: 5, default: 50, unit: "years", group: "Time" },
  ],
  scenarios: [
    { id: "baseline", role: "baseline", label: "Typical care", description: "70% of saplings survive the first year.", overrides: {} },
    { id: "care", role: "optimistic", label: "Well looked after", description: "Watering and protection: 90% survive, few lost later.", overrides: { survival1: 90, mortality: 0.5 } },
    { id: "neglect", role: "pessimistic", label: "Planted and forgotten", description: "Only 40% survive; drought and grazing take more each year.", overrides: { survival1: 40, mortality: 3 } },
    { id: "fast", role: "alternative", label: "Fast-growing instead", description: "Plantation species store carbon sooner but less in total.", overrides: { species: "fast" } },
    { id: "fire", role: "unexpected", label: "A fire in year 20", description: "Half the trees are lost in year 20 and their stored carbon is released.", overrides: {} },
  ],
  match(q) {
    return Math.min(1, hasAny(q, [/\btrees?\b/, "forest", "reforest", "afforest", "plantation", "sapling", "orchard"]) * 0.6);
  },
  extract(q) {
    const inputs: Inputs = {};
    const notes: string[] = [];
    const n = readQuantities(q).find((x) => x.unit === "trees" || /tree/i.test(q.slice(x.index, x.index + x.raw.length + 8)));
    if (n) { inputs.count = n.value; notes.push(`Read ${n.value.toLocaleString()} trees.`); }
    if (/fruit|mango|orchard|agroforest/i.test(q)) inputs.species = "fruit";
    if (/eucalyptus|plantation|timber|fast/i.test(q)) inputs.species = "fast";
    return { inputs, notes };
  },
  run(inputs, ctx): SimResult {
    const n0 = inputs.count as number;
    const sp = inputs.species as SpeciesKey;
    const S = SPECIES[sp];
    const years = inputs.years as number;
    const s1 = (inputs.survival1 as number) / 100;
    const mort = (inputs.mortality as number) / 100;
    const fire = ctx.scenarioId === "fire";

    const alive: number[] = [n0];
    const stored: number[] = [0];
    let count = n0;
    let lostCarbon = 0;
    for (let t = 1; t <= years; t++) {
      count = t === 1 ? count * s1 : count * (1 - mort);
      if (fire && t === 20) { lostCarbon += count * 0.5 * co2PerTree(sp, t); count *= 0.5; }
      alive.push(count);
      stored.push(Math.max(0, count * co2PerTree(sp, t)));
    }
    const spacing = inputs.spacing as number;
    const area = (n0 * spacing * spacing) / 10_000; // hectares
    const finalStock = stored[years];
    const annual = years > 1 ? stored[years] - stored[years - 1] : stored[years];
    const peakRate = Math.max(...stored.slice(1).map((v, i) => v - stored[i]));
    const maturity = co2PerTree(sp, years) / S.cmax;
    const waterM3 = (alive[years] * S.water * Math.min(1, maturity) * 365) / 1000;
    const cars = finalStock / 4.6;

    return {
      pluginId: this.id, pluginVersion: this.version, scenarioId: ctx.scenarioId, inputs, seed: ctx.seed,
      headline: `Planting ${n0.toLocaleString()} ${S.label.toLowerCase()} on about ${sig(area)} hectares, around ${Math.round(alive[years]).toLocaleString()} trees are still standing after ${years} years, together storing roughly ${sig(finalStock / 1000)} thousand tonnes of CO₂ — about what ${Math.round(cars).toLocaleString()} cars emit in a year.${fire ? " The year-20 fire released much of what had been stored." : ""}`,
      metrics: [
        { key: "alive", label: `Trees alive after ${years} years`, value: Math.round(alive[years]), baseline: n0, evidence: "model", trace: { formula: "N(t) = N₀ × s₁ × (1 − m)^(t−1)", values: { N0: n0, s1: `${s1 * 100}%`, m: `${mort * 100}%` } } },
        { key: "stock", label: "CO₂ stored", value: sig(finalStock), unit: "tonnes", evidence: "model", trace: { formula: "Σ trees × Cmax ÷ (1 + e^(−k(t − t₅₀)))", values: { Cmax: `${S.cmax} t`, k: S.k, t50: S.t50 } } },
        { key: "rate", label: "Net change in stored CO₂, final year", value: sig(annual), unit: "t/yr", evidence: "model", trace: { formula: "stock(t) − stock(t−1); negative when trees lost outweigh growth of the rest" } },
        { key: "peak", label: "Fastest yearly absorption", value: sig(peakRate), unit: "t/yr", evidence: "model", trace: { formula: "max over t of stock(t) − stock(t−1)" } },
        { key: "area", label: "Land needed", value: sig(area), unit: "hectares", evidence: "established", trace: { formula: "trees × spacing² ÷ 10,000", values: { spacing: `${inputs.spacing} m` } } },
        { key: "water", label: "Water used per year at the end", value: sig(waterM3), unit: "m³", evidence: "speculative", trace: { formula: `trees × ${S.water} L/day × maturity × 365`, values: { maturity: sig(maturity, 2) } } },
        { key: "cars", label: "Equivalent car-years of CO₂", value: Math.round(cars), evidence: "model", trace: { formula: "stored CO₂ ÷ 4.6 t per car per year (US EPA)" } },
      ],
      visuals: [
        { kind: "line", title: "CO₂ stored in the trees", xLabel: "Years after planting", yLabel: "tonnes", series: [{ key: "stock", label: "CO₂ stored", unit: "t", points: stored.map((y, x) => ({ x, y: sig(y, 4) })) }], note: "Carbon builds slowly, speeds up, then levels off as trees mature." },
        { kind: "line", title: "Trees still standing", xLabel: "Years after planting", yLabel: "trees", series: [{ key: "alive", label: "Trees alive", points: alive.map((y, x) => ({ x, y: Math.round(y) })) }] },
      ],
      consequences: [
        { id: "land", horizon: "immediate", order: "direct", evidence: "established", title: `You need ${sig(area)} hectares`, detail: `At ${inputs.spacing} m spacing that is about ${sig(area / 100)} km² — ${area > 5000 ? "the size of a small city" : area > 100 ? "a large farm or several villages' land" : "a field or farm plot"}.` },
        { id: "survive", horizon: "short", order: "direct", evidence: "evidence", title: "Many saplings don't make it", detail: `With ${Math.round(s1 * 100)}% first-year survival, ${Math.round(n0 * (1 - s1)).toLocaleString()} saplings die in year one. Watering and protection in the first two years matter most.` },
        { id: "carbon", horizon: "medium", order: "direct", evidence: "model", title: "Carbon storage speeds up in the middle years", detail: `Absorption peaks at about ${sig(peakRate)} t of CO₂ a year once trees are around ${S.t50} years old.` },
        { id: "eco", horizon: "long", order: "indirect", evidence: "evidence", title: "Wildlife, soil and water change", detail: "Native mixed forests support far more birds, insects and soil life than single-species plantations, and can raise groundwater — but they can also use water that farms nearby depend on." },
        { id: "permanence", horizon: "long", order: "unintended", evidence: "evidence", title: "Stored carbon can come back out", detail: "Fire, logging or disease release stored CO₂. The climate benefit lasts only as long as the trees (or their wood) do." },
      ],
      unchanged: ["The climate around the trees (no feedback from local cooling or rainfall)", "Soil carbon — only carbon in the trees is counted", "Timber harvesting — none in this model"],
      graph: {
        root: "plant",
        nodes: [
          { id: "plant", label: `${n0.toLocaleString()} trees`, direction: 1 },
          { id: "land", label: "Land use", direction: 1, whatIf: "What if that land grew food instead?" },
          { id: "co2", label: "CO₂ in the air", direction: -1, whatIf: "What if CO₂ levels fell to 350 ppm?" },
          { id: "water", label: "Water demand", direction: 1 },
          { id: "ground", label: "Groundwater", direction: 0 },
          { id: "bio", label: "Biodiversity", direction: 1 },
          { id: "jobs", label: "Local jobs", direction: 1 },
          { id: "shade", label: "Local temperature", direction: -1 },
          { id: "fire", label: "Fire risk", direction: 1, whatIf: "What if a forest fire burned half the trees?" },
        ],
        edges: [
          { from: "plant", to: "land", strength: "established" },
          { from: "plant", to: "co2", strength: "established" },
          { from: "plant", to: "water", strength: "established" },
          { from: "water", to: "ground", strength: "likely", note: "Depends on climate and species" },
          { from: "plant", to: "bio", strength: "likely" },
          { from: "plant", to: "jobs", strength: "likely" },
          { from: "plant", to: "shade", strength: "established" },
          { from: "plant", to: "fire", strength: "speculative" },
          { from: "fire", to: "co2", strength: "established" },
        ],
      },
      insights: [
        { kind: "failure-point", title: "Year one decides most of the outcome", detail: "Survival in the first year changes the final carbon far more than the species does. Compare “Well looked after” with “Planted and forgotten”." },
        { kind: "trade-off", title: "Fast now or more later", detail: "Fast-growing plantations store carbon sooner but less overall, and support less wildlife than native mixed forest." },
        { kind: "hidden-variable", title: "Where you plant changes the sign", detail: "Trees on grassland or snowy areas can darken the land and absorb more heat, partly offsetting the carbon benefit. In the tropics, the cooling effect is strongest." },
        { kind: "dependency", title: "Water is the quiet constraint", detail: "Many young trees in a dry region can compete with crops and wells for water." },
      ],
      assumptions: [
        { text: `Each mature ${S.label.toLowerCase()} tree stores about ${S.cmax} t of CO₂, reaching half of that at ~${S.t50} years. These are illustrative averages; real values vary several-fold with species, soil and climate.`, evidence: "model" },
        { text: "Only carbon in the trees is counted (not soil or roots beyond the tree estimate).", evidence: "conditional" },
        { text: "Water use per tree is a rough illustrative figure.", evidence: "speculative" },
      ],
      limitations: this.limitations,
      sources: [
        { label: "Typical passenger car: ~4.6 t CO₂ per year", citation: "US EPA, Greenhouse Gas Emissions from a Typical Passenger Vehicle.", url: "https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle" },
        { label: "Albedo effect of forests", citation: "Bala, G. et al. (2007). Combined climate and carbon-cycle effects of large-scale deforestation. PNAS 104(16):6550–6555.", year: 2007 },
      ],
      warnings: [],
    };
  },
  limitations: ["Growth curves are generic, not species-specific allometry.", "No soil carbon, harvesting or local climate feedback.", "Water figures are rough."],
};
