# WHAT IF? — Product & System Architecture

> If someone can imagine a possibility, WHAT IF? should help them explore what could happen —
> and be honest about how much of it is known.

This document is the first deliverable: architecture, question pipeline, plugin system,
contracts, database, user journeys, design system, screens and the phased plan. The
prototype in this repo implements the parts marked **built**.

---

## 1. Product architecture

```
┌─────────────────────────── Clients ───────────────────────────┐
│  Web: Next.js + TS + Tailwind (apps/web)      Android: Expo RN │  ← Phase 7
│  Home · Explore · Lab · Parallel Futures · My Sims · Discover  │
└──────────────┬───────────────────────────────┬─────────────────┘
               │ same TypeScript engine         │
┌──────────────▼───────────────┐   ┌────────────▼───────────────┐
│ @whatif/engine (packages/)    │   │ Server (Next API / Supabase │
│  interpret → classify →       │   │ Edge Functions)             │
│  extract → select → simulate  │   │  • AI explorer (OpenAI,     │
│  plugins: physics, population,│   │    structured outputs)      │
│  Monte Carlo, ecology,        │   │  • persistence, auth, RLS   │
│  climate, decisions, history, │   │  • heavy jobs → Python      │
│  open exploration             │   │    (NumPy/SciPy) workers    │
└───────────────────────────────┘   └────────────┬───────────────┘
                                                  │
                                   ┌──────────────▼──────────────┐
                                   │ Supabase Postgres + Storage  │
                                   │ sessions, versions, branches,│
                                   │ results, assumptions, sources│
                                   └──────────────────────────────┘
```

**Principles**

1. **AI orchestrates, models calculate.** Every number comes from a deterministic or seeded
   stochastic model in the engine. AI is used to interpret questions and to write qualitative
   explorations — never to produce figures.
2. **One engine, many runtimes.** The engine is pure TypeScript with no I/O, so it runs in the
   browser (instant sliders), in Edge Functions, and on Android unchanged.
3. **Plugins, not pages.** A new domain is a new plugin. The Lab renders any plugin from its
   schema; no UI is written per domain.
4. **Reproducible by construction.** A result is fully defined by
   `(pluginId, pluginVersion, inputs, scenarioId, seed)`.

## 2. Universal question-processing pipeline — **built** (`packages/engine/src/index.ts`)

| Step | What happens | Where |
|---|---|---|
| 0. Safety review | Flags hazard, self-harm, medical, financial, legal, political, individual-prediction. Hazard/self-harm route to safe qualitative mode only. | `safety.ts` |
| 1. Understand | Normalises "What if…", extracts *what changes*, realism (real-world / scientific / historical / predictive / personal / fictional), mode. Question text is never rewritten. | `interpret()` |
| 2. Classify | Lexicon across 23 discovery domains, multi-label. No match → a new **emergent domain** named from the question. | `domains.ts` |
| 3. Variables | Each plugin's `extract()` reads quantities ("₹1 lakh", "one million", "half as strong", "200 years") into its typed inputs and explains what it read. Missing values use labelled defaults. | plugins |
| 4. Choose method | Plugins score their fit (`match`). Top score ≥ 0.25 wins; near-ties are flagged as *ambiguous* and the UI asks "Did you mean…". Otherwise → open exploration. | `interpret()` |
| 5. Research | Plugins carry dated, real citations. Live retrieval (RAG) is Phase 5. | `sources` |
| 6. Simulate | Inputs validated & clamped to schema; scenario overrides applied; seeded run. | `simulate()` |
| 7. Visualise | Plugin declares visuals (line+band, bar, pyramid, orbit, histogram); UI picks the renderer. | `Visual` |
| 8. Explain | Headline, consequences by horizon & order, unchanged factors, causal graph, insights, reality check. | `SimResult` |

The optional AI layer (`apps/web/app/api/explore`) adds a qualitative exploration for questions
no plugin covers, constrained by a strict JSON schema with no numeric fields.

## 3. Simulation plugin system — **built** (`contracts.ts`)

