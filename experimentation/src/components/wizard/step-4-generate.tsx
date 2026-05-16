"use client";

import { Sparkles } from "lucide-react";
import {
  PaperPanel,
  SectionHead,
} from "@/components/editorial/editorial";
import { WizardNav } from "./wizard-nav";

export function Step4Generate() {
  return (
    <div className="flex flex-col gap-10">
      <SectionHead
        eyebrow={
          <>
            <Sparkles className="size-3" />
            Coming up next
          </>
        }
        title={<>Render voice + avatars in parallel.</>}
        blurb="Each segment fires a Gradium TTS call, then (if applicable) a fal Aurora avatar pass. Progress per segment."
      />
      <PaperPanel className="text-center py-12 items-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)] mb-2">
          stub · wiring in progress
        </p>
        <p className="text-[color:var(--ink-2)] max-w-md">
          `Promise.allSettled` across all segments, with a live grid of
          per-segment status (queued → tts → avatar → ready).
        </p>
      </PaperPanel>
      <WizardNav />
    </div>
  );
}
