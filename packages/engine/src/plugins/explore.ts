import type { ModelPlugin, SimResult } from "../contracts";

/** Questions each domain lens asks. They are prompts for thinking, not findings. */
const LENS: Record<string, [string, string][]> = {
  "Physics & the Universe": [["Which physical law changes, and which stay?", "Name the constant or law that changes. Everything that depends on it must change consistently."]],
  "Earth & Natural Phenomena": [["How do air, water and land respond?", "Atmosphere, oceans and rock respond on very different timescales: hours, decades, millions of years."]],
  "Biology & Human Body": [["Can bodies adapt, and how fast?", "Individuals adapt within a lifetime; species adapt over many generations."]],
  "Technology & Artificial Intelligence": [["Who adopts it first?", "New technology spreads unevenly. Early adopters gain advantages others don't."]],
  "Humanity & Society": [["Who gains and who loses?", "Most changes redistribute something — money, time, status or risk."]],
  "Economics & Global Finance": [["What becomes cheaper or more expensive?", "Price changes travel through supply chains to things that seem unrelated."]],
  "Government & Geopolitics": [["Which rules would need to change?", "Governments respond to big changes, and their response often matters more than the change itself."]],
  "Business & Entrepreneurship": [["What does it cost, and what does it earn?", "Write down fixed costs, price and how many customers you'd need. Then use the business model for numbers."]],
  "Personal Life & Decisions": [["What can you undo?", "Some choices are easy to reverse, others not. Reversibility changes how much risk is reasonable."]],
  "Agriculture & Food Systems": [["What happens to water, soil and harvest?", "Every farming change trades between yield, water, soil health and labour."]],
  "Architecture & Engineering": [["What are the loads and the materials?", "Physical limits — strength, weight, pressure, heat — decide what can be built."]],
  "Environment & Ecology": [["What depends on what?", "Ecosystems are webs; removing or adding one species ripples outwards."]],
  "History & Alternative History": [["What actually happened?", "Start from the real record, then change one thing and reason forward carefully."]],
  "Space & Future Civilization": [["Where do air, water, food and energy come from?", "Every off-world idea is limited first by life support and the cost of getting there."]],
  "Fiction & Imagination": [["What are the rules of this world?", "Fiction works best with a few clear rules applied consistently."]],
  "Healthcare & Medical Science": [["Who is affected and how is it measured?", "Health questions need populations, not individuals, to say anything reliable."]],
};
const GENERIC: [string, string][] = [
  ["What exactly changes?", "State the one condition that changes, and how big the change is."],
  ["What stays the same?", "Decide what you hold constant — otherwise every outcome is possible."],
  ["How fast does it happen?", "A sudden change and a slow one usually lead to different worlds."],
  ["At what scale?", "One person, one city, one country or the whole planet?"],
];

export const explore: ModelPlugin = {
  id: "explore.qualitative",
  version: "1.0.0",
  title: "Open exploration",
  summary: "For questions no validated model covers yet. It structures the question and shows what would need to be known — without inventing numbers. With the AI interpreter connected, it adds a qualitative exploration labelled as speculation.",
  domains: ["Any"],
  methods: ["qualitative", "worldbuilding"],
  mode: "free",
  examples: ["What if humans could photosynthesize?", "What if the internet disappeared for one month?"],
  inputs: [],
  scenarios: [{ id: "baseline", role: "baseline", label: "Explore", description: "A structured starting point.", overrides: {} }],
  match: () => 0.05,
  extract: () => ({ inputs: {}, notes: [] }),
  run(inputs, ctx): SimResult {
    const q = ctx.question ?? "this question";
    const domains = ctx.domains ?? [];
    const lenses = [...GENERIC, ...domains.flatMap((d) => LENS[d] ?? [])];
    return {
      pluginId: this.id, pluginVersion: this.version, scenarioId: ctx.scenarioId, inputs, seed: ctx.seed,
      headline: `No validated model covers “${q}” yet, so WHAT IF? won't make up numbers. Below is a structured way to explore it: the questions that decide the outcome, and the domains it touches.`,
      metrics: [],
      visuals: [],
      consequences: lenses.map(([title, detail], k) => ({ id: `lens${k}`, horizon: k < 2 ? "immediate" : k < 4 ? "short" : "medium", order: "direct", title, detail, evidence: "speculative" as const })),
      unchanged: ["Decide what stays fixed — this explorer doesn't assume anything for you."],
      graph: {
        root: "q",
        nodes: [{ id: "q", label: "Your change", direction: 0 }, ...domains.map((d, k) => ({ id: `d${k}`, label: d.replace(/ \(new domain\)$/, ""), direction: 0 as const }))],
        edges: domains.map((_, k) => ({ from: "q", to: `d${k}`, strength: "speculative" as const })),
      },
      insights: [
        { kind: "interpretation", title: "Make it specific to get numbers", detail: "Adding a size, a place and a time span (“…by 30% in India over 10 years”) lets WHAT IF? pick or build a quantitative model." },
        { kind: "assumption", title: "Every answer here would be speculation", detail: "Without a model, any outcome is a reasoned possibility. The AI explorer labels each one so you can see the difference." },
      ],
      assumptions: [{ text: "No model was run; nothing here is a result.", evidence: "speculative" }],
      limitations: this.limitations,
      sources: [],
      warnings: [],
    };
  },
  limitations: ["Structures the question only; doesn't produce outcomes without the AI explorer."],
};
