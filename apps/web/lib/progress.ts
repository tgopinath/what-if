"use client";
import { achievements, newlyEarned, type Achievement, type ActivityStats } from "@whatif/engine";
import { useEffect, useState } from "react";
import { store } from "./store";

/**
 * What the user has done, for Goals and achievements. Kept in this browser only, like saved simulations.
 * Saved / versions / branches come straight from the simulation store; the rest is a small activity log.
 */
interface Log { questions: string[]; domains: string[]; models: string[]; comparisons: number; stories: number; tracesOpened: number }
const KEY = "whatif.progress.v1";
const empty: Log = { questions: [], domains: [], models: [], comparisons: 0, stories: 0, tracesOpened: 0 };
const listeners = new Set<() => void>();
const earnedListeners = new Set<(a: Achievement[]) => void>();

function readLog(): Log {
  try { return { ...empty, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Log>) }; } catch { return empty; }
}

export function stats(log = readLog()): ActivityStats {
  const sims = store.all();
  return {
    questions: log.questions.length,
    domains: log.domains,
    models: log.models,
    saved: sims.length,
    versions: sims.reduce((n, s) => n + s.versions.length, 0),
    branches: sims.reduce((n, s) => n + s.branches.length, 0),
    comparisons: log.comparisons,
    stories: log.stories,
    tracesOpened: log.tracesOpened,
  };
}

function update(f: (l: Log) => Log) {
  const before = stats();
  const next = f(readLog());
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: progress lasts for the session only */ }
  announce(before, stats(next));
}

function announce(before: ActivityStats, after: ActivityStats) {
  const got = newlyEarned(before, after);
  if (got.length) earnedListeners.forEach((l) => l(got));
  listeners.forEach((l) => l());
}

const add = (xs: string[], ys: string[]) => [...new Set([...xs, ...ys])];

export const progress = {
  asked(question: string, domains: string[], model: string) {
    const q = question.trim().toLowerCase();
    update((l) => ({ ...l, questions: add(l.questions, [q]).slice(-500), domains: add(l.domains, domains), models: add(l.models, [model]) }));
  },
  compared: () => update((l) => ({ ...l, comparisons: l.comparisons + 1 })),
  readStory: () => update((l) => ({ ...l, stories: l.stories + 1 })),
  openedTrace: () => update((l) => ({ ...l, tracesOpened: l.tracesOpened + 1 })),
  /** Call around a store change (save, branch) so achievements it unlocks are announced. */
  around(change: () => void) { const before = stats(); change(); announce(before, stats()); },
  onEarned(f: (a: Achievement[]) => void) { earnedListeners.add(f); return () => void earnedListeners.delete(f); },
  reset() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } listeners.forEach((l) => l()); },
};

export function useAchievements() {
  const [list, setList] = useState(() => achievements({ questions: 0, domains: [], models: [], saved: 0, versions: 0, branches: 0, comparisons: 0, stories: 0, tracesOpened: 0 }));
  useEffect(() => {
    const l = () => setList(achievements(stats()));
    l();
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return list;
}
