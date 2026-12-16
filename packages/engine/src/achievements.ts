/**
 * Goals and achievements, worked out from what the user has done on this device. Every goal is about
 * exploring well (asking, branching, comparing, checking the maths), never about reaching a particular answer.
 */
export interface ActivityStats {
  questions: number;
  domains: string[];
  models: string[];
  saved: number;
  versions: number;
  branches: number;
  comparisons: number;
  stories: number;
  tracesOpened: number;
}

export interface Achievement {
  id: string;
  title: string;
  goal: string;
  target: number;
  progress: (s: ActivityStats) => number;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-question", title: "First what-if", goal: "Ask your first question", target: 1, progress: (s) => s.questions },
  { id: "curious", title: "Curious mind", goal: "Ask 10 questions", target: 10, progress: (s) => s.questions },
  { id: "polymath", title: "Polymath", goal: "Explore 8 different domains", target: 8, progress: (s) => s.domains.length },
  { id: "model-hopper", title: "Model hopper", goal: "Run 4 different models", target: 4, progress: (s) => s.models.length },
  { id: "keeper", title: "Keeper", goal: "Save a simulation", target: 1, progress: (s) => s.saved },
  { id: "revisionist", title: "Second thoughts", goal: "Save 5 versions", target: 5, progress: (s) => s.versions },
  { id: "brancher", title: "Fork in the road", goal: "Branch a future", target: 1, progress: (s) => s.branches },
  { id: "multiverse", title: "Multiverse", goal: "Make 6 branches", target: 6, progress: (s) => s.branches },
  { id: "comparer", title: "Side by side", goal: "Compare futures in Parallel Futures", target: 1, progress: (s) => s.comparisons },
  { id: "storyteller", title: "Storyteller", goal: "Read 3 simulations as a story", target: 3, progress: (s) => s.stories },
  { id: "show-your-working", title: "Show your working", goal: "Open 5 calculations", target: 5, progress: (s) => s.tracesOpened },
];

export interface AchievementStatus extends Achievement { value: number; done: boolean }

export function achievements(s: ActivityStats): AchievementStatus[] {
  return ACHIEVEMENTS.map((a) => {
    const value = Math.min(a.target, Math.max(0, a.progress(s)));
    return { ...a, value, done: value >= a.target };
  });
}

/** Achievements that are done in `after` but weren't in `before`. */
export function newlyEarned(before: ActivityStats, after: ActivityStats): Achievement[] {
  const was = new Set(achievements(before).filter((a) => a.done).map((a) => a.id));
  return achievements(after).filter((a) => a.done && !was.has(a.id));
}
