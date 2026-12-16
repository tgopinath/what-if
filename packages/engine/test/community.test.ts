import { describe, expect, it } from "vitest";
import { afterReport, AUTO_HIDE_REPORTS, checkPost, isPostId, normalizePost, postId, type SharedPost } from "../src/community";
import { getPlugin, simulate } from "../src/index";

const base: SharedPost = { question: "What if Earth's gravity doubled?", title: "Gravity", pluginId: "physics.gravity-scale", pluginVersion: "1", inputs: {}, scenarioId: "baseline", seed: 42, domains: ["physics"], note: "", name: "" };

describe("community posts", () => {
  it("accepts an ordinary post", () => {
    expect(checkPost(normalizePost(base))).toEqual([]);
  });

  it("refuses links, contact details, abuse and restricted questions", () => {
    expect(checkPost({ ...base, note: "see www.spam.example.com" }).map((p) => p.message)).toContain("Links can't be posted.");
    expect(checkPost({ ...base, note: "call 98400 12345 now" }).map((p) => p.field)).toContain("note");
    expect(checkPost({ ...base, name: "me@example.com" }).map((p) => p.field)).toContain("name");
    expect(checkPost({ ...base, note: "this is shit" }).length).toBe(1);
    expect(checkPost({ ...base, question: "What if I made a dirty bomb?" }).map((p) => p.field)).toContain("question");
    expect(checkPost({ ...base, question: "   " }).length).toBeGreaterThan(0);
  });

  it("trims to the limits the rules enforce", () => {
    const n = normalizePost({ ...base, question: "x".repeat(500), note: " a \n\n b ", inputs: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`k${i}`, i])), seed: 1.5 });
    expect(n.question.length).toBe(200);
    expect(n.note).toBe("a b");
    expect(Object.keys(n.inputs).length).toBe(40);
    expect(n.seed).toBe(42);
  });

  it("makes ids that sort newest first", () => {
    const older = postId(1_700_000_000_000, () => 0.5);
    const newer = postId(1_800_000_000_000, () => 0.5);
    expect(isPostId(older) && isPostId(newer)).toBe(true);
    expect(newer < older).toBe(true);
    expect(isPostId("../x")).toBe(false);
  });

  it("hides a post after enough reports, and never brings back a removed one", () => {
    let p = { reports: 0, status: "live" as const as "live" | "hidden" | "removed" };
    for (let i = 1; i < AUTO_HIDE_REPORTS; i++) p = afterReport(p);
    expect(p.status).toBe("live");
    p = afterReport(p);
    expect(p).toEqual({ reports: AUTO_HIDE_REPORTS, status: "hidden" });
    expect(afterReport({ reports: 5, status: "removed" }).status).toBe("removed");
  });

  it("a shared post re-runs to the same numbers (results are never stored)", () => {
    const p = getPlugin("physics.gravity-scale");
    const run = () => simulate({ pluginId: p.id, inputs: base.inputs, scenarioId: base.scenarioId, seed: base.seed, question: base.question, domains: base.domains });
    expect(JSON.stringify(run().metrics)).toBe(JSON.stringify(run().metrics));
  });
});
