import type { CausalGraph, Consequence, Horizon, Inputs, Insight, ModelPlugin, SimResult, Source } from "../contracts";
import { hasAny } from "../util";

/**
 * Counterfactual history. No numbers: every outcome is qualitative reasoning,
 * and real facts are kept apart from counterfactual speculation.
 */
interface Branch extends Consequence { bold?: boolean }
interface Divergence {
  label: string;
  question: string;
  fact: string;
  change: string;
  facts: { label: string; value: string }[];
  branches: Branch[];
  unchanged: string[];
  graph: CausalGraph;
  insights: Insight[];
  sources: Source[];
}

const DIVERGENCES: Record<string, Divergence> = {
  printing: {
    label: "Printing spreads 400 years earlier",
    question: "What if the printing press had been invented 400 years earlier?",
    fact: "Movable type was invented in Song China by Bi Sheng around 1040, but printing with movable type spread widely in Europe only after Gutenberg's press in Mainz around 1440–1450.",
    change: "A practical movable-type press spreads across Eurasia from around 1050 instead of 1450.",
    facts: [
      { label: "Movable type (China)", value: "c. 1040, Bi Sheng" },
      { label: "Gutenberg's press", value: "c. 1440–1450, Mainz" },
      { label: "Protestant Reformation begins", value: "1517" },
    ],
    branches: [
      { id: "books", horizon: "immediate", order: "direct", evidence: "conditional", title: "Books become cheap centuries earlier", detail: "Copying by hand stops being the bottleneck, so religious texts, law codes and practical manuals spread far beyond monasteries and courts." },
      { id: "literacy", horizon: "short", order: "indirect", evidence: "speculative", title: "Literacy rises among merchants and towns", detail: "In our history, literacy grew after printing became common. An earlier press gives towns of the 1100s a reason to read." },
      { id: "church", horizon: "short", order: "cascade", evidence: "speculative", title: "Religious authority is challenged sooner", detail: "Printed pamphlets helped the Reformation spread in the 1500s. A similar challenge could appear in the 1100s or 1200s — or authorities could control presses tightly and prevent it.", bold: true },
      { id: "science", horizon: "medium", order: "cascade", evidence: "speculative", title: "Knowledge stops being lost", detail: "Printed copies make it much harder for knowledge to disappear. Scientific ideas could build on each other earlier, though printing alone didn't cause the scientific revolution." },
      { id: "plague", horizon: "medium", order: "unintended", evidence: "speculative", title: "The Black Death meets a printed world", detail: "When plague arrives in 1347, printed advice and rumour both spread faster — for better and worse.", bold: true },
      { id: "language", horizon: "long", order: "indirect", evidence: "speculative", title: "Languages standardise earlier", detail: "Printing helped fix spelling and grammar. National languages and identities might form centuries sooner." },
      { id: "industry", horizon: "long", order: "cascade", evidence: "speculative", title: "An earlier industrial age is possible, not certain", detail: "Industrialisation needed coal, capital, institutions and much more than books. Earlier printing removes one obstacle, not all.", bold: true },
    ],
    unchanged: ["Geography, climate and available resources", "The Mongol conquests of the 1200s (driven by other causes)", "The arrival of plague in 1347"],
    graph: {
      root: "press",
      nodes: [
        { id: "press", label: "Printing c. 1050", direction: 1 },
        { id: "books", label: "Cheap books", direction: 1 },
        { id: "lit", label: "Literacy", direction: 1, whatIf: "What if everyone in the world could read?" },
        { id: "church", label: "Church authority", direction: -1 },
        { id: "sci", label: "Science", direction: 1, whatIf: "What if the scientific revolution happened in 1200?" },
        { id: "lang", label: "Standard languages", direction: 1, whatIf: "What if I created a new language?" },
        { id: "censor", label: "Censorship", direction: 1 },
      ],
      edges: [
        { from: "press", to: "books", strength: "established" },
        { from: "books", to: "lit", strength: "likely" },
        { from: "books", to: "church", strength: "likely", note: "Happened with the Reformation" },
        { from: "lit", to: "sci", strength: "speculative" },
        { from: "books", to: "lang", strength: "likely" },
        { from: "press", to: "censor", strength: "speculative" },
        { from: "censor", to: "church", strength: "speculative" },
      ],
    },
    insights: [
      { kind: "hidden-variable", title: "Paper had to be cheap first", detail: "Printing on parchment is costly. Papermaking reached Europe only in the 1100s, so an earlier press also needs earlier cheap paper." },
      { kind: "interpretation", title: "China had movable type — so why didn't it change everything?", detail: "Thousands of Chinese characters made movable type less efficient than woodblocks. Alphabets with few letters are what made movable type so powerful in Europe." },
      { kind: "failure-point", title: "Rulers could control the presses", detail: "If presses were licensed by kings or churches from the start, earlier printing might have strengthened authority instead of challenging it." },
    ],
    sources: [
      { label: "Bi Sheng and movable type", citation: "Shen Kuo, Dream Pool Essays (1088), describing Bi Sheng's movable type.", year: 1088 },
      { label: "Printing and the Reformation", citation: "Eisenstein, E. (1979). The Printing Press as an Agent of Change. Cambridge University Press.", year: 1979 },
    ],
  },
  dinosaurs: {
    label: "The asteroid misses",
    question: "What if dinosaurs never became extinct?",
    fact: "About 66 million years ago an asteroid struck near Chicxulub, Mexico. In the extinction that followed, roughly three quarters of species died out, including all non-bird dinosaurs. Birds are the dinosaurs that survived.",
    change: "The Chicxulub asteroid misses Earth; no mass extinction happens 66 million years ago.",
    facts: [
      { label: "Chicxulub impact", value: "≈ 66 million years ago" },
      { label: "Species lost in the extinction", value: "≈ 75%" },
      { label: "First modern humans", value: "≈ 300,000 years ago" },
    ],
    branches: [
      { id: "same", horizon: "immediate", order: "direct", evidence: "conditional", title: "The Cretaceous world carries on", detail: "Large dinosaurs keep dominating land, and marine reptiles the seas. Small mammals stay mostly small and nocturnal." },
      { id: "mammals", horizon: "short", order: "indirect", evidence: "speculative", title: "Mammals don't get their big break", detail: "In our history mammals spread into the spaces dinosaurs left. Without that, large mammals — and primates — may never evolve." },
      { id: "climate", horizon: "medium", order: "indirect", evidence: "evidence", title: "Dinosaurs still face a changing planet", detail: "Continents keep moving and climate keeps changing over millions of years. Dinosaurs would evolve too — the ones alive today wouldn't look like T. rex." },
      { id: "humans", horizon: "long", order: "cascade", evidence: "speculative", title: "Humans probably don't exist", detail: "Human evolution depended on a long chain of chance events after the extinction. It is very unlikely the same chain happens again.", bold: true },
      { id: "intel", horizon: "long", order: "unintended", evidence: "fictional", title: "An intelligent dinosaur?", detail: "A popular idea, but there's no evidence that evolution tends toward human-like intelligence. Pure speculation.", bold: true },
    ],
    unchanged: ["Continental drift, the Sun and Earth's orbit", "Flowering plants and insects, which were already common", "Birds — they were already around"],
    graph: {
      root: "miss",
      nodes: [
        { id: "miss", label: "Asteroid misses", direction: 0 },
        { id: "dino", label: "Large dinosaurs", direction: 1 },
        { id: "mammal", label: "Large mammals", direction: -1, whatIf: "What if mammals never got bigger than rats?" },
        { id: "primate", label: "Primates", direction: -1 },
        { id: "human", label: "Humans", direction: -1, whatIf: "What if humans never evolved?" },
        { id: "eco", label: "Ecosystems", direction: 0 },
      ],
      edges: [
        { from: "miss", to: "dino", strength: "established" },
        { from: "dino", to: "mammal", strength: "likely" },
        { from: "mammal", to: "primate", strength: "speculative" },
        { from: "primate", to: "human", strength: "speculative" },
        { from: "dino", to: "eco", strength: "likely" },
      ],
    },
    insights: [
      { kind: "interpretation", title: "Dinosaurs never fully died out", detail: "Birds are dinosaurs. The real question is about non-bird dinosaurs such as T. rex and Triceratops." },
      { kind: "hidden-variable", title: "Deccan volcanism", detail: "Huge volcanic eruptions in India were already stressing the climate at the time. Some scientists argue they contributed to the extinction, so a miss might not have saved every group." },
    ],
    sources: [
      { label: "Impact hypothesis", citation: "Alvarez, L. et al. (1980). Extraterrestrial cause for the Cretaceous–Tertiary extinction. Science 208:1095–1108.", year: 1980 },
      { label: "Chicxulub crater dating", citation: "Renne, P. et al. (2013). Time scales of critical events around the Cretaceous-Paleogene boundary. Science 339:684–687.", year: 2013 },
    ],
  },
};

