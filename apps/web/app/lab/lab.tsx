"use client";
import { defaults, getPlugin, interpret, plugins, simulate, type Inputs, type Mode, type SimResult } from "@whatif/engine";

const hasPlugin = (id: string) => plugins().some((p) => p.id === id);
import clsx from "clsx";
import { AlertTriangle, Bookmark, Check, Dices, GitBranch, Globe2, RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AskBox } from "@/components/ask";
import { Butterfly } from "@/components/butterfly";
import { VisualView } from "@/components/charts";
import { Controls } from "@/components/controls";
import { Consequences, Insights, Metrics, RealityCheck } from "@/components/panels";
import { Button, Chip, Section } from "@/components/ui";
import { store, type SavedSim } from "@/lib/store";
import { progress } from "@/lib/progress";
import { StoryView } from "@/components/story";
import { ShareSheet } from "@/components/community";
import { getPost } from "@/lib/community";

const MODES: { id: Mode; label: string }[] = [
  { id: "decision", label: "Real-world decision" }, { id: "science", label: "Scientific exploration" }, { id: "forecast", label: "Future forecasting" },
  { id: "history", label: "Alternate history" }, { id: "invention", label: "Invention lab" }, { id: "worldbuilder", label: "World builder" },
  { id: "system", label: "System experiment" }, { id: "learning", label: "Learning mode" }, { id: "comparison", label: "Decision comparison" }, { id: "free", label: "Free exploration" },
];
const METHOD_LABEL: Record<string, string> = {
  physics: "Physics-based model", deterministic: "Deterministic calculation", population: "Population model", "system-dynamics": "System dynamics",
  "monte-carlo": "Monte Carlo simulation", economic: "Economic model", ecological: "Ecological model", scenario: "Scenario analysis",
  "decision-tree": "Decision tree", counterfactual: "Historical counterfactual", qualitative: "Qualitative reasoning", causal: "Causal modelling", worldbuilding: "Creative worldbuilding",
};

