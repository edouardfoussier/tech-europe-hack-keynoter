"use client";

import { Check } from "lucide-react";
import { useProjectStore, type WizardStep } from "@/lib/store/project-store";
import { cn } from "@/lib/utils";

const STEPS: { id: WizardStep; label: string; sub: string }[] = [
  { id: 1, label: "Projet", sub: "vidéo + chapters + cible" },
  { id: 2, label: "Équipe", sub: "membres + clones" },
  { id: 3, label: "Script", sub: "généré + éditable" },
  { id: 4, label: "Génération", sub: "voix + avatars" },
  { id: 5, label: "Rendu", sub: "preview + export" },
];

export function Stepper() {
  const { currentStep, goToStep } = useProjectStore();

  return (
    <nav aria-label="Étapes" className="w-full">
      <ol className="flex w-full items-stretch justify-between gap-2 overflow-x-auto">
        {STEPS.map((step) => {
          const isActive = currentStep === step.id;
          const isDone = currentStep > step.id;
          return (
            <li key={step.id} className="flex flex-1 min-w-[140px]">
              <button
                type="button"
                onClick={() => goToStep(step.id)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-lg border bg-card px-3 py-2 text-left transition-colors",
                  isActive && "border-primary bg-primary/5 ring-2 ring-primary/20",
                  !isActive && "border-border hover:bg-muted/40",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-mono font-bold",
                    isActive && "bg-primary text-primary-foreground",
                    isDone && "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
                    !isActive && !isDone && "bg-muted text-muted-foreground",
                  )}
                >
                  {isDone ? <Check className="size-3.5" /> : step.id}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="text-sm font-semibold">{step.label}</span>
                  <span className="text-[11px] text-muted-foreground">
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
