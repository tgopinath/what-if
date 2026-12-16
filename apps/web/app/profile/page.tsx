"use client";
import { useEffect, useState } from "react";
import { Button, PageHeader, Section } from "@/components/ui";
import { store, useSims } from "@/lib/store";
import { useAchievements } from "@/lib/progress";
import { Trophy } from "lucide-react";

type Theme = "system" | "light" | "dark";

export default function Profile() {
  const sims = useSims();
  const goals = useAchievements();
  const done = goals.filter((g) => g.done).length;
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    try { setTheme((localStorage.getItem("whatif.theme") as Theme) ?? "system"); } catch { /* ignore */ }
  }, []);
  const apply = (t: Theme) => {
    setTheme(t);
    if (t === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("whatif.theme", t); } catch { /* ignore */ }
  };
  const exportData = () => {
    const blob = new Blob([JSON.stringify(store.all(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "what-if-simulations.json";
    a.click();
  };
  const supabase = !!process.env.NEXT_PUBLIC_SUPABASE_URL;

  return (
    <div className="rise max-w-3xl">
      <PageHeader title="Profile" subtitle="Your preferences and your data." />
      <div className="flex flex-col gap-6">
        <Section eyebrow="Account" title={supabase ? "Signed out" : "Local mode"}>
          <p className="text-sm text-ink-2">
            {supabase
              ? "Sign-in with Supabase Auth syncs simulations between web and Android."
              : "Accounts aren't connected yet, so simulations are kept in this browser only. Connecting Supabase (see the README) adds sign-in and sync."}
          </p>
        </Section>
        <Section eyebrow="Goals and achievements" title={`${done} of ${goals.length} earned`}>
          <p className="mb-4 text-sm text-ink-2">Goals reward exploring well: asking, branching, comparing and checking the maths. They're worked out in this browser.</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {goals.map((g) => (
              <li key={g.id} className={`flex items-center gap-3 rounded-xl border p-3 ${g.done ? "border-accent bg-accent-soft" : "border-line"}`}>
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${g.done ? "bg-accent text-accent-ink" : "bg-surface-2 text-ink-3"}`}><Trophy size={16} aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-ink">{g.title}</div>
                  <div className="text-[12px] text-ink-2">{g.goal}</div>
                  {!g.done && g.target > 1 && (
                    <div className="mt-1.5 h-1.5 rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={g.target} aria-valuenow={g.value} aria-label={`${g.title}: ${g.value} of ${g.target}`}>
                      <div className="h-1.5 rounded-full bg-accent" style={{ width: `${(g.value / g.target) * 100}%` }} />
                    </div>
                  )}
                </div>
                <span className="num text-[12px] text-ink-3">{g.done ? "Done" : `${g.value}/${g.target}`}</span>
              </li>
            ))}
          </ul>
        </Section>
        <Section eyebrow="Appearance" title="Theme">
          <div className="flex gap-2" role="radiogroup" aria-label="Theme">
            {(["system", "light", "dark"] as Theme[]).map((t) => (
              <Button key={t} role="radio" aria-checked={theme === t} variant={theme === t ? "primary" : "outline"} size="sm" onClick={() => apply(t)} className="capitalize">{t}</Button>
            ))}
          </div>
        </Section>
        <Section eyebrow="Your data" title={`${sims.length} saved simulation${sims.length === 1 ? "" : "s"}`}>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={exportData} disabled={!sims.length}>Export as JSON</Button>
            <Button variant="ghost" size="sm" disabled={!sims.length} onClick={() => { if (confirm("Delete all saved simulations from this browser? This can't be undone.")) sims.forEach((s) => store.remove(s.id)); }}>Delete all</Button>
          </div>
        </Section>
      </div>
    </div>
  );
}
