"use client";
import { ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AskBox({ initial = "", autoFocus, size = "lg" }: { initial?: string; autoFocus?: boolean; size?: "lg" | "md" }) {
  const [q, setQ] = useState(initial);
  const router = useRouter();
  const go = () => {
    const t = q.trim();
    if (!t) return;
    const question = /^what if/i.test(t) ? t : `What if ${t}`;
    router.push(`/lab?q=${encodeURIComponent(question)}`);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); go(); }} className="card flex items-end gap-2 p-2 pl-5 focus-within:border-accent">
      <label className="flex-1">
        <span className="sr-only">Ask a what-if question</span>
        <textarea
          value={q}
          autoFocus={autoFocus}
          rows={1}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go(); } }}
          placeholder="What if…?"
          className={`w-full resize-none bg-transparent py-2.5 text-ink outline-none placeholder:font-display placeholder:italic placeholder:text-ink-3 ${size === "lg" ? "text-xl placeholder:text-2xl" : "text-base placeholder:text-lg"}`}
          style={{ fieldSizing: "content" } as React.CSSProperties}
        />
      </label>
      <button type="submit" aria-label="Explore" disabled={!q.trim()} className="mb-0.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-accent text-accent-ink transition-opacity disabled:opacity-30">
        <ArrowUp size={20} />
      </button>
    </form>
  );
}
