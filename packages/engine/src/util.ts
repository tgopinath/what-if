import type { Inputs, ParamSpec } from "./contracts";

/** Seeded PRNG (mulberry32) so every Monte Carlo run is reproducible from its seed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal draw via Box–Muller. */
export function normal(r: () => number) {
  const u = Math.max(r(), 1e-12);
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function quantile(sorted: number[], q: number) {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function round(n: number, digits = 2) {
  if (!Number.isFinite(n)) return n;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

/** Significant-figure rounding for display of model outputs. */
export function sig(n: number, digits = 3) {
  if (!Number.isFinite(n) || n === 0) return n;
  return Number(n.toPrecision(digits));
}

/** Fill defaults and clamp every value to its schema, so plugins only see valid inputs. */
export function validate(spec: ParamSpec[], given: Inputs): Inputs {
  const out: Inputs = {};
  for (const p of spec) {
    const v = given[p.key];
    if (p.kind === "number") {
      const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
      out[p.key] = Number.isFinite(n) ? Math.min(p.max, Math.max(p.min, n)) : p.default;
    } else if (p.kind === "select") {
      out[p.key] = p.options.some((o) => o.value === v) ? (v as string) : p.default;
    } else {
      out[p.key] = typeof v === "boolean" ? v : p.default;
    }
  }
  return out;
}

export function defaults(spec: ParamSpec[]): Inputs {
  return validate(spec, {});
}

/* ---------- Natural-language number reading ---------- */

const WORD_NUM: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100, thousand: 1000,
};
const SCALE: Record<string, number> = {
  thousand: 1e3, k: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, million: 1e6, mn: 1e6, m: 1e6,
  crore: 1e7, crores: 1e7, billion: 1e9, bn: 1e9, b: 1e9, trillion: 1e12,
};

/** Read numbers like "₹1 lakh", "one million", "2.5 billion", "50%". */
export function readQuantities(text: string): { value: number; raw: string; unit?: string; index: number }[] {
  const out: { value: number; raw: string; unit?: string; index: number }[] = [];
  const re = /(₹|\$|rs\.?\s?)?\b(\d+(?:[.,]\d+)*|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|hundred|a)\s*(thousand|k|lakhs?|lac|million|mn|crores?|billion|bn|trillion|m|b)?\b\s*(%|percent|years?|yrs?|times|x|°c|degrees?|ppm|months?|trees?|people|customers?)?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const [raw, currency, numTxt, scaleTxt, unitTxt] = m;
    if (numTxt.toLowerCase() === "a" && !scaleTxt) continue;
    if (/^(m|b)$/i.test(scaleTxt ?? "") && !currency) {
      // "m"/"b" alone are too ambiguous without a currency sign.
    }
    let base = numTxt.toLowerCase() === "a" ? 1 : WORD_NUM[numTxt.toLowerCase()] ?? Number(numTxt.replace(/,/g, ""));
    if (!Number.isFinite(base)) continue;
    const scale = scaleTxt ? SCALE[scaleTxt.toLowerCase()] ?? 1 : 1;
    base *= scale;
    let unit = unitTxt?.toLowerCase();
    if (unit === "percent") unit = "%";
    if (currency) unit = "currency";
    out.push({ value: base, raw: raw.trim(), unit, index: m.index });
  }
  return out;
}

/** Ratio words: "half as strong" → 0.5, "twice" → 2, "doubled" → 2. */
export function readRatio(text: string): number | undefined {
  const t = text.toLowerCase();
  if (/\b(half|halved|50% weaker)\b/.test(t)) return 0.5;
  if (/\b(a third|one third|third as)\b/.test(t)) return 1 / 3;
  if (/\b(a quarter|one quarter|quarter as)\b/.test(t)) return 0.25;
  if (/\b(twice|double[sd]?|2x)\b/.test(t)) return 2;
  if (/\b(triple[sd]?|three times|3x)\b/.test(t)) return 3;
  if (/\b(ten times|10x)\b/.test(t)) return 10;
  if (/\b(disappear|vanish|stopped|zero|no gravity)\b/.test(t)) return 0;
  const m = t.match(/(\d+(?:\.\d+)?)\s*(?:x|times)\b/);
  if (m) return Number(m[1]);
  const p = t.match(/(\d+(?:\.\d+)?)\s*%\s*(stronger|weaker|more|less)/);
  if (p) return p[2] === "stronger" || p[2] === "more" ? 1 + Number(p[1]) / 100 : 1 - Number(p[1]) / 100;
  return undefined;
}

export function hasAny(text: string, words: (string | RegExp)[]) {
  const t = text.toLowerCase();
  return words.filter((w) => (typeof w === "string" ? t.includes(w) : w.test(t))).length;
}
