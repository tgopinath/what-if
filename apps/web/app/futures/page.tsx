"use client";
import { Suspense } from "react";
import { Futures } from "./futures";

export default function FuturesPage() {
  return (
    <Suspense fallback={<p className="text-ink-3">Loading…</p>}>
      <Futures />
    </Suspense>
  );
}
