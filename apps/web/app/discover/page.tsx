"use client";
import { Shuffle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, PageHeader } from "@/components/ui";
import { CommunityFeed } from "./community-feed";

const THOUGHT = [
  { q: "What if Earth's gravity doubled?", why: "Air pressure doubles too — and the Moon swings closer." },
  { q: "What if gravity became 45% as strong overnight?", why: "Just below half, Earth stops being bound to the Sun. A real tipping point in the equations." },
  { q: "What if every family had only one child?", why: "How fast would the world shrink — and how old would it get?" },
  { q: "What if CO₂ emissions kept growing until 2100?", why: "Compare against a 25-year switch to see why speed matters." },
  { q: "What if I planted 500 trees on my farm?", why: "Survival in year one matters more than the species." },
  { q: "What if I opened a café with ₹10 lakh?", why: "2,000 simulated futures of your cash in the bank." },
  { q: "What if I moved to Japan for work?", why: "Three life paths, compared across ten years." },
  { q: "What if the printing press had been invented 400 years earlier?", why: "Real history, kept apart from the counterfactual." },
  { q: "What if humans could photosynthesize?", why: "No model yet — see how WHAT IF? explores without inventing numbers." },
  { q: "What if a day lasted 48 hours?", why: "An open question: what would you need to know?" },
];

export default function Discover() {
  const router = useRouter();
  return (
    <div className="rise">
      <PageHeader title="Discover" subtitle="Thought experiments, unexpected scenarios and things worth learning.">
        <Button onClick={() => router.push(`/lab?q=${encodeURIComponent(THOUGHT[Math.floor(Math.random() * THOUGHT.length)].q)}`)}><Shuffle size={15} /> Surprise me</Button>
      </PageHeader>
      <ul className="grid gap-3 md:grid-cols-2">
        {THOUGHT.map((t) => (
          <li key={t.q}>
            <Link href={`/lab?q=${encodeURIComponent(t.q)}`} className="card flex h-full flex-col gap-2 p-5 transition-colors hover:border-accent">
              <span className="font-display text-[22px] leading-snug text-ink">{t.q}</span>
              <span className="text-sm text-ink-2">{t.why}</span>
            </Link>
          </li>
        ))}
      </ul>
      <CommunityFeed />
    </div>
  );
}