```ts
interface ModelPlugin {
  id, version, title, summary
  domains: string[]                 // discovery categories it covers
  methods: ModelMethod[]            // physics, monte-carlo, population, counterfactual…
  mode: Mode                        // default experience (decision, science, history…)
  inputs: ParamSpec[]               // typed: number(min,max,step,unit,log) | select | toggle
  scenarios: ScenarioDef[]          // role-tagged; labels adapted to the question
  match(q): number                  // 0..1 fit, offline
  extract(q): { inputs, notes }     // values read from the question + explanation
  run(inputs, ctx): SimResult       // pure; ctx = { scenarioId, seed, question?, domains? }
  limitations: string[]
}
```

Registered plugins (each a fundamentally different kind of model):

| Plugin | Method | Real model |
|---|---|---|
| `physics.gravity-scale` | Physics, deterministic | Newtonian surface mechanics; vis-viva for instant change, adiabatic invariance for gradual; keeps "G changes" and "Earth's mass changes" separate |
| `society.cohort-population` | Population, system dynamics | Cohort-component projection, Gompertz mortality solved to target life expectancy |
| `business.startup-montecarlo` | Monte Carlo | 2,000 seeded cash-flow futures; survival curve, P10/P50/P90 bands |
| `ecology.tree-plantation` | Ecological, time-based | Survival cohort × logistic per-tree carbon; land & water |
| `earth.climate-ebm` | Physics, system dynamics | Two-layer energy-balance model (Held 2010), CO₂ forcing (Myhre 1998), ECS uncertainty band |
| `personal.career-paths` | Monte Carlo, decision tree | Three income paths with failure/fallback; Parallel Futures demo |
| `history.counterfactual` | Counterfactual, qualitative | Divergence points with real facts kept apart from speculation; no numbers |
| `explore.qualitative` | Qualitative | Structures any question; AI explorer when configured |

Validation lives in `packages/engine/test` (38 tests): physical limits (escape at exactly
f = 0.5, ECS equilibrium), solver accuracy, reproducibility from seed, monotone survival,
and the output contract for every plugin and scenario.

## 4. Input / output contracts — **built**

`SimResult` is the single output contract:

- `headline` — answers "what would happen?"
- `metrics[]` — value, unit, baseline, **evidence class**, and a **trace** (formula + substituted values). Nothing numeric is shown without a trace.
- `visuals[]` — typed visual specs.
- `consequences[]` — `horizon` (immediate/short/medium/long) × `order` (direct/indirect/cascade/unintended) × evidence.
- `unchanged[]` — what stays the same.
- `graph` — causal nodes (with direction and a follow-up `whatIf`) and edges (`established | likely | speculative`).
- `insights[]` — "You didn't think about this": hidden variables, dependencies, trade-offs, failure points, rare possibilities, alternative readings.
- `assumptions[]`, `limitations[]`, `sources[]`, `warnings[]`.
- Reproduction key: `pluginId`, `pluginVersion`, `scenarioId`, `inputs`, `seed`.

Evidence scale, used everywhere: established knowledge → evidence-supported projection →
model-based estimate → conditional hypothetical → speculative possibility → fictional assumption.

## 5. Database schema — **written** (`supabase/migrations/0001_init.sql`)

Registry: `simulation_domains`, `simulation_models (id, version)`, `simulation_templates`, `research_sources`.
User data: `simulation_sessions` → `simulation_versions` → `simulation_results`, `assumptions`,
`uncertainty_records`, `visualizations`, `model_execution_jobs`; `scenario_branches` (tree via
`parent_branch_id`), `saved_simulations`, `comparisons`, `user_feedback`, `profiles`.
JSONB for inputs/results; every version pins `model_id + model_version + seed`; results carry a
hash to verify reproduction. RLS: owners only, public sessions readable, results written by the
service role, registry admin-writable.

The prototype stores the same shapes in `localStorage` (`apps/web/lib/store.ts`) until Supabase is connected.

## 6. Core user journeys

