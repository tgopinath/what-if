import { DOMAIN_LEXICON_NAMES, catalogFor } from "@/lib/catalog";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { EXAMPLES } from "@/lib/examples";

export default function Explore() {
  const kinds = [...new Set(EXAMPLES.map((e) => e.kind))];
  return (
    <div className="rise">
      <PageHeader title="Explore" subtitle="Featured simulations across fundamentally different kinds of models — physics, populations, money, ecosystems, climate, life choices and history." />

      <div className="flex flex-col gap-10">
        {kinds.map((k) => (
          <section key={k}>
            <h2 className="eyebrow mb-3">{k === "Open" ? "Open questions — qualitative exploration" : `${k} models`}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {EXAMPLES.filter((e) => e.kind === k).map((e) => (
                <li key={e.q}>
                  <Link href={`/lab?q=${encodeURIComponent(e.q)}`} className="card block h-full p-4 transition-colors hover:border-accent">
                    <span className="font-display text-xl leading-snug text-ink">{e.q}</span>
                    <span className="mt-3 block text-xs text-ink-3">{e.domain}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section>
          <h2 className="eyebrow mb-1">Every domain</h2>
          <p className="mb-4 text-sm text-ink-2">Domains are for discovery, not limits. Questions outside them get a new domain of their own.</p>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {DOMAIN_LEXICON_NAMES.map((d) => {
              const models = catalogFor(d);
              return (
                <li key={d} className="rounded-xl border border-line bg-surface p-3">
                  <div className="text-[13.5px] font-medium text-ink">{d}</div>
                  <div className="mt-1 text-xs text-ink-3">{models.length ? models.join(", ") : "Qualitative exploration"}</div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-xl border border-dashed border-line-strong p-5 text-sm text-ink-2">
          <b className="text-ink">Community explorations</b> arrive with accounts (Phase 1 in the roadmap): people will be able to publish simulations, and others can branch them.
        </section>
      </div>
    </div>
  );
}
