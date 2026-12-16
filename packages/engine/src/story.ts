import { EVIDENCE_LABEL, HORIZON_LABEL, type EvidenceClass, type Horizon, type SimResult } from "./contracts";

export interface StoryPart {
  heading: string;
  text: string;
  /** Weakest evidence level behind this part, so the reader can see how firm it is. */
  evidence?: EvidenceClass;
}

const ORDER: Horizon[] = ["immediate", "short", "medium", "long"];
const WEAKNESS: EvidenceClass[] = ["established", "evidence", "model", "conditional", "speculative", "fictional"];
const weakest = (xs: EvidenceClass[]) => xs.reduce((a, b) => (WEAKNESS.indexOf(b) > WEAKNESS.indexOf(a) ? b : a), xs[0]);
const sentence = (s: string) => { const t = s.trim(); return t && !/[.!?]$/.test(t) ? `${t}.` : t; };

/**
 * Retells a simulation as a short story, in time order. It only rearranges what the model produced
 * (headline, consequences, what stays the same, key assumptions and limits); it adds no new claims or
 * numbers, and each part carries the weakest evidence level behind it.
 */
export function toStory(r: SimResult, question: string): StoryPart[] {
  const parts: StoryPart[] = [{ heading: "The question", text: `${question.trim()} ${sentence(r.headline)}`.trim() }];
  for (const h of ORDER) {
    const cs = r.consequences.filter((c) => c.horizon === h);
    if (!cs.length) continue;
    const direct = cs.filter((c) => c.order === "direct");
    const knock = cs.filter((c) => c.order !== "direct");
    const lines = [
      ...direct.map((c) => `${sentence(c.title)} ${sentence(c.detail)}`),
      ...knock.map((c, i) => `${i === 0 ? (direct.length ? "Then, as a knock-on effect: " : "As a knock-on effect: ") : ""}${sentence(c.title)} ${sentence(c.detail)}`),
    ];
    parts.push({ heading: HORIZON_LABEL[h], text: lines.join(" "), evidence: weakest(cs.map((c) => c.evidence)) });
  }
  if (r.unchanged.length) parts.push({ heading: "What stays the same", text: r.unchanged.map(sentence).join(" ") });
  const caveats = [...r.assumptions.slice(0, 2).map((a) => `It assumes: ${a.text.replace(/\.$/, "")}.`), ...r.limitations.slice(0, 1).map(sentence)];
  if (caveats.length) parts.push({ heading: "Keep in mind", text: caveats.join(" "), evidence: r.assumptions.length ? weakest(r.assumptions.map((a) => a.evidence)) : undefined });
  return parts;
}

export const storyEvidenceLabel = (e?: EvidenceClass) => (e ? EVIDENCE_LABEL[e] : undefined);
