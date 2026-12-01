"use client";
import type { CausalGraph } from "@whatif/engine";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const STYLE = {
  established: { dash: undefined, label: "Established mechanism" },
  likely: { dash: "6 4", label: "Likely link" },
  speculative: { dash: "1.5 4", label: "Speculative link" },
} as const;

/** Layered layout: each node sits at its shortest distance from the root. */
function layout(g: CausalGraph) {
  const depth = new Map<string, number>([[g.root, 0]]);
  const q = [g.root];
  while (q.length) {
    const n = q.shift()!;
    for (const e of g.edges.filter((e) => e.from === n)) {
      if (!depth.has(e.to)) { depth.set(e.to, depth.get(n)! + 1); q.push(e.to); }
    }
  }
  g.nodes.forEach((n) => { if (!depth.has(n.id)) depth.set(n.id, 1); });
  const cols: string[][] = [];
  depth.forEach((d, id) => { (cols[d] ??= []).push(id); });
  return { cols, depth };
}

export function Butterfly({ graph }: { graph: CausalGraph }) {
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const { cols } = useMemo(() => layout(graph), [graph]);
  const colW = 214, nodeW = 176, nodeH = 40, gapY = 18;
  const maxRows = Math.max(...cols.map((c) => c?.length ?? 0));
  const W = cols.length * colW + 30, H = Math.max(160, maxRows * (nodeH + gapY) + 20);
  const pos = new Map<string, { x: number; y: number }>();
  cols.forEach((col, ci) => col?.forEach((id, ri) => {
    const total = col.length * (nodeH + gapY) - gapY;
    pos.set(id, { x: ci * colW + 8, y: (H - total) / 2 + ri * (nodeH + gapY) });
  }));
  const linked = (id: string) => !hover || id === hover || graph.edges.some((e) => (e.from === hover && e.to === id) || (e.to === hover && e.from === id));

  return (
    <div>
      <div className="overflow-x-auto pb-2">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Causal network of consequences" className="block">
          <defs>
            <marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="var(--ink-3)" /></marker>
          </defs>
          {graph.edges.map((e, i) => {
            const a = pos.get(e.from), b = pos.get(e.to);
            if (!a || !b) return null;
            const x1 = a.x + nodeW, y1 = a.y + nodeH / 2, x2 = b.x - 2, y2 = b.y + nodeH / 2;
            const same = Math.abs(a.x - b.x) < 1;
            const back = x2 < x1 && !same;
            const d = same
              ? `M ${a.x + nodeW} ${a.y + nodeH / 2} C ${a.x + nodeW + 26} ${a.y + nodeH / 2}, ${b.x + nodeW + 26} ${b.y + nodeH / 2}, ${b.x + nodeW + 2} ${b.y + nodeH / 2}`
              : back
              ? `M ${a.x + nodeW / 2} ${a.y + nodeH} C ${a.x + nodeW / 2} ${a.y + nodeH + 40}, ${b.x + nodeW / 2} ${b.y + nodeH + 40}, ${b.x + nodeW / 2} ${b.y + nodeH + 2}`
              : `M ${x1} ${y1} C ${x1 + 30} ${y1}, ${x2 - 30} ${y2}, ${x2} ${y2}`;
            const on = !hover || e.from === hover || e.to === hover;
            return (
              <path key={i} d={d} fill="none" stroke={e.strength === "established" ? "var(--ink-2)" : "var(--ink-3)"} strokeWidth={on ? 1.6 : 1} strokeDasharray={STYLE[e.strength].dash} markerEnd="url(#arr)" opacity={on ? 1 : 0.2}>
                <title>{`${STYLE[e.strength].label}${e.note ? ` — ${e.note}` : ""}`}</title>
              </path>
            );
          })}
          {graph.nodes.map((n) => {
            const p = pos.get(n.id);
            if (!p) return null;
            const root = n.id === graph.root;
            const arrow = n.direction === 1 ? "↑" : n.direction === -1 ? "↓" : "↕";
            const click = n.whatIf && !root;
            return (
              <g key={n.id} transform={`translate(${p.x},${p.y})`} opacity={linked(n.id) ? 1 : 0.3}
                onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)}
                onClick={() => click && router.push(`/lab?q=${encodeURIComponent(n.whatIf!)}`)}
                onKeyDown={(e) => { if (click && (e.key === "Enter" || e.key === " ")) router.push(`/lab?q=${encodeURIComponent(n.whatIf!)}`); }}
                tabIndex={click ? 0 : -1} role={click ? "link" : undefined} aria-label={click ? `Explore: ${n.whatIf}` : n.label}
                style={{ cursor: click ? "pointer" : "default" }}>
                <rect width={nodeW} height={nodeH} rx={10} fill={root ? "var(--accent)" : "var(--surface)"} stroke={click ? "var(--accent)" : "var(--line-strong)"} strokeWidth={click ? 1.4 : 1} />
                <text x={12} y={nodeH / 2 + 4} fontSize={12.5} fill={root ? "var(--accent-ink)" : "var(--ink)"} fontWeight={root ? 600 : 500}>
                  {!root && <tspan fill={n.direction === 1 ? "var(--c3)" : n.direction === -1 ? "var(--c2)" : "var(--ink-3)"}>{arrow} </tspan>}
                  {n.label.length > 23 ? `${n.label.slice(0, 22)}…` : n.label}
                </text>
                {click && <circle cx={nodeW - 10} cy={10} r={3} fill="var(--accent)" />}
                <title>{click ? `${n.label} — click to explore “${n.whatIf}”` : n.label}</title>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-ink-3">
        {Object.entries(STYLE).map(([k, s]) => (
          <span key={k} className="flex items-center gap-2"><svg width="26" height="6"><line x1="0" y1="3" x2="26" y2="3" stroke="var(--ink-2)" strokeWidth="1.6" strokeDasharray={s.dash} /></svg>{s.label}</span>
        ))}
        <span className="flex items-center gap-1.5"><span className="inline-block size-1.5 rounded-full bg-accent" /> Click to explore as its own simulation</span>
      </div>
    </div>
  );
}
