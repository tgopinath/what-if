import type { Inputs, Intent, Mode, ModelPlugin, SimResult } from "./contracts";
import { classify } from "./domains";
import { career } from "./plugins/career";
import { climate } from "./plugins/climate";
import { explore } from "./plugins/explore";
import { gravity } from "./plugins/gravity";
import { history } from "./plugins/history";
import { population } from "./plugins/population";
import { startup } from "./plugins/startup";
import { trees } from "./plugins/trees";
import { review, type SafetyReview } from "./safety";
import { defaults, validate } from "./util";

export * from "./contracts";
export { classify, DOMAIN_LEXICON } from "./domains";
export { review } from "./safety";
export type { SafetyReview } from "./safety";
export { defaults, validate } from "./util";
export { toStory, storyEvidenceLabel } from "./story";
export type { StoryPart } from "./story";
export { ACHIEVEMENTS, achievements, newlyEarned } from "./achievements";
export type { Achievement, AchievementStatus, ActivityStats } from "./achievements";

/* ---------- Plugin registry ---------- */

const registry = new Map<string, ModelPlugin>();
export function register(p: ModelPlugin) {
  if (registry.has(p.id)) throw new Error(`Plugin ${p.id} already registered`);
  registry.set(p.id, p);
}
[gravity, population, startup, trees, climate, career, history, explore].forEach(register);

export const plugins = () => [...registry.values()];
export const getPlugin = (id: string) => {
  const p = registry.get(id);
  if (!p) throw new Error(`Unknown model: ${id}`);
  return p;
};
export const FALLBACK_ID = explore.id;

/* ---------- Step 1–3: understand, classify, extract ---------- */

function detectMode(q: string, plugin: ModelPlugin): Mode {
  if (/magic|dragon|wizard|fictional|fantasy|invented world|superpower/i.test(q)) return "worldbuilder";
  if (/invent|design a|prototype|build a (machine|device|robot)/i.test(q)) return "invention";
  if (/\bor\b.*\?|compare|versus|\bvs\b|different career|choose/i.test(q)) return "comparison";
  if (/explain|why does|how does|teach/i.test(q)) return "learning";
  return plugin.mode;
}

function realism(q: string, mode: Mode): Intent["realism"] {
  if (mode === "worldbuilder") return "fictional";
  if (mode === "history") return "historical";
  if (/\bI\b|\bmy\b/.test(q)) return "personal";
  if (/will|future|by 20\d\d|next (decade|century)/i.test(q)) return "predictive";
  if (/gravity|speed of light|physics|rotat|photosynth|orbit/i.test(q)) return "scientific";
  return "real-world";
}

export interface Interpretation {
  intent: Intent;
  /** Plugins ranked by fit, best first. Always ends with the open explorer. */
  ranked: { id: string; title: string; score: number }[];
  chosen: string;
  /** True when two models fit almost equally — the UI asks the user which they meant. */
  ambiguous: boolean;
  safety: SafetyReview;
}

export function interpret(question: string): Interpretation {
  const q = question.trim().replace(/^what if\s*/i, "What if ");
  const safety = review(q);
  const ranked = plugins()
    .map((p) => ({ id: p.id, title: p.title, score: p.id === FALLBACK_ID ? 0.05 : p.match(q) }))
    .sort((a, b) => b.score - a.score);
  const top = ranked[0];
  let chosen = top.score >= 0.25 ? top.id : FALLBACK_ID;
  if (safety.flags.includes("hazard") || safety.flags.includes("self-harm")) chosen = FALLBACK_ID;
  const plugin = getPlugin(chosen);
  const ex = plugin.extract(q);
  const { domains } = classify(q);
  const mergedDomains = [...new Set([...domains, ...(chosen === FALLBACK_ID ? [] : plugin.domains)])].slice(0, 6);
  const mode = detectMode(q, plugin);
  const change = q.replace(/^What if\s*/i, "").replace(/\?+$/, "");
  return {
    intent: {
      question: q,
      change: change.charAt(0).toUpperCase() + change.slice(1),
      realism: realism(q, mode),
      mode,
      domains: mergedDomains,
      extracted: ex.inputs,
      notes: ex.notes,
    },
    ranked,
    chosen,
    ambiguous: ranked.length > 2 && ranked[0].score >= 0.25 && ranked[1].score >= 0.25 && ranked[0].score - ranked[1].score < 0.1,
    safety,
  };
}

/* ---------- Step 6: simulate ---------- */

export interface SimRequest {
  pluginId: string;
  inputs?: Inputs;
  scenarioId?: string;
  seed?: number;
  question?: string;
  domains?: string[];
}

/** Run one scenario. Scenario overrides apply on top of the user's inputs; everything is validated against the schema. */
export function simulate(req: SimRequest): SimResult {
  const p = getPlugin(req.pluginId);
  const scenarioId = req.scenarioId ?? "baseline";
  const sc = p.scenarios.find((s) => s.id === scenarioId);
  const merged = validate(p.inputs, { ...defaults(p.inputs), ...(req.inputs ?? {}), ...(sc?.overrides ?? {}) });
  return p.run(merged, { scenarioId, seed: req.seed ?? 42, question: req.question, domains: req.domains });
}

/** Run every scenario a plugin defines — used for comparisons and Parallel Futures. */
export function simulateAll(req: Omit<SimRequest, "scenarioId">) {
  return getPlugin(req.pluginId).scenarios.map((s) => simulate({ ...req, scenarioId: s.id }));
}

/** A JSON-serialisable description of every plugin, for the admin registry and the AI model selector. */
export function catalog() {
  return plugins().map(({ id, version, title, summary, domains, methods, mode, examples, inputs, scenarios, limitations }) => ({ id, version, title, summary, domains, methods, mode, examples, inputs, scenarios, limitations }));
}
export { LIMITS as SHARE_LIMITS, AUTO_HIDE_REPORTS, REPORT_REASONS, normalizePost, checkPost, postId, isPostId, afterReport } from "./community";
export type { SharedPost, ShareProblem, PostStatus, ReportReason } from "./community";
