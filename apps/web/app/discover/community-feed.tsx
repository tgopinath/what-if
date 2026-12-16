"use client";
import { Flag, Trash2, UsersRound } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ReportSheet } from "@/components/community";
import { Button } from "@/components/ui";
import { deleteOwn, latest, myUid, type Post } from "@/lib/community";

const when = (ms: number) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(ms);

/** Discover → From the community: the latest public posts, each re-runnable, reportable and (for its author) deletable. */
export function CommunityFeed() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<{ message: string; code: string } | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    latest()
      .then(setPosts)
      .catch((e: Error & { code?: string }) => { setError({ message: e.message, code: e.code ?? "unknown" }); setPosts([]); });
    myUid().then(setMe).catch(() => {});
  }, []);
  useEffect(load, [load]);
  const say = (m: string) => { setFlash(m); setTimeout(() => setFlash(null), 2600); };

  return (
    <section className="mt-10" aria-labelledby="community-h">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Community</p>
          <h2 id="community-h" className="font-display text-[28px] leading-tight text-ink">From the community</h2>
          <p className="text-sm text-ink-2">Questions people shared from the Lab, with their settings. Open one to re-run it yourself.</p>
        </div>
      </div>
      {flash && <p role="status" className="mb-3 rounded-lg bg-accent-soft px-3 py-2 text-[13px] text-ink">{flash}</p>}
      {posts === null ? (
        <p className="text-ink-3">Loading community posts…</p>
      ) : error ? (
        <div className="card p-5 text-[14px] text-ink-2">
          {error.code === "off" ? "Community sharing isn't switched on yet. Thought experiments above work as usual." : error.message}
          {error.code !== "off" && <Button variant="outline" size="sm" className="ml-3" onClick={load}>Try again</Button>}
        </div>
      ) : posts.length === 0 ? (
        <div className="card flex items-center gap-3 p-5 text-[14px] text-ink-2"><UsersRound size={18} /> Nothing shared yet. Run something in the Lab and tap Share.</div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {posts.map((p) => (
            <li key={p.id} className="card flex h-full flex-col gap-2 p-5">
              <Link href={`/lab?shared=${p.id}`} className="font-display text-[21px] leading-snug text-ink hover:text-accent">{p.question}</Link>
              {p.note && <p className="text-sm text-ink-2">“{p.note}”</p>}
              <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-[12px] text-ink-3">
                <span className="truncate">{p.name || "Anonymous"} · {p.title} · {when(p.createdAt)}</span>
                {me && p.author === me ? (
                  <button className="inline-flex items-center gap-1 rounded-full px-2 py-1 hover:bg-surface-2 hover:text-ink" onClick={async () => {
                    if (!confirm("Delete your post?")) return;
                    try { await deleteOwn(p.id); setPosts((x) => x?.filter((y) => y.id !== p.id) ?? null); say("Post deleted"); } catch (e) { say((e as Error).message); }
                  }}><Trash2 size={13} /> Delete</button>
                ) : (
                  <button className="inline-flex items-center gap-1 rounded-full px-2 py-1 hover:bg-surface-2 hover:text-ink" onClick={() => setReporting(p.id)} aria-label={`Report “${p.question}”`}><Flag size={13} /> Report</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <ReportSheet postId={reporting} onClose={() => setReporting(null)} onDone={(r) => {
        setReporting(null);
        say(r === "already" ? "You've already reported this post." : "Thanks — reported. Posts reported by several people are hidden until a moderator checks them.");
        load();
      }} />
    </section>
  );
}