export const history: ModelPlugin = {
  id: "history.counterfactual",
  version: "1.0.0",
  title: "Alternate history",
  summary: "Counterfactual reasoning from a single divergence point. Real history and speculation are kept visibly apart; no numbers are invented.",
  domains: ["History & Alternative History", "Humanity & Society"],
  methods: ["counterfactual", "qualitative", "causal"],
  mode: "history",
  examples: ["What if the printing press had been invented 400 years earlier?", "What if dinosaurs never became extinct?"],
  inputs: [
    { kind: "select", key: "divergence", label: "Point where history changes", group: "Change", default: "printing", options: Object.entries(DIVERGENCES).map(([value, d]) => ({ value, label: d.label })) },
    { kind: "select", key: "reach", label: "How far forward to look", group: "Time", default: "long",
      options: [{ value: "short", label: "A few generations" }, { value: "medium", label: "Centuries" }, { value: "long", label: "As far as reasoning allows" }] },
    { kind: "toggle", key: "bold", label: "Include bolder speculation", default: true, group: "Lens" },
  ],
  scenarios: [
    { id: "baseline", role: "baseline", label: "Most plausible", description: "Only effects with a clear chain of cause.", overrides: { bold: false } },
    { id: "bold", role: "unexpected", label: "Bolder possibilities", description: "Adds the less certain, more dramatic branches.", overrides: { bold: true } },
  ],
  match(q) {
    let s = hasAny(q, ["history", "historical", "invented earlier", "years earlier", "empire", "civilization", "civilisation", "dinosaur", "extinct", "printing press", "never happened", "had won", "had lost", "never collapsed", "ancient", "medieval", "century"]) * 0.45;
    if (/printing|dinosaur/i.test(q)) s += 0.4;
    return Math.min(1, s);
  },
  extract(q): { inputs: Inputs; notes: string[] } {
    if (/dinosaur|asteroid|extinct/i.test(q)) return { inputs: { divergence: "dinosaurs" }, notes: ["Divergence: the asteroid misses Earth 66 million years ago."] };
    if (/print/i.test(q)) return { inputs: { divergence: "printing" }, notes: ["Divergence: movable-type printing spreads around 1050."] };
    return { inputs: {}, notes: ["This model has two prepared divergence points. Other history questions use qualitative exploration."] };
  },
  run(inputs, ctx): SimResult {
    const d = DIVERGENCES[inputs.divergence as string];
    const reach = inputs.reach as string;
    const allowed: Horizon[] = reach === "short" ? ["immediate", "short"] : reach === "medium" ? ["immediate", "short", "medium"] : ["immediate", "short", "medium", "long"];
    const branches = d.branches.filter((b) => allowed.includes(b.horizon) && (inputs.bold || !b.bold));
    return {
      pluginId: this.id, pluginVersion: this.version, scenarioId: ctx.scenarioId, inputs, seed: ctx.seed,
      headline: `In real history: ${d.fact} The counterfactual: ${d.change} Everything below that is reasoning, not record.`,
      metrics: d.facts.map((f, k) => ({ key: `fact${k}`, label: f.label, value: f.value, evidence: "established" as const, trace: { formula: "historical record (see sources)" } })),
      visuals: [],
      consequences: branches.map(({ bold: _b, ...c }) => c),
      unchanged: d.unchanged,
      graph: d.graph,
      insights: d.insights,
      assumptions: [
        { text: d.fact, evidence: "established" },
        { text: d.change, evidence: "fictional" },
        { text: "Outcomes are reasoned from how similar changes played out in real history; none are measured.", evidence: "speculative" },
      ],
      limitations: this.limitations,
      sources: d.sources,
      warnings: [],
    };
  },
  limitations: ["Qualitative only — there are no validated numerical models of alternate history.", "Two prepared divergence points; other questions use the general explorer."],
};
