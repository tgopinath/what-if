"use client";
import { getPlugin } from "@whatif/engine";
import { GitBranch, Trash2 } from "lucide-react";
import Link from "next/link";
import { Chip, PageHeader, Section } from "@/components/ui";
import { store, useSims } from "@/lib/store";

export default function MySimulations() {
  const sims = useSims();
  return (
    <div className="rise">
      <PageHeader title="My Simulations" subtitle="Saved explorations, with every version's exact model, inputs and seed so results can be reproduced." />
      {!sims.length && (
        <Section><p className="text-ink-2">Nothing saved yet. Press <b>Save</b> in the <Link href="/lab" className="text-accent hover:underline">Simulation Lab</Link> to keep an exploration here.</p></Section>
      )}
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sims.map((s) => (
          <li key={s.id} className="card flex flex-col gap-3 p-5">
            <div className="flex items-start justify-between gap-3">
              <Link href={`/lab?id=${s.id}`} className="font-display text-[22px] leading-snug text-ink hover:text-accent">{s.question}</Link>
              <button aria-label="Delete simulation" onClick={() => confirm("Delete this simulation and its branches? This can't be undone.") && store.remove(s.id)} className="cursor-pointer p-1 text-ink-3 hover:text-ink"><Trash2 size={15} /></button>
            </div>
            <div className="flex flex-wrap gap-1.5"><Chip>{getPlugin(s.pluginId).title}</Chip>{s.domains.slice(0, 2).map((d) => <Chip key={d}>{d}</Chip>)}</div>
            <div className="mt-auto flex items-center justify-between text-xs text-ink-3">
              <span>{s.versions.length} version{s.versions.length === 1 ? "" : "s"} · updated {new Date(s.updatedAt).toLocaleDateString()}</span>
              {s.branches.length > 0 && <Link href={`/futures?id=${s.id}`} className="flex items-center gap-1 text-accent hover:underline"><GitBranch size={12} /> {s.branches.length} branch{s.branches.length === 1 ? "" : "es"}</Link>}
            </div>
            {s.versions.length > 0 && (
              <details className="text-xs text-ink-3">
                <summary className="cursor-pointer">Version history</summary>
                <ul className="num mt-2 flex flex-col gap-1">
                  {s.versions.slice().reverse().map((v) => <li key={v.id}>{new Date(v.createdAt).toLocaleString()} · {v.pluginId}@{v.pluginVersion} · {v.scenarioId} · seed {v.seed}</li>)}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
