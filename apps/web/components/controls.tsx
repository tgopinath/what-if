"use client";
import type { Inputs, ParamSpec } from "@whatif/engine";
import { fmt } from "./ui";

/** Controls are generated from each model's input schema, so a new model needs no new UI. */
export function Controls({ spec, values, onChange, changed }: { spec: ParamSpec[]; values: Inputs; onChange: (k: string, v: number | string | boolean) => void; changed: Set<string> }) {
  const groups = [...new Set(spec.map((p) => p.group ?? "Settings"))];
  if (!spec.length) return <p className="text-sm text-ink-3">This exploration has no adjustable variables. Make the question more specific to unlock a model.</p>;
  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <fieldset key={g} className="flex flex-col gap-4">
          <legend className="eyebrow mb-3">{g}</legend>
          {spec.filter((p) => (p.group ?? "Settings") === g).map((p) => (
            <Control key={p.key} p={p} value={values[p.key]} onChange={(v) => onChange(p.key, v)} changed={changed.has(p.key)} />
          ))}
        </fieldset>
      ))}
    </div>
  );
}

function Control({ p, value, onChange, changed }: { p: ParamSpec; value: Inputs[string]; onChange: (v: number | string | boolean) => void; changed: boolean }) {
  const id = `ctl-${p.key}`;
  const label = (
    <span className="flex items-center gap-1.5 text-[13px] text-ink">
      {p.label}
      {changed && <span className="size-1.5 rounded-full bg-accent" title="Changed from the scenario's default" />}
    </span>
  );
  if (p.kind === "toggle") {
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-3">
        {label}
        <input id={id} type="checkbox" role="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="relative h-5 w-9 shrink-0 rounded-full bg-line-strong transition-colors peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-surface after:transition-transform peer-checked:after:translate-x-4" />
      </label>
    );
  }
  if (p.kind === "select") {
    const opt = p.options.find((o) => o.value === value);
    return (
      <div>
        <label htmlFor={id} className="mb-1.5 block">{label}</label>
        <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-line bg-surface px-2.5 text-[13px] text-ink">
          {p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {opt?.help && <p className="mt-1 text-[11.5px] text-ink-3">{opt.help}</p>}
      </div>
    );
  }
  const n = Number(value);
  const toSlider = (x: number) => (p.log ? Math.log10(x) : x);
  const fromSlider = (x: number) => {
    if (!p.log) return x;
    const raw = 10 ** x;
    const mag = 10 ** Math.floor(Math.log10(raw));
    return Math.round(raw / (mag / 10)) * (mag / 10);
  };
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id}>{label}</label>
        <span className="num text-[12.5px] text-ink-2">{fmt(n, p.unit)}</span>
      </div>
      <input id={id} type="range" className="w-full cursor-pointer"
        min={toSlider(p.min)} max={toSlider(p.max)} step={p.log ? 0.01 : p.step} value={toSlider(n)}
        onChange={(e) => onChange(fromSlider(Number(e.target.value)))} aria-valuetext={fmt(n, p.unit)} />
      {p.help && <p className="mt-0.5 text-[11.5px] text-ink-3">{p.help}</p>}
    </div>
  );
}
