import { catalog } from "@whatif/engine";
import { Chip, PageHeader, Section } from "@/components/ui";

export default function Admin() {
  const models = catalog();
  return (
    <div className="rise">
      <PageHeader title="Model registry" subtitle="Every simulation plugin registered in the engine: its contract, scenarios and known limits. New domains are added by registering a plugin — no UI changes needed." />
      <div className="grid gap-5 xl:grid-cols-2">
        {models.map((m) => (
          <Section key={m.id} eyebrow={`${m.id} · v${m.version}`} title={m.title}>
            <p className="text-[13px] text-ink-2">{m.summary}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{m.methods.map((x) => <Chip key={x}>{x}</Chip>)}<Chip>mode: {m.mode}</Chip></div>
            <dl className="mt-4 grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 text-[12.5px]">
              <dt className="text-ink-3">Domains</dt><dd className="text-ink-2">{m.domains.join(", ")}</dd>
              <dt className="text-ink-3">Inputs</dt><dd className="num text-ink-2">{m.inputs.map((i) => i.key).join(", ") || "—"}</dd>
              <dt className="text-ink-3">Scenarios</dt><dd className="text-ink-2">{m.scenarios.map((s) => `${s.label} (${s.role})`).join(", ")}</dd>
              <dt className="text-ink-3">Limitations</dt><dd className="text-ink-2">{m.limitations.join(" ")}</dd>
            </dl>
          </Section>
        ))}
      </div>
      <p className="mt-6 text-sm text-ink-2">Community posts are moderated on the <a href="/moderate" className="text-accent hover:underline">moderation page</a>.</p>
      <p className="mt-3 text-xs text-ink-3">Validation: each plugin is covered by <code className="num">packages/engine/test</code> — physical limits, solver accuracy, reproducibility from seed, and the output contract (every number has a formula; every graph edge has both nodes).</p>
    </div>
  );
}
