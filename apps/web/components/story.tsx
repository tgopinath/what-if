"use client";
import { toStory, type SimResult } from "@whatif/engine";
import { Evidence } from "./ui";

/** The simulation retold in time order. Built only from the model's own output; each part shows its evidence level. */
export function StoryView({ result, question }: { result: SimResult; question: string }) {
  const parts = toStory(result, question);
  return (
    <div className="flex flex-col gap-4">
      {parts.map((p) => (
        <div key={p.heading}>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h3 className="text-[13px] font-semibold text-ink">{p.heading}</h3>
            {p.evidence && <Evidence ev={p.evidence} />}
          </div>
          <p className="text-[15px] leading-relaxed text-ink-2">{p.text}</p>
        </div>
      ))}
      <p className="text-[12px] text-ink-3">Retold from this model run only: no new facts or numbers are added. Change the variables and the story changes with them.</p>
    </div>
  );
}
