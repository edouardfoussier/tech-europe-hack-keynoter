"use client";

import Link from "next/link";
import { Stepper } from "@/components/wizard/stepper";
import { Step1Project } from "@/components/wizard/step-1-project";
import { Step2Team } from "@/components/wizard/step-2-team";
import { Step3Script } from "@/components/wizard/step-3-script";
import { Step4Generate } from "@/components/wizard/step-4-generate";
import { Step5Render } from "@/components/wizard/step-5-render";
import {
  DisplayTitle,
  Eyebrow,
  SerifEm,
} from "@/components/editorial/editorial";
import { useProjectStore } from "@/lib/store/project-store";

const STEP_LABELS: Record<number, { eyebrow: string; title: React.ReactNode }> = {
  1: {
    eyebrow: "Step 01 — Project",
    title: (
      <>
        Set the <SerifEm>scene</SerifEm>.
      </>
    ),
  },
  2: {
    eyebrow: "Step 02 — Team",
    title: (
      <>
        Who is on <SerifEm>camera</SerifEm>?
      </>
    ),
  },
  3: {
    eyebrow: "Step 03 — Script",
    title: (
      <>
        Write the <SerifEm>story</SerifEm>.
      </>
    ),
  },
  4: {
    eyebrow: "Step 04 — Generate",
    title: (
      <>
        Voice + <SerifEm>avatars</SerifEm>.
      </>
    ),
  },
  5: {
    eyebrow: "Step 05 — Render",
    title: (
      <>
        Cut the <SerifEm>final</SerifEm>.
      </>
    ),
  },
};

export default function WorkflowPage() {
  const currentStep = useProjectStore((s) => s.currentStep);
  const projectName = useProjectStore((s) => s.projectName);

  const heading = STEP_LABELS[currentStep];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="border-b border-[color:var(--line-2)]">
        <div className="mx-auto max-w-[1240px] px-6 sm:px-8 py-6 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 group"
            aria-label="Keynoter"
          >
            <span className="font-display text-2xl tracking-tight">
              Keynoter
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[color:var(--ink-3)]">
              workflow
            </span>
          </Link>
          <div className="hidden sm:flex items-center gap-6 font-mono text-xs uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
            <span>Paris AI Hack ’26</span>
            {projectName && (
              <span className="text-[color:var(--ink-2)]">
                · {projectName}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1240px] px-6 sm:px-8 py-10 sm:py-14 flex flex-col gap-10">
        <section className="flex flex-col gap-4">
          <Eyebrow>{heading.eyebrow}</Eyebrow>
          <DisplayTitle as="h1" size="xl">
            {heading.title}
          </DisplayTitle>
          <p className="max-w-xl text-base sm:text-lg text-[color:var(--ink-2)] leading-relaxed">
            {currentStep === 1 &&
              "Drop the silent video from keynoter, the chapter map, and tell us who you're pitching to."}
            {currentStep === 2 &&
              "Up to five people. Each one brings a selfie and a 30-second voice sample — we clone instantly."}
            {currentStep === 3 &&
              "We draft a script aligned to your chapters, assigned segment-by-segment. You edit anything."}
            {currentStep === 4 &&
              "We synthesize each voice line and animate the matching avatar. Done in parallel."}
            {currentStep === 5 &&
              "Preview the composition live, then render the final MP4."}
          </p>
        </section>

        <Stepper />

        <section>
          {currentStep === 1 && <Step1Project />}
          {currentStep === 2 && <Step2Team />}
          {currentStep === 3 && <Step3Script />}
          {currentStep === 4 && <Step4Generate />}
          {currentStep === 5 && <Step5Render />}
        </section>
      </main>

      <footer className="mt-auto border-t border-[color:var(--line)] py-8">
        <div className="mx-auto max-w-[1240px] px-6 sm:px-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 font-mono text-xs text-[color:var(--ink-3)]">
          <span>Built for Paris AI Hackathon — Keynoter workflow layer.</span>
          <span>Submission · 19:00</span>
        </div>
      </footer>
    </div>
  );
}
