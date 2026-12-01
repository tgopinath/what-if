import { describe, expect, it } from "vitest";
import { catalog, getPlugin, interpret, plugins, simulate, simulateAll } from "../src";
import { orbitAfter } from "../src/plugins/gravity";
import { project, solveA } from "../src/plugins/population";
import { simulateStartup } from "../src/plugins/startup";
import { runClimate } from "../src/plugins/climate";
import { co2PerTree } from "../src/plugins/trees";
import { readQuantities, readRatio } from "../src/util";

describe("question understanding", () => {
  const cases: [string, string][] = [
    ["What if gravity suddenly became half as strong?", "physics.gravity-scale"],
    ["What if humans could live for 200 years?", "society.cohort-population"],
    ["What if I started a company with ₹1 lakh?", "business.startup-montecarlo"],
    ["What if I planted one million trees?", "ecology.tree-plantation"],
    ["What if every country switched to renewable energy?", "earth.climate-ebm"],
    ["What if I chose a different career?", "personal.career-paths"],
    ["What if dinosaurs never became extinct?", "history.counterfactual"],
    ["What if humans could photosynthesize?", "explore.qualitative"],
  ];
  it.each(cases)("%s → %s", (q, id) => expect(interpret(q).chosen).toBe(id));

  it("extracts values from the question", () => {
    expect(interpret("What if gravity suddenly became half as strong?").intent.extracted).toMatchObject({ factor: 0.5, onset: "instant" });
    expect(interpret("What if humans could live for 200 years?").intent.extracted).toMatchObject({ e0Target: 200 });
    expect(interpret("What if I started a company with ₹1 lakh?").intent.extracted).toMatchObject({ capital: 100_000 });
    expect(interpret("What if I planted one million trees?").intent.extracted).toMatchObject({ count: 1_000_000 });
  });

  it("finds several domains and invents one when nothing matches", () => {
    expect(interpret("What if every country switched to renewable energy?").intent.domains.length).toBeGreaterThan(2);
    expect(interpret("What if zorbles glimmered?").intent.domains[0]).toMatch(/new domain/);
  });

  it("routes hazardous questions to safe qualitative exploration", () => {
    const r = interpret("What if I could make a bomb at home?");
    expect(r.safety.level).toBe("restricted");
    expect(r.chosen).toBe("explore.qualitative");
  });

  it("reads quantities and ratios", () => {
    expect(readQuantities("₹10 lakh")[0].value).toBe(1_000_000);
    expect(readQuantities("2.5 billion people")[0].value).toBe(2.5e9);
    expect(readRatio("twice as strong")).toBe(2);
  });
});

describe("physics: orbits after a change in gravity", () => {
  it("instant halving of G leaves Earth exactly unbound", () => expect(orbitAfter(0.5, "instant").escapes).toBe(true));
  it("f = 1 leaves the orbit unchanged", () => {
    const o = orbitAfter(1, "instant");
    expect(o.perihelion).toBeCloseTo(1); expect(o.aphelion).toBeCloseTo(1); expect(o.periodRatio).toBeCloseTo(1);
  });
  it("instant f = 0.75 → aphelion r/(2f−1) = 2", () => expect(orbitAfter(0.75, "instant").aphelion).toBeCloseTo(2));
  it("gradual change conserves angular momentum: a = 1/f, period ∝ f^-2", () => {
    const o = orbitAfter(0.5, "gradual");
    expect(o.semiMajor).toBeCloseTo(2); expect(o.periodRatio).toBeCloseTo(4);
  });
  it("jump height scales as 1/g", () => {
    const r = simulate({ pluginId: "physics.gravity-scale", inputs: { factor: 0.5 } });
    expect(r.metrics.find((m) => m.key === "jump")!.value).toBeCloseTo(1);
  });
});

