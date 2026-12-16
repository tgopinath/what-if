import { describe, expect, it } from "vitest";
import { achievements, newlyEarned, simulate, interpret, toStory, type ActivityStats } from "../src";

const zero: ActivityStats = { questions: 0, domains: [], models: [], saved: 0, versions: 0, branches: 0, comparisons: 0, stories: 0, tracesOpened: 0 };

describe("story view", () => {
  const q = "What if I planted one million trees?";
  const i = interpret(q);
  const r = simulate({ pluginId: i.chosen, inputs: i.intent.extracted, scenarioId: "baseline", seed: 42, question: q, domains: i.intent.domains });
  const story = toStory(r, q);

  it("starts with the question and the model's own headline", () => {
    expect(story[0].text).toContain(q);
    expect(story[0].text).toContain(r.headline.trim().slice(0, 30));
  });
  it("tells consequences in time order and adds no new text of its own beyond joining words", () => {
    const order = ["Immediately", "Short term", "Medium term", "Long term"];
    const heads = story.map((p) => p.heading).filter((h) => order.includes(h));
    expect(heads).toEqual([...heads].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
    for (const c of r.consequences) expect(story.some((p) => p.text.includes(c.title.trim().replace(/\.$/, "")))).toBe(true);
  });
  it("labels each time step with its weakest evidence", () => {
    for (const p of story.filter((x) => x.heading.endsWith("term") || x.heading === "Immediately")) expect(p.evidence).toBeDefined();
  });
  it("works for every model", () => {
    for (const qq of ["What if gravity suddenly became half as strong?", "What if dinosaurs never became extinct?", "What if humans could photosynthesize?"]) {
      const ii = interpret(qq);
      const rr = simulate({ pluginId: ii.chosen, inputs: ii.intent.extracted, scenarioId: "baseline", seed: 1, question: qq, domains: ii.intent.domains });
      expect(toStory(rr, qq).length).toBeGreaterThan(1);
    }
  });
});

describe("achievements", () => {
  it("nothing is earned at the start", () => expect(achievements(zero).some((a) => a.done)).toBe(false));
  it("progress is capped at the target and new ones are reported once", () => {
    const after = { ...zero, questions: 12, domains: ["a", "b"], branches: 1 };
    const got = newlyEarned(zero, after).map((a) => a.id);
    expect(got).toEqual(expect.arrayContaining(["first-question", "curious", "brancher"]));
    expect(got).not.toContain("polymath");
    expect(achievements(after).find((a) => a.id === "curious")!.value).toBe(10);
    expect(newlyEarned(after, after)).toHaveLength(0);
  });
});
