"use client";
import { checkPost, REPORT_REASONS, SHARE_LIMITS, type ReportReason, type SharedPost } from "@whatif/engine";
import { Check, Copy, Flag, Globe2, Share2, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { publish, report } from "@/lib/community";
import { Button } from "@/components/ui";

const NAME_KEY = "whatif.community.name";

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  // Portalled to <body>: page containers animate with transforms, which would trap a fixed overlay inside them.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:max-w-[480px] sm:rounded-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="font-display text-[24px] leading-tight text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-surface-2"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Lab → Share publicly. Publishes the question and the model's settings; anyone opening it re-runs the model. */
export function ShareSheet({ open, onClose, post }: { open: boolean; onClose: () => void; post: Omit<SharedPost, "note" | "name"> }) {
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!open) return;
    setLink(null); setError(null); setNote(""); setAgree(false); setCopied(false);
    try { setName(localStorage.getItem(NAME_KEY) ?? ""); } catch { /* private mode */ }
  }, [open]);

  const full: SharedPost = { ...post, note, name };
  const problems = checkPost(full);

  async function submit() {
    if (problems.length || !agree) return;
    setBusy(true); setError(null);
    try {
      const id = await publish(full);
      try { localStorage.setItem(NAME_KEY, name.trim()); } catch { /* ignore */ }
      setLink(`${location.origin}/lab?shared=${id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={link ? "Shared with the community" : "Share publicly"}>
      {link ? (
        <div className="flex flex-col gap-3">
          <p className="text-[14px] text-ink-2">It's on Discover now. Anyone with the link re-runs the same model with your settings.</p>
          <div className="flex gap-2">
            <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Link to your post" className="num h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-3 text-[12px] text-ink-2" />
            <Button variant="outline" onClick={() => { void navigator.clipboard?.writeText(link).then(() => setCopied(true)); }}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Copied" : "Copy"}</Button>
          </div>
          {"share" in navigator && <Button onClick={() => void navigator.share({ title: post.question, url: link }).catch(() => {})}><Share2 size={15} /> Send</Button>}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-line bg-surface-2 p-3">
            <p className="font-display text-[19px] leading-snug text-ink">{post.question}</p>
            <p className="mt-1 text-[12px] text-ink-3">{post.title} · your current settings</p>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">
            A note (optional)
            <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, SHARE_LIMITS.note))} rows={3} placeholder="What surprised you?" className="rounded-lg border border-line bg-surface p-2.5 text-[14px] text-ink" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">
            Show a name (optional)
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, SHARE_LIMITS.name))} placeholder="Anonymous" className="h-10 rounded-lg border border-line bg-surface px-3 text-[14px] text-ink" />
          </label>
          <label className="flex items-start gap-2 text-[13px] text-ink-2">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
            <span>This is public. No personal information, links or abuse. Posts that people report are hidden until a moderator checks them.</span>
          </label>
          {problems.length > 0 && <ul className="text-[13px] text-[var(--ev-speculative)]">{[...new Set(problems.map((p) => p.message))].map((m) => <li key={m}>{m}</li>)}</ul>}
          {error && <p className="text-[13px] text-[var(--ev-speculative)]">{error}</p>}
          <Button onClick={() => void submit()} disabled={busy || !agree || problems.length > 0}><Globe2 size={15} /> {busy ? "Sharing…" : "Share on Discover"}</Button>
        </div>
      )}
    </Sheet>
  );
}

/** Report a post. One report per person; enough reports hide it until a moderator looks. */
export function ReportSheet({ postId, onClose, onDone }: { postId: string | null; onClose: () => void; onDone: (r: "reported" | "already") => void }) {
  const [reason, setReason] = useState<ReportReason>("spam");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setReason("spam"); setNote(""); setError(null); }, [postId]);
  return (
    <Sheet open={!!postId} onClose={onClose} title="Report this post">
      <div className="flex flex-col gap-3">
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-[13px] text-ink-2">What's wrong with it?</legend>
          {REPORT_REASONS.map((r) => (
            <label key={r.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[14px] text-ink has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
              <input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => setReason(r.id)} className="accent-[var(--accent)]" /> {r.label}
            </label>
          ))}
        </fieldset>
        <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} placeholder="Anything else? (optional)" className="h-10 rounded-lg border border-line bg-surface px-3 text-[14px] text-ink" />
        {error && <p className="text-[13px] text-[var(--ev-speculative)]">{error}</p>}
        <Button disabled={busy} onClick={async () => {
          if (!postId) return;
          setBusy(true); setError(null);
          try { onDone(await report(postId, reason, note)); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
        }}><Flag size={15} /> {busy ? "Sending…" : "Report"}</Button>
      </div>
    </Sheet>
  );
}
