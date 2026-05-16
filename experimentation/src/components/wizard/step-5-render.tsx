"use client";

import { Film } from "lucide-react";
import {
  PaperPanel,
  SectionHead,
} from "@/components/editorial/editorial";
import { WizardNav } from "./wizard-nav";

export function Step5Render() {
  return (
    <div className="flex flex-col gap-10">
      <SectionHead
        eyebrow={
          <>
            <Film className="size-3" />
            Coming up next
          </>
        }
        title={<>Preview live, then export.</>}
        blurb="Remotion Player gives a live preview. Hit Render to bake the final MP4 via @remotion/renderer."
      />
      <PaperPanel className="text-center py-12 items-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)] mb-2">
          stub · wiring in progress
        </p>
        <p className="text-[color:var(--ink-2)] max-w-md">
          Composes intro bumper, member close-ups, screen segments with PiP,
          outro card → 1920×1080 MP4 you can download or share.
        </p>
      </PaperPanel>
      <WizardNav hideNext />
    </div>
  );
}