export function Lab() {
  const params = useSearchParams();
  const router = useRouter();
  const savedParam = params.get("id");
  const sharedParam = params.get("shared");
  // undefined = not loaded yet; null = no saved simulation
  const [saved, setSaved] = useState<SavedSim | null | undefined>(savedParam || sharedParam ? undefined : null);
  const [sharedError, setSharedError] = useState<string | null>(null);
  useEffect(() => {
    if (sharedParam && !savedParam) {
      // A community post: the question and the poster's model settings, re-run here (it isn't added to My Simulations).
      let live = true;
      setSaved(undefined);
      getPost(sharedParam)
        .then((p) => {
          if (!live) return;
          if (!p) { setSharedError("This post isn't available. It may have been removed."); setSaved(null); return; }
          const at = new Date(p.createdAt).toISOString();
          setSaved({ id: `shared:${p.id}`, question: p.question, pluginId: p.pluginId, title: p.title, domains: p.domains, branches: [], createdAt: at, updatedAt: at,
            versions: [{ id: p.id, pluginId: p.pluginId, pluginVersion: p.pluginVersion, inputs: p.inputs, scenarioId: p.scenarioId, seed: p.seed, createdAt: at }] });
        })
        .catch((e: Error) => { if (live) { setSharedError(e.message); setSaved(null); } });
      return () => { live = false; };
    }
    setSaved(savedParam ? store.get(savedParam) ?? null : null);
  }, [savedParam, sharedParam]);
  const isShared = !!saved?.id.startsWith("shared:");
  const question = saved?.question ?? params.get("q") ?? "";
  const liveId = useRef<string | null>(null);

  const interp = useMemo(() => (question ? interpret(question) : null), [question]);
  const [pluginId, setPluginId] = useState<string>("");
  const [mode, setMode] = useState<Mode>("free");
  const [inputs, setInputs] = useState<Inputs>({});
  const [scenarioId, setScenarioId] = useState("baseline");
  const [seed, setSeed] = useState(42);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [ai, setAi] = useState<{ status: "idle" | "loading" | "error" | "off"; result?: Partial<SimResult>; error?: string }>({ status: "idle" });

  const startInputs = (id: string) => {
    const p = getPlugin(id);
    return { ...defaults(p.inputs), ...(id === interp?.chosen ? interp.intent.extracted : p.extract(question).inputs) };
  };

  // Load a question or a saved simulation.
  useEffect(() => {
    if (!interp || saved === undefined) return;
    if (saved && saved.id === liveId.current) return; // we just saved this session; keep the user's current state
    liveId.current = saved?.id ?? null;
    const last = saved?.versions.at(-1);
    const id = saved?.pluginId && hasPlugin(saved.pluginId) ? saved.pluginId : interp.chosen;
    setPluginId(id);
    setMode(interp.intent.mode);
    setInputs(last?.inputs ?? startInputs(id));
    setScenarioId(last?.scenarioId ?? "baseline");
    setSeed(last?.seed ?? 42);
    setSavedId(saved && !saved.id.startsWith("shared:") ? saved.id : null);
    setAi({ status: "idle" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interp, saved]);

  const plugin = pluginId ? getPlugin(pluginId) : null;
  const [asStory, setAsStory] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  useEffect(() => {
    if (interp && pluginId) progress.asked(interp.intent.question, interp.intent.domains, pluginId);
  }, [interp, pluginId]);
  const deferred = useDeferredValue(inputs);
  const result = useMemo(() => {
    if (!plugin || !interp) return null;
    try {
      return simulate({ pluginId: plugin.id, inputs: deferred, scenarioId, seed, question: interp.intent.question, domains: interp.intent.domains });
    } catch (e) {
      console.error(e);
      return null;
    }
  }, [plugin, deferred, scenarioId, seed, interp]);

  const shown: SimResult | null = result && ai.result ? { ...result, ...ai.result } as SimResult : result;
  const scenario = plugin?.scenarios.find((s) => s.id === scenarioId);
  const effective = plugin ? { ...inputs, ...(scenario?.overrides ?? {}) } : inputs;
  const changed = new Set(plugin ? Object.keys(defaults(plugin.inputs)).filter((k) => String(effective[k]) !== String(startInputs(plugin.id)[k])) : []);

  useEffect(() => {
    if (pluginId !== "explore.qualitative") return;
    fetch("/api/explore").then((r) => r.json()).then((j) => { if (!j.configured) setAi({ status: "off" }); }).catch(() => setAi({ status: "off" }));
  }, [pluginId]);

  if (saved === undefined) return <p className="text-ink-3">Opening your simulation…</p>;
  if (!question && sharedError) {
    return (
      <div className="mx-auto max-w-3xl pt-10">
        <p className="eyebrow mb-3">Community</p>
        <h1 className="mb-3 font-display text-4xl text-ink">{sharedError}</h1>
        <Link href="/discover" className="text-accent underline-offset-2 hover:underline">Back to Discover</Link>
      </div>
    );
  }
  if (!question) {
    return (
      <div className="mx-auto max-w-3xl pt-10">
        <p className="eyebrow mb-3">Simulation Lab</p>
        <h1 className="mb-6 font-display text-5xl text-ink">Start with a question.</h1>
        <AskBox autoFocus />
      </div>
    );
  }
  if (!interp || !plugin || !shown) return <p className="text-ink-3">Setting up the simulation…</p>;

  const notify = (m: string) => { setFlash(m); setTimeout(() => setFlash(null), 2200); };
  const ensureSaved = () => {
    if (savedId) return savedId;
    const s = store.create({ question: interp.intent.question, pluginId: plugin.id, title: plugin.title, domains: interp.intent.domains, versions: [], branches: [] });
    setSavedId(s.id);
    liveId.current = s.id;
    router.replace(`/lab?id=${s.id}`, { scroll: false });
    return s.id;
  };
  const save = () => {
    const id = ensureSaved();
    progress.around(() => store.addVersion(id, { pluginId: plugin.id, pluginVersion: plugin.version, inputs: effective, scenarioId, seed }));
    notify("Saved to My Simulations");
  };
  const branch = () => {
    const id = ensureSaved();
    const s = store.get(id);
    progress.around(() => store.addBranch(id, { name: `${scenario?.label ?? "Custom"} #${(s?.branches.length ?? 0) + 1}`, inputs: effective, scenarioId, seed }));
    notify("Branched — compare it in Parallel Futures");
  };
  const reset = () => { setInputs(startInputs(plugin.id)); setScenarioId("baseline"); setSeed(42); setAi({ status: "idle" }); };
  const switchModel = (id: string) => { setPluginId(id); setInputs(startInputs(id)); setScenarioId("baseline"); setAi({ status: "idle" }); };
  const runAi = async () => {
    setAi({ status: "loading" });
    try {
      const r = await fetch("/api/explore", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: interp.intent.question, domains: interp.intent.domains }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "AI exploration failed");
      setAi({ status: "idle", result: j.result });
    } catch (e) {
      setAi({ status: "error", error: (e as Error).message });
    }
  };

  const alternatives = interp.ranked.filter((r) => r.id !== plugin.id && r.score >= 0.2).slice(0, 2);
  const methodText = `${plugin.title}: ${plugin.summary} Methods: ${plugin.methods.map((m) => METHOD_LABEL[m] ?? m).join(", ")}.`;

  return (
    <div className="rise">
      {/* ---------- Question & understanding ---------- */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-4xl">
          <p className="eyebrow mb-2">Simulation Lab · {plugin.title}</p>
          <h1 className="font-display text-[34px] leading-[1.08] text-ink sm:text-[46px]">{interp.intent.question}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={reset} title="Back to the original scenario"><RotateCcw size={14} /> Reset</Button>
          {plugin.methods.includes("monte-carlo") && <Button variant="outline" size="sm" onClick={() => setSeed((s) => s + 1)} title="Run a new random set of futures"><Dices size={14} /> Replay</Button>}
          <Button variant="outline" size="sm" onClick={branch}><GitBranch size={14} /> Branch</Button>
          <Button variant="outline" size="sm" onClick={() => setShareOpen(true)} title="Share this question and your settings on Discover"><Globe2 size={14} /> Share</Button>
          <Button size="sm" onClick={save}><Bookmark size={14} /> Save</Button>
        </div>
      </div>
      {isShared && (
        <p className="mb-5 rounded-xl border border-line bg-surface-2 p-3 text-[13px] text-ink-2">
          Shared by the community. These are the poster&apos;s settings, re-run on this device; change anything to explore further, and Save to keep your own copy.
        </p>
      )}
      <ShareSheet open={shareOpen} onClose={() => setShareOpen(false)}
        post={{ question: interp.intent.question, title: plugin.title, pluginId: plugin.id, pluginVersion: plugin.version, inputs: effective, scenarioId, seed, domains: interp.intent.domains }} />

      {interp.safety.notices.length > 0 && (
        <div className={clsx("mb-5 flex gap-3 rounded-xl border p-3.5 text-[13px]", interp.safety.level === "restricted" ? "border-[var(--ev-speculative)] bg-surface" : "border-line bg-surface-2")}>
          <AlertTriangle size={16} className="mt-0.5 shrink-0" style={{ color: interp.safety.level === "restricted" ? "var(--ev-speculative)" : "var(--ev-conditional)" }} />
          <ul className="flex flex-col gap-1 text-ink-2">{interp.safety.notices.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      )}

      <div className="card mb-6 grid gap-5 p-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="eyebrow">What we understood</div>
          <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 text-[13px]">
            <dt className="text-ink-3">What changes</dt><dd className="text-ink">{interp.intent.change}</dd>
            <dt className="text-ink-3">Kind of question</dt><dd className="capitalize text-ink">{interp.intent.realism.replace("-", " ")}</dd>
            <dt className="text-ink-3">Model</dt><dd className="text-ink">{plugin.methods.map((m) => METHOD_LABEL[m] ?? m).join(" + ")}</dd>
          </dl>
          {interp.intent.notes.length > 0 && <ul className="text-[12.5px] text-ink-2">{interp.intent.notes.map((n) => <li key={n}>· {n}</li>)}</ul>}
          <div className="flex flex-wrap gap-1.5">{interp.intent.domains.map((d) => <Chip key={d}>{d}</Chip>)}</div>
        </div>
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="mode" className="eyebrow mb-1.5 block">Mode</label>
            <select id="mode" value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="h-9 w-full cursor-pointer rounded-lg border border-line bg-surface px-2.5 text-[13px] text-ink">
              {MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            {mode === "learning" && <p className="mt-1.5 text-[12px] text-ink-3">Learning mode: open any number below to see the equation behind it.</p>}
          </div>
          {(alternatives.length > 0 || plugin.id !== interp.chosen) && (
            <div>
              <div className="eyebrow mb-1.5">{interp.ambiguous ? "Did you mean…" : "Other ways to read it"}</div>
              <div className="flex flex-wrap gap-1.5">
                {plugin.id !== interp.chosen && <Chip onClick={() => switchModel(interp.chosen)}>↩ {getPlugin(interp.chosen).title}</Chip>}
                {alternatives.map((a) => <Chip key={a.id} onClick={() => switchModel(a.id)}>{a.title}</Chip>)}
                {plugin.id !== "explore.qualitative" && <Chip onClick={() => switchModel("explore.qualitative")}>Open exploration</Chip>}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ---------- Scenarios ---------- */}
      <div className="mb-6 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Scenarios">
        {[...plugin.scenarios, { id: "custom", role: "custom", label: "Your scenario", description: "Only your own settings — no scenario changes applied.", overrides: {} }].map((s) => (
          <button key={s.id} role="tab" aria-selected={s.id === scenarioId} onClick={() => setScenarioId(s.id)}
            className={clsx("w-[220px] shrink-0 cursor-pointer rounded-xl border p-3 text-left transition-colors", s.id === scenarioId ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong")}>
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-3">{s.role}</div>
            <div className="text-[13.5px] font-semibold text-ink">{s.label}</div>
            <div className="mt-0.5 line-clamp-2 text-[11.5px] text-ink-2">{s.description}</div>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* ---------- Controls ---------- */}
        <aside className="order-2 lg:order-none lg:sticky lg:top-6 lg:self-start">
          <Section eyebrow="Variables" title="Change the conditions">
            <Controls spec={plugin.inputs} values={effective} changed={changed}
              onChange={(k, v) => {
                // Editing a variable the scenario overrides turns the run into your own scenario.
                const overridden = !!scenario && k in scenario.overrides;
                if (overridden) setScenarioId("custom");
                setInputs((p) => ({ ...p, ...(overridden ? scenario!.overrides : {}), [k]: v }));
              }} />
          </Section>
        </aside>

        {/* ---------- Results ---------- */}
        <div className="flex min-w-0 flex-col gap-6">
          <Section eyebrow="What would happen" action={plugin.id === "explore.qualitative" && ai.status !== "off" ? (
            <Button size="sm" variant="outline" onClick={runAi} disabled={ai.status === "loading"}><Sparkles size={14} /> {ai.status === "loading" ? "Exploring…" : ai.result ? "Explore again" : "Explore with AI"}</Button>
          ) : null}>
            <p className="text-[17px] leading-relaxed text-ink">{shown.headline}</p>
            {ai.status === "off" && plugin.id === "explore.qualitative" && <p className="mt-3 text-[12.5px] text-ink-3">AI exploration is off: add OPENAI_API_KEY to apps/web/.env.local to generate a labelled qualitative exploration.</p>}
            {ai.status === "error" && <p className="mt-3 text-[12.5px]" style={{ color: "var(--ev-speculative)" }}>{ai.error}</p>}
            {ai.result && <p className="mt-3 text-[12.5px] text-ink-3">Generated by the AI explorer. Every item is qualitative and labelled with its evidence level; no numbers were produced.</p>}
            {shown.warnings.length > 0 && <ul className="mt-3 text-[12.5px] text-ink-3">{shown.warnings.map((w) => <li key={w}>· {w}</li>)}</ul>}
          </Section>

          {shown.metrics.length > 0 && (
            <div>
              <div className="eyebrow mb-2 px-1">Key results · tap any number for its calculation</div>
              <Metrics metrics={shown.metrics} />
            </div>
          )}

          {shown.visuals.length > 0 && (
            <div className="grid gap-6 xl:grid-cols-2">
              {shown.visuals.map((v) => <Section key={v.title}><VisualView v={v} /></Section>)}
            </div>
          )}

          <Section eyebrow="Consequences" title="How it unfolds over time" action={
            <div className="flex gap-1" role="radiogroup" aria-label="How to show the consequences">
              <Button size="sm" variant={asStory ? "ghost" : "outline"} role="radio" aria-checked={!asStory} onClick={() => setAsStory(false)}>Timeline</Button>
              <Button size="sm" variant={asStory ? "outline" : "ghost"} role="radio" aria-checked={asStory} onClick={() => { if (!asStory) progress.readStory(); setAsStory(true); }}>Story</Button>
            </div>
          }>
            {asStory ? <StoryView result={shown} question={interp.intent.question} /> : <Consequences result={shown} />}
          </Section>

          <Section eyebrow="Butterfly effect" title="What this change touches">
            <Butterfly graph={shown.graph} />
          </Section>

          <div className="grid gap-6 xl:grid-cols-2">
            <Section eyebrow="You didn't think about this" title="Hidden variables & trade-offs"><Insights result={shown} /></Section>
            <Section eyebrow="Reality check" title="How much to trust this"><RealityCheck result={shown} method={methodText} /></Section>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[13px] text-ink-2">
            Next:
            {savedId ? <Link href={`/futures?id=${savedId}`} className="text-accent underline-offset-2 hover:underline">Compare branches in Parallel Futures →</Link> : <button className="cursor-pointer text-accent hover:underline" onClick={branch}>Branch this future to compare →</button>}
          </div>
        </div>
      </div>

      {flash && (
        <div role="status" className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] text-bg shadow-lg md:bottom-8">
          <Check size={14} /> {flash}
        </div>
      )}
    </div>
  );
}