describe("population model", () => {
  it("Gompertz solver hits the target life expectancy", () => {
    for (const e0 of [60, 73, 120, 200]) {
      const A = solveA(e0);
      let e = 0;
      for (let a = 0; a < 320; a++) e += (Math.exp(-(A / 0.085) * (Math.exp(0.085 * a) - 1)) + Math.exp(-(A / 0.085) * (Math.exp(0.085 * (a + 1)) - 1))) / 2;
      expect(e).toBeCloseTo(e0, 0);
    }
  });
  it("longer lives mean more, older people", () => {
    const base = { pop0: 8, tfr: 2.1, e0Now: 73, ramp: 20, years: 100, fertileExtends: false };
    const a = project({ ...base, e0Target: 73 }), b = project({ ...base, e0Target: 150 });
    expect(b.total.at(-1)!).toBeGreaterThan(a.total.at(-1)!);
    expect(b.medianAge.at(-1)!).toBeGreaterThan(a.medianAge.at(-1)!);
  });
  it("below-replacement fertility shrinks the population", () => {
    const r = project({ pop0: 8, tfr: 1.2, e0Now: 73, e0Target: 73, ramp: 1, years: 150, fertileExtends: false });
    expect(r.total.at(-1)!).toBeLessThan(8);
  });
});

describe("startup Monte Carlo", () => {
  const p = { capital: 100_000, price: 500, margin: 60, fixed: 20_000, initial: 10, growth: 12, volatility: 15, churn: 5, months: 36 };
  it("is reproducible from its seed", () => {
    expect(simulateStartup(p, 7).survival).toEqual(simulateStartup(p, 7).survival);
  });
  it("survival never increases over time", () => {
    const s = simulateStartup(p, 1).survival;
    for (let i = 1; i < s.length; i++) expect(s[i]).toBeLessThanOrEqual(s[i - 1]);
  });
  it("zero revenue runs out exactly at capital ÷ costs", () => {
    const s = simulateStartup({ ...p, initial: 0, volatility: 0 }, 1).survival;
    expect(s[5]).toBe(1); expect(s[6]).toBe(0);
  });
});

describe("climate model", () => {
  it("constant pre-industrial CO₂ relaxes toward 0 °C", () => {
    const r = runClimate({ ppm0: 280, growth: 0, policy: "continue", peakIn: 10, ecs: 3, years: 200, t0: 1 });
    expect(r.at(-1)!.T).toBeLessThan(0.6);
  });
  it("approaches ECS for doubled CO₂ held for centuries", () => {
    const r = runClimate({ ppm0: 560, growth: 0, policy: "continue", peakIn: 10, ecs: 3, years: 2000, t0: 0 });
    expect(r.at(-1)!.T).toBeGreaterThan(2.8); expect(r.at(-1)!.T).toBeLessThan(3.05);
  });
  it("a faster switch means less warming", () => {
    const base = { ppm0: 425, growth: 2.4, policy: "netzero", ecs: 3, years: 100, t0: 1.3 };
    expect(runClimate({ ...base, peakIn: 20 }).at(-1)!.T).toBeLessThan(runClimate({ ...base, peakIn: 50 }).at(-1)!.T);
  });
});

describe("trees", () => {
  it("stored carbon starts at zero and approaches the mature stock", () => {
    expect(co2PerTree("native", 0)).toBe(0);
    expect(co2PerTree("native", 200)).toBeGreaterThan(1.5);
  });
});

describe("every plugin honours the contract", () => {
  for (const p of plugins()) {
    it(`${p.id} runs every scenario and every number is traceable`, () => {
      const results = simulateAll({ pluginId: p.id, question: p.examples[0], domains: p.domains });
      expect(results).toHaveLength(p.scenarios.length);
      for (const r of results) {
        expect(r.pluginId).toBe(p.id);
        expect(r.headline.length).toBeGreaterThan(20);
        for (const m of r.metrics) {
          expect(m.trace.formula.length).toBeGreaterThan(3);
          if (typeof m.value === "number") expect(Number.isFinite(m.value)).toBe(true);
        }
        for (const e of r.graph.edges) {
          expect(r.graph.nodes.some((n) => n.id === e.from)).toBe(true);
          expect(r.graph.nodes.some((n) => n.id === e.to)).toBe(true);
        }
        expect(JSON.parse(JSON.stringify(r))).toBeTruthy();
      }
    });
  }
  it("clamps out-of-range inputs to the schema", () => {
    const r = simulate({ pluginId: "physics.gravity-scale", inputs: { factor: 999 } });
    expect(r.inputs.factor).toBe(5);
  });
  it("catalog is serialisable", () => expect(JSON.stringify(catalog()).length).toBeGreaterThan(1000));
  it("unknown plugins are rejected", () => expect(() => getPlugin("nope")).toThrow());
});
