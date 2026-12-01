"use client";
import type { Visual } from "@whatif/engine";
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt } from "./ui";

const COLORS = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)"];
const axis = { stroke: "var(--ink-3)", fontSize: 11, tickLine: false, axisLine: { stroke: "var(--line)" } } as const;
const tooltip = {
  contentStyle: { background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 10, fontSize: 12, color: "var(--ink)" },
  labelStyle: { color: "var(--ink-3)" },
};
const short = (v: number) => (typeof v === "number" ? fmt(v) : v);

export function VisualView({ v }: { v: Visual }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 text-sm font-medium text-ink">{v.title}</figcaption>
      {v.kind === "line" && <LineViz v={v} />}
      {v.kind === "bar" && <BarViz v={v} />}
      {v.kind === "pyramid" && <PyramidViz v={v} />}
      {v.kind === "histogram" && <HistViz v={v} />}
      {v.kind === "orbit" && <OrbitViz v={v} />}
      {"note" in v && v.note && <p className="mt-2 text-xs text-ink-3">{v.note}</p>}
    </figure>
  );
}

function LineViz({ v }: { v: Extract<Visual, { kind: "line" }> }) {
  const rows = new Map<number, Record<string, number | [number, number]>>();
  v.series.forEach((s, i) =>
    s.points.forEach((p) => {
      const r = rows.get(p.x) ?? { x: p.x };
      r[`s${i}`] = p.y;
      if (v.band && p.lo !== undefined && p.hi !== undefined) r[`b${i}`] = [p.lo, p.hi];
      rows.set(p.x, r);
    }),
  );
  const data = [...rows.values()].sort((a, b) => (a.x as number) - (b.x as number));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} {...axis} label={{ value: v.xLabel, position: "insideBottom", offset: -2, fill: "var(--ink-3)", fontSize: 11 }} height={34} />
          <YAxis {...axis} width={56} tickFormatter={short} />
          <Tooltip {...tooltip} formatter={(val: unknown) => (Array.isArray(val) ? `${short(val[0])} – ${short(val[1])}` : short(val as number))} labelFormatter={(l) => `${v.xLabel}: ${l}`} />
          {v.series.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: "var(--ink-2)" }} iconType="plainline" />}
          {v.band && v.series.map((s, i) => <Area key={`b${i}`} dataKey={`b${i}`} name={`${s.label} (range)`} stroke="none" fill={COLORS[i % 4]} fillOpacity={0.14} legendType="none" isAnimationActive={false} connectNulls />)}
          {v.series.map((s, i) => (
            <Line key={s.key} dataKey={`s${i}`} name={s.label} stroke={COLORS[i % 4]} strokeWidth={2.2} dot={false} isAnimationActive={false} connectNulls strokeDasharray={/no change|nothing/i.test(s.label) ? "5 4" : undefined} />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function BarViz({ v }: { v: Extract<Visual, { kind: "bar" }> }) {
  const data = v.categories.map((c, ci) => Object.fromEntries([["c", c], ...v.series.map((s, i) => [`s${i}`, s.values[ci]])]));
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="c" {...axis} />
          <YAxis {...axis} width={56} tickFormatter={short} />
          <Tooltip {...tooltip} cursor={{ fill: "var(--surface-2)" }} formatter={(val: number) => `${short(val)} ${v.unit ?? ""}`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {v.series.map((s, i) => <Bar key={s.key} dataKey={`s${i}`} name={s.label} fill={COLORS[i % 4]} radius={[4, 4, 0, 0]} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function PyramidViz({ v }: { v: Extract<Visual, { kind: "pyramid" }> }) {
  const data = v.groups.map((g, i) => ({ g, l: -v.left.values[i], r: v.right.values[i] })).reverse();
  const visible = data.filter((d) => Math.abs(d.l) > 1e-4 || d.r > 1e-4);
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer>
        <BarChart data={visible} layout="vertical" stackOffset="sign" margin={{ top: 4, right: 8, bottom: 4, left: 0 }} barCategoryGap={2}>
          <CartesianGrid stroke="var(--line)" horizontal={false} />
          <XAxis type="number" {...axis} tickFormatter={(x: number) => short(Math.abs(x))} />
          <YAxis type="category" dataKey="g" {...axis} width={54} />
          <Tooltip {...tooltip} cursor={{ fill: "var(--surface-2)" }} formatter={(val: number) => `${short(Math.abs(val))} ${v.unit ?? ""}`} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="l" name={v.left.label} fill="var(--c2)" stackId="a" isAnimationActive={false} />
          <Bar dataKey="r" name={v.right.label} fill="var(--c1)" stackId="a" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function HistViz({ v }: { v: Extract<Visual, { kind: "histogram" }> }) {
  const data = v.bins.map((b) => ({ x: `${fmt(b.x0)}`, n: b.count, range: `${fmt(b.x0, v.unit)} – ${fmt(b.x1, v.unit)}` }));
  return (
    <div className="h-52 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: 0 }} barCategoryGap={1}>
          <XAxis dataKey="x" {...axis} interval={2} />
          <YAxis {...axis} width={40} />
          <Tooltip {...tooltip} cursor={{ fill: "var(--surface-2)" }} formatter={(n: number) => [`${n} futures`, "Count"]} labelFormatter={(_, p) => (p?.[0]?.payload as { range: string })?.range ?? ""} />
          <Bar dataKey="n" fill="var(--c3)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Orbit drawn to scale: the central body sits at a focus of the new ellipse, major axis horizontal. */
function OrbitViz({ v }: { v: Extract<Visual, { kind: "orbit" }> }) {
  const W = 420, H = 260, M = 18;
  const p = v.perihelion;
  const A = v.aphelion === null ? null : Math.min(v.aphelion, 8);
  const clipped = v.aphelion !== null && v.aphelion > 8;
  const left = Math.max(A ?? 1, 1), right = Math.max(p, 1);
  const ry = A ? Math.sqrt(p * A) : 1;
  const s = Math.min((W - 2 * M) / (left + right), (H / 2 - M) / Math.max(ry, 1));
  const F = M + left * s + ((W - 2 * M) - (left + right) * s) / 2;
  const cy = H / 2;
  const nowX = Math.abs(p - 1) < 1e-6 ? F + s : F - s;
  return (
    <div className="w-full overflow-hidden rounded-lg bg-surface-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={v.title}>
        <circle cx={F} cy={cy} r={v.reference * s} fill="none" stroke="var(--ink-3)" strokeDasharray="4 5" />
        {A ? (
          <ellipse cx={F + ((p - A) / 2) * s} cy={cy} rx={((p + A) / 2) * s} ry={ry * s} fill="none" stroke="var(--accent)" strokeWidth={2.2} />
        ) : (
          <path d={`M ${F + s} ${cy} C ${F + s * 1.15} ${cy - s * 0.9}, ${F + s * 0.7} ${cy - s * 1.6}, ${F - s * 0.6} ${-20}`} fill="none" stroke="var(--accent)" strokeWidth={2.2} strokeDasharray="1 0" />
        )}
        <circle cx={F} cy={cy} r={7} fill="var(--ev-conditional)" />
        <circle cx={nowX} cy={cy} r={4.5} fill="var(--accent)" />
        <text x={nowX + 8} y={cy - 8} fontSize={11} fill="var(--ink-2)">now</text>
        {clipped && <text x={8} y={H - 8} fontSize={11} fill="var(--ink-3)">Far end of the orbit is beyond the frame ({+v.aphelion!.toPrecision(3)}× today&apos;s distance)</text>}
      </svg>
    </div>
  );
}
