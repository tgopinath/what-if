"use client";
import type { Inputs } from "@whatif/engine";
import { useEffect, useState } from "react";

/**
 * Saved simulations. In the prototype they live in the browser; the shape
 * mirrors the Supabase tables (simulation_sessions → simulation_versions,
 * scenario_branches) so the storage adapter can be swapped without UI changes.
 */
export interface Version {
  id: string;
  pluginId: string;
  pluginVersion: string;
  inputs: Inputs;
  scenarioId: string;
  seed: number;
  createdAt: string;
}
export interface Branch {
  id: string;
  name: string;
  inputs: Inputs;
  scenarioId: string;
  seed: number;
  createdAt: string;
}
export interface SavedSim {
  id: string;
  question: string;
  pluginId: string;
  title: string;
  domains: string[];
  versions: Version[];
  branches: Branch[];
  createdAt: string;
  updatedAt: string;
}

const KEY = "whatif.sims.v1";
const listeners = new Set<() => void>();

function read(): SavedSim[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as SavedSim[];
  } catch {
    return [];
  }
}
function write(sims: SavedSim[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(sims));
  } catch {
    /* storage may be unavailable (private mode); the session still works in memory */
  }
  listeners.forEach((l) => l());
}

export const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();

export const store = {
  all: read,
  get: (id: string) => read().find((s) => s.id === id),
  upsert(sim: SavedSim) {
    const all = read().filter((s) => s.id !== sim.id);
    write([{ ...sim, updatedAt: now() }, ...all]);
  },
  remove(id: string) {
    write(read().filter((s) => s.id !== id));
  },
  addVersion(id: string, v: Omit<Version, "id" | "createdAt">) {
    const s = read().find((x) => x.id === id);
    if (!s) return;
    store.upsert({ ...s, versions: [...s.versions, { ...v, id: uid(), createdAt: now() }] });
  },
  addBranch(id: string, b: Omit<Branch, "id" | "createdAt">) {
    const s = read().find((x) => x.id === id);
    if (!s) return;
    const branch = { ...b, id: uid(), createdAt: now() };
    store.upsert({ ...s, branches: [...s.branches, branch] });
    return branch;
  },
  removeBranch(id: string, branchId: string) {
    const s = read().find((x) => x.id === id);
    if (!s) return;
    store.upsert({ ...s, branches: s.branches.filter((b) => b.id !== branchId) });
  },
  create(p: Omit<SavedSim, "id" | "createdAt" | "updatedAt">) {
    const sim: SavedSim = { ...p, id: uid(), createdAt: now(), updatedAt: now() };
    write([sim, ...read()]);
    return sim;
  },
};

export function useSims() {
  const [sims, setSims] = useState<SavedSim[]>([]);
  useEffect(() => {
    const l = () => setSims(read());
    l();
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  return sims;
}
