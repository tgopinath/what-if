"use client";
import { REPORT_REASONS } from "@whatif/engine";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, PageHeader } from "@/components/ui";
import { dismissReport, isModerator, moderate, myUid, queue, type Post, type Report } from "@/lib/community";

const REASON = Object.fromEntries(REPORT_REASONS.map((r) => [r.id, r.label]));

/** Moderation queue for community posts: hidden-by-reports posts and open reports. Moderators only. */
export default function Moderate() {
  const [uid, setUid] = useState<string | null>(null);
  const [mod, setMod] = useState<boolean | null>(null);
  const [data, setData] = useState<{ hidden: Post[]; reports: Report[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    queue().then(setData).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    myUid().then(setUid).catch((e: Error) => setError(e.message));
    isModerator().then((m) => { setMod(m); if (m) load(); });
  }, [load]);

  const act = async (fn: () => Promise<void>) => { try { await fn(); load(); } catch (e) { setError((e as Error).message); } };
  const byPost = (id: string) => data?.reports.filter((r) => r.postId === id) ?? [];
  const otherReports = data ? data.reports.filter((r) => !data.hidden.some((p) => p.id === r.postId)) : [];

  return (
    <div className="rise">
      <PageHeader title="Moderation" subtitle={`Community posts hidden by reports, and open reports. A post is hidden automatically once several different people report it.`} />
      {mod === null ? (
        <p className="text-ink-3">Checking access…</p>
      ) : !mod ? (
        <div className="card flex flex-col gap-2 p-5 text-[14px] text-ink-2">
          <p className="flex items-center gap-2 text-ink"><ShieldCheck size={16} /> This page is for moderators.</p>
          <p>To make this device a moderator, add a document with this id to the <code className="num">wi_mods</code> collection in the Firebase console:</p>
          <code className="num break-all rounded-lg bg-surface-2 px-3 py-2 text-[12px] text-ink">{uid ?? "…"}</code>
          <Link href="/discover" className="text-accent hover:underline">Back to Discover</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {error && <p className="text-[13px] text-[var(--ev-speculative)]">{error}</p>}
          <section>
            <h2 className="mb-2 font-display text-[24px] text-ink">Hidden posts ({data?.hidden.length ?? 0})</h2>
            {data?.hidden.length === 0 && <p className="text-[14px] text-ink-3">Nothing waiting.</p>}
            <ul className="flex flex-col gap-3">
              {data?.hidden.map((p) => (
                <li key={p.id} className="card flex flex-col gap-2 p-4">
                  <p className="font-display text-[19px] text-ink">{p.question}</p>
                  {p.note && <p className="text-[13px] text-ink-2">“{p.note}”</p>}
                  <p className="text-[12px] text-ink-3">{p.name || "Anonymous"} · {p.reports} reports · {byPost(p.id).map((r) => REASON[r.reason]).join(", ")}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => act(async () => { await moderate(p.id, "live"); await Promise.all(byPost(p.id).map((r) => dismissReport(r.id))); })}>Put back</Button>
                    <Button size="sm" onClick={() => act(() => moderate(p.id, "removed"))}>Remove</Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2 className="mb-2 font-display text-[24px] text-ink">Reports on live posts ({otherReports.length})</h2>
            <ul className="flex flex-col gap-2">
              {otherReports.map((r) => (
                <li key={r.id} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-[13px]">
                  <span className="text-ink-2"><Link href={`/lab?shared=${r.postId}`} className="text-accent hover:underline">Open post</Link> · {REASON[r.reason]}{r.note ? ` · “${r.note}”` : ""}</span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => act(() => dismissReport(r.id))}>Dismiss</Button>
                    <Button size="sm" onClick={() => act(() => moderate(r.postId, "removed"))}>Remove post</Button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
