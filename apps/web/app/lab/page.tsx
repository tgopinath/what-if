"use client";
import { Suspense } from "react";
import { Lab } from "./lab";

export default function LabPage() {
  return (
    <Suspense fallback={<p className="text-ink-3">Loading the lab…</p>}>
      <Lab />
    </Suspense>
  );
}
