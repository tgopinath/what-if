import Link from "next/link";
import { AskBox } from "@/components/ask";
import { EXAMPLES } from "@/lib/examples";

export default function Home() {
  return (
    <div className="mx-auto max-w-4xl pt-6 sm:pt-16">
      <div className="rise">
        <p className="eyebrow mb-5">Possibility · Reality · Consequence</p>
        <h1 className="font-display text-[44px] leading-[1.02] text-ink sm:text-[76px]">
          What if <em className="text-accent">anything</em> was possible to explore?
        </h1>
        <p className="mt-5 text-lg text-ink-2">Ask anything. Explore everything.</p>
      </div>

      <div className="rise mt-10" style={{ animationDelay: "80ms" }}>
        <AskBox autoFocus />
        <p className="mt-3 px-2 text-xs text-ink-3">
          Questions with a validated model get real numbers you can trace back to equations. Anything else gets a clearly labelled qualitative exploration — never made-up figures.
        </p>
      </div>

      <div className="rise mt-14" style={{ animationDelay: "160ms" }}>
        <div className="eyebrow mb-4">Try one</div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {EXAMPLES.slice(0, 8).map((e) => (
            <li key={e.q}>
              <Link href={`/lab?q=${encodeURIComponent(e.q)}`} className="card group flex h-full flex-col justify-between gap-4 p-4 transition-colors hover:border-accent">
                <span className="font-display text-[22px] leading-snug text-ink">{e.q}</span>
                <span className="flex items-center justify-between text-xs text-ink-3">
                  <span>{e.domain}</span>
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-ink-2 group-hover:bg-accent-soft">{e.kind}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
