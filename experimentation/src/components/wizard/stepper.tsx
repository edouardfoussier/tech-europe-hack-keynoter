"use client";

import { Check } from "lucide-react";
import { useProjectStore, type WizardStep } from "@/lib/store/project-store";
import { cn } from "@/lib/utils";

const STEPS: { id: WizardStep; label: string; sub: string }[] = [
  { id: 1, label: "Project", sub: "video · chapters · target" },
  { id: 2, label: "Team", sub: "members · clones" },
  { id: 3, label: "Script", sub: "draft · edit" },
  { id: 4, label: "Generate", sub: "voice · avatars" },
  { id: 5, label: "Render", sub: "preview · export" },
];

export function Stepper() {
  const { currentStep, goToStep } = useProjectStore();

  return (
    <nav aria-label="Étapes" className="w-full">
      <ol className="flex w-full items-stretch gap-3 overflow-x-auto pb-1">
        {STEPS.map((step, i) => {
          const isActive = currentStep === step.id;
          const isDone = currentStep > step.id;
          return (
            <li key={step.id} className="flex flex-1 min-w-[180px]">
              <button
                type="button"
                onClick={() => goToStep(step.id)}
                className={cn(
                  "group flex w-full items-start gap-3 rounded-[var(--radius)] border px-4 py-3 text-left transition-colors",
                  isActive
                    ? "border-[color:var(--ink)] bg-[color:var(--paper)] shadow-[0_1px_0_rgba(0,0,0,0.04)]"
                    : "border-[color:var(--line)] bg-[color:var(--paper)]/60 hover:bg-[color:var(--paper)]",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold",
                    isActive &&
                      "bg-[color:var(--ink)] text-[color:var(--paper)]",
                    isDone &&
                      "bg-[color:var(--brand)] text-white",
                    !isActive && !isDone &&
                      "bg-[color:var(--bg-elev)] text-[color:var(--ink-3)]",
                  )}
                >
                  {isDone ? (
                    <Check className="size-3.5" />
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="font-display text-base font-semibold tracking-tight">
                    {step.label}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[color:var(--ink-3)] mt-0.5">
                    {step.sub}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
