import type { Inputs } from "./contracts";
import { review } from "./safety";

/**
 * Community sharing: what a public post holds, the checks it must pass before it's published, and the
 * moderation thresholds. Pure functions, shared by the web app and the tests; the same limits are enforced
 * again server-side by the Firestore rules (firebase/what-if.rules).
 *
 * A post carries the question and the model's inputs, scenario and seed — never results. Whoever opens it
 * re-runs the same deterministic model, so every number they see still comes from the engine.
 */

export const LIMITS = { question: 200, title: 120, note: 280, name: 40, inputs: 40, domains: 8, inputText: 200 } as const;
/** Reports from this many different people hide a post until a moderator looks at it. */
export const AUTO_HIDE_REPORTS = 3;
export const REPORT_REASONS = [
  { id: "spam", label: "Spam or advertising" },
  { id: "abuse", label: "Hateful, harassing or abusive" },
  { id: "harm", label: "Dangerous or harmful" },
  { id: "personal", label: "Shares someone's personal information" },
  { id: "misleading", label: "Misleading" },
  { id: "other", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
export type PostStatus = "live" | "hidden" | "removed";

export interface SharedPost {
  question: string;
  title: string;
  pluginId: string;
  pluginVersion: string;
  inputs: Inputs;
  scenarioId: string;
  seed: number;
  domains: string[];
  note: string;
  name: string;
}

const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|in|io|co|xyz|ly|me|app|info|biz)\b/i;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?\d[\s-]?){10,}/;
// A short list of unambiguous insults/obscenities; reports and moderators catch the rest.
const ABUSE_RE = /\b(f+u+c+k+\w*|sh[i1]t+\w*|b[i1]tch\w*|bastard\w*|c+u+n+t+\w*|wh[o0]re\w*|slut\w*|retard\w*|n[i1]gg\w*|fag+[o0]t\w*)\b/i;

export type ShareProblem = { field: keyof SharedPost | "post"; message: string };

const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Trims a post to the limits (what actually gets sent). */
export function normalizePost(p: SharedPost): SharedPost {
  const inputs: Inputs = {};
  for (const [k, v] of Object.entries(p.inputs ?? {}).slice(0, LIMITS.inputs)) {
    if (typeof v === "number" && Number.isFinite(v)) inputs[k.slice(0, 40)] = v;
    else if (typeof v === "boolean") inputs[k.slice(0, 40)] = v;
    else if (typeof v === "string") inputs[k.slice(0, 40)] = v.slice(0, LIMITS.inputText);
  }
  return {
    question: clean(p.question, LIMITS.question),
    title: clean(p.title, LIMITS.title),
    pluginId: clean(p.pluginId, 60),
    pluginVersion: clean(p.pluginVersion, 20),
    inputs,
    scenarioId: clean(p.scenarioId, 40) || "baseline",
    seed: Number.isInteger(p.seed) ? p.seed : 42,
    domains: (p.domains ?? []).slice(0, LIMITS.domains).map((d) => clean(d, 40)),
    note: clean(p.note, LIMITS.note),
    name: clean(p.name, LIMITS.name),
  };
}

/** Problems that stop a post from being published (empty list = fine). */
export function checkPost(p: SharedPost): ShareProblem[] {
  const out: ShareProblem[] = [];
  const text: [keyof SharedPost, string][] = [["question", p.question], ["note", p.note], ["name", p.name]];
  if (!p.question.trim()) out.push({ field: "question", message: "There's no question to share." });
  if (review(p.question).level === "restricted") out.push({ field: "question", message: "Questions about serious harm or self-harm can't be shared publicly." });
  for (const [field, v] of text) {
    if (URL_RE.test(v)) out.push({ field, message: "Links can't be posted." });
    if (EMAIL_RE.test(v) || PHONE_RE.test(v)) out.push({ field, message: "Leave out email addresses and phone numbers." });
    if (ABUSE_RE.test(v)) out.push({ field, message: "Please keep it friendly — that wording isn't allowed." });
  }
  return out;
}

/**
 * Document ids that sort newest first: a reversed, zero-padded millisecond timestamp plus randomness.
 * Firestore returns documents in id order, so "latest posts" needs no composite index.
 */
export function postId(now = Date.now(), rand: () => number = Math.random) {
  const rev = (8.64e15 - now).toString(36).padStart(11, "0");
  let r = "";
  for (let i = 0; i < 6; i++) r += "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(rand() * 36)];
  return rev + r;
}
export const isPostId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-z]{17}$/.test(v);

/** What a report does to a post: one more report, hidden once enough different people have reported it. */
export function afterReport(post: { reports: number; status: PostStatus }) {
  const reports = post.reports + 1;
  return { reports, status: (post.status === "live" && reports >= AUTO_HIDE_REPORTS ? "hidden" : post.status) as PostStatus };
}
