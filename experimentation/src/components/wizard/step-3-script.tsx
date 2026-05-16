"use client";

import { Pencil } from "lucide-react";
import {
  PaperPanel,
  SectionHead,
} from "@/components/editorial/editorial";
import { WizardNav } from "./wizard-nav";

export function Step3Script() {
  return (
    <div className="flex flex-col gap-10">
      <SectionHead
        eyebrow={
          <>
            <Pencil className="size-3" />
            Coming up next
          </>
        }
        title={<>Script generation, segment-by-segment.</>}
        blurb="OpenAI structured output → segments aligned to your chapters, assigned to members, fully editable."
      />
      <PaperPanel className="text-center py-12 items-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)] mb-2">
          stub · wiring in progress
        </p>
        <p className="text-[color:var(--ink-2)] max-w-md">
          Will draft a multi-speaker script — intro, per-chapter segments,
          outro — using your team, Tavily brief, and chapters as input. Each
          line gets a speaker assignment and expression hint.
        </p>
      </PaperPanel>
      <WizardNav />
    </div>
  );
}
