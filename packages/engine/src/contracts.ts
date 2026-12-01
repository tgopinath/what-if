/**
 * WHAT IF? — simulation contracts.
 *
 * Every model plugin implements `ModelPlugin`. The orchestrator never needs to
 * know what a plugin simulates: it reads the input schema to build controls,
 * calls `run` with validated inputs, and renders whatever the output declares.
 */

/* ---------- Evidence & reality check ---------- */

/** How much a finding can be trusted. Ordered from strongest to weakest. */
export type EvidenceClass =
  | "established"   // established scientific knowledge
  | "evidence"      // evidence-supported projection
  | "model"         // model-based estimate (numbers from this engine's equations)
  | "conditional"   // true only if the stated assumption holds
  | "speculative"   // plausible but not supported by a model or data
  | "fictional";    // a premise that is not physically real

export const EVIDENCE_LABEL: Record<EvidenceClass, string> = {
  established: "Established knowledge",
  evidence: "Evidence-supported projection",
  model: "Model-based estimate",
  conditional: "Conditional hypothetical",
  speculative: "Speculative possibility",
  fictional: "Fictional assumption",
};

/* ---------- Domains, modes, methods ---------- */

export type Mode =
  | "decision" | "science" | "forecast" | "history" | "invention"
  | "worldbuilder" | "system" | "learning" | "comparison" | "free";

export type ModelMethod =
  | "deterministic" | "physics" | "statistical" | "economic" | "population"
  | "ecological" | "agent-based" | "system-dynamics" | "discrete-event"
  | "monte-carlo" | "scenario" | "decision-tree" | "causal"
  | "counterfactual" | "qualitative" | "worldbuilding";

/* ---------- Inputs ---------- */

interface ParamBase {
  key: string;
  label: string;
  help?: string;
  group?: string;
}
export interface NumberParam extends ParamBase {
  kind: "number";
  unit?: string;
  min: number;
  max: number;
  step: number;
  default: number;
  /** Render on a log scale (useful for things like "number of trees"). */
  log?: boolean;
}
export interface SelectParam extends ParamBase {
  kind: "select";
  options: { value: string; label: string; help?: string }[];
  default: string;
}
export interface ToggleParam extends ParamBase {
  kind: "toggle";
  default: boolean;
}
export type ParamSpec = NumberParam | SelectParam | ToggleParam;
export type Inputs = Record<string, number | string | boolean>;

/* ---------- Outputs ---------- */

export interface Trace {
  /** Human-readable formula that produced the number. */
  formula: string;
  /** Values substituted into the formula. */
  values?: Record<string, number | string>;
}

export interface Metric {
  key: string;
  label: string;
  value: number | string;
  unit?: string;
  /** Value under the reference condition, for before/after comparison. */
  baseline?: number | string;
  evidence: EvidenceClass;
  trace: Trace;
}

export interface Series {
  key: string;
  label: string;
  unit?: string;
  points: { x: number; y: number; lo?: number; hi?: number }[];
}

export type Visual =
  | { kind: "line"; title: string; xLabel: string; yLabel: string; series: Series[]; band?: boolean; note?: string }
  | { kind: "bar"; title: string; categories: string[]; series: { key: string; label: string; values: number[] }[]; unit?: string; note?: string }
  | { kind: "pyramid"; title: string; groups: string[]; left: { label: string; values: number[] }; right: { label: string; values: number[] }; unit?: string; note?: string }
  | { kind: "orbit"; title: string; perihelion: number; aphelion: number | null; reference: number; note?: string }
  | { kind: "histogram"; title: string; bins: { x0: number; x1: number; count: number }[]; unit?: string; note?: string };

export type Horizon = "immediate" | "short" | "medium" | "long";
export const HORIZON_LABEL: Record<Horizon, string> = {
  immediate: "Immediately",
  short: "Short term",
  medium: "Medium term",
  long: "Long term",
};

export interface Consequence {
  id: string;
  horizon: Horizon;
  /** direct = caused by the change itself; indirect = caused by another consequence. */
  order: "direct" | "indirect" | "cascade" | "unintended";
  title: string;
  detail: string;
  evidence: EvidenceClass;
}

export interface CausalNode {
  id: string;
  label: string;
  /** -1 decreases, 1 increases, 0 changes in kind. */
  direction?: -1 | 0 | 1;
  /** Prompt to open this node as its own simulation. */
  whatIf?: string;
}
export interface CausalEdge {
  from: string;
  to: string;
  /** established = well-documented mechanism; speculative = plausible link. */
  strength: "established" | "likely" | "speculative";
  note?: string;
}
export interface CausalGraph {
  root: string;
  nodes: CausalNode[];
  edges: CausalEdge[];
}

export interface Insight {
  kind: "hidden-variable" | "dependency" | "trade-off" | "assumption" | "failure-point" | "rare" | "interpretation";
  title: string;
  detail: string;
}

export interface Assumption {
  text: string;
  evidence: EvidenceClass;
  source?: string;
}

export interface Source {
  label: string;
  /** Citation text; we only cite works we know exist. */
  citation: string;
  url?: string;
  year?: number;
}

export interface SimResult {
  pluginId: string;
  pluginVersion: string;
  scenarioId: string;
  inputs: Inputs;
  seed: number;
  /** One-paragraph answer to "what would happen?" */
  headline: string;
  metrics: Metric[];
  visuals: Visual[];
  consequences: Consequence[];
  unchanged: string[];
  graph: CausalGraph;
  insights: Insight[];
  assumptions: Assumption[];
  limitations: string[];
  sources: Source[];
  warnings: string[];
}

/* ---------- Scenarios ---------- */

export interface ScenarioDef {
  id: string;
  /** Adapted to the question: e.g. "Fast adoption" rather than "Optimistic". */
  label: string;
  role: "optimistic" | "baseline" | "pessimistic" | "unexpected" | "alternative" | "custom";
  description: string;
  overrides: Inputs;
}

/* ---------- Intent ---------- */

export interface Intent {
  question: string;
  /** What the user imagines changing. */
  change: string;
  realism: "real-world" | "scientific" | "historical" | "predictive" | "personal" | "fictional";
  mode: Mode;
  domains: string[];
  timeHorizon?: string;
  /** Values pulled from the question, keyed by plugin input key. */
  extracted: Inputs;
  /** Extra prose about what was read from the question. */
  notes: string[];
}

/* ---------- Plugin ---------- */

export interface ModelPlugin {
  id: string;
  version: string;
  title: string;
  /** Short description of what is actually modelled. */
  summary: string;
  domains: string[];
  methods: ModelMethod[];
  mode: Mode;
  /** Example questions this model answers well. */
  examples: string[];
  inputs: ParamSpec[];
  scenarios: ScenarioDef[];
  /**
   * How well this plugin fits a question, 0..1. Deterministic, fast, offline.
   * The AI interpreter may override this ranking when available.
   */
  match(question: string): number;
  /** Pull parameter values out of the question text. */
  extract(question: string): { inputs: Inputs; notes: string[] };
  run(inputs: Inputs, ctx: RunContext): SimResult;
  limitations: string[];
}

export interface RunContext {
  scenarioId: string;
  seed: number;
  /** The original question, for models that reason over text (qualitative explorer). */
  question?: string;
  domains?: string[];
}