1. **Curious question** — Home → type anything → Lab shows *what we understood*, picks a model, answers in one paragraph, then numbers (each traceable), charts, consequences over time, butterfly network, insights, reality check.
2. **Tune & branch** — move sliders (instant, in-browser) → switch scenarios (optimistic / baseline / pessimistic / unexpected / alternative / your scenario) → **Branch** → Parallel Futures compares branches side by side with shared vs. different assumptions.
3. **Follow the butterfly** — click any highlighted node in the causal network → it becomes a new simulation.
4. **Unusual question** — no model fits → open exploration: the deciding questions and domains, no invented numbers; optional AI exploration with every item evidence-labelled.
5. **Ambiguous question** — two models fit → "Did you mean…" chips; the original question is never silently changed.
6. **Sensitive question** — safety notice first; hazardous topics stay high-level and educational.
7. **Come back later** — My Simulations keeps version history (model@version · scenario · seed); reopen in the Lab exactly as saved.

## 7. Design system — **built** (`apps/web/app/globals.css`, `components/ui.tsx`)

- **Character**: ink on warm paper by day, ink-black by night; one electric indigo for "possibility". Serif display (*Instrument Serif*, italic for "What if…") for questions; *Inter Tight* for interface; *JetBrains Mono* for every number.
- **Tokens**: `--bg --surface --surface-2 --line --ink --ink-2 --ink-3 --accent --accent-soft`, chart series `--c1…--c4`, radius 14, one shadow. Full dark theme via `prefers-color-scheme` and a manual `data-theme` override.
- **Evidence colours** (fixed meaning): established green, evidence blue, model indigo, conditional amber, speculative orange, fictional purple — shown as a dot + label, never colour alone.
- **Components**: Button (primary/outline/ghost), Chip, Section card, Evidence badge, Metric tile (expands to formula), schema-driven Controls (slider, log slider, select, switch), Scenario tabs, Consequence timeline, Butterfly graph, Reality-check bar, charts (line+band, bar, pyramid, orbit, histogram).
- **Accessibility**: focus rings, labelled controls, `aria-valuetext` on sliders, keyboard-operable graph nodes, reduced-motion respected, layout works at 375 px with a bottom tab bar.

## 8. Main screens — **built**

| Screen | Route | Purpose |
|---|---|---|
| Home | `/` | Headline, universal input, cross-domain examples |
| Explore | `/explore` | Featured simulations by model kind; all domains with model coverage |
| Simulation Lab | `/lab` | The workspace described above |
| Parallel Futures | `/futures` | Up to four branches/scenarios compared over time + outcome table |
| My Simulations | `/my` | Saved sessions, versions, branches |
| Discover | `/discover` | Thought experiments, "Surprise me" |
| Profile | `/profile` | Account status, theme, export/delete data |
| Model registry | `/admin` | Every plugin's contract, scenarios, limits (admin seed) |

## 9. Phased implementation plan

| Phase | Scope | Status |
|---|---|---|
| 1 Universal foundation | Landing, input, intent, domains, simulation creation, saved sessions | **Built** (local storage). Remaining: Supabase Auth + storage adapter using the migration |
| 2 Core framework | Deterministic, time-based, scenario, statistical (Monte Carlo), qualitative | **Built** |
| 3 Cross-domain examples | Gravity, population, startup, trees, climate, career, alt history | **Built** (house construction next) |
| 4 Interactive lab | Dynamic controls, timeline, charts, branching, parallel futures, butterfly | **Built** (event injection on a timeline next) |
| 5 Advanced AI | AI intent/model selection over `catalog()`, research retrieval with dated sources, uncertainty analysis | Qualitative AI explorer built; rest pending |
| 6 Creative & scientific | World builder, invention lab, Python solvers, spatial/3D, maps | Pending |
| 7 Mobile & scale | Expo app on the shared engine, sync, background jobs, notifications | Pending |

**Adding a model** = create `packages/engine/src/plugins/<name>.ts` implementing `ModelPlugin`,
`register()` it in `index.ts`, add tests. The Lab, Parallel Futures, registry and persistence work unchanged.
