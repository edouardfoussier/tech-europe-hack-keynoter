"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProjectStore } from "@/lib/store/project-store";

interface WizardNavProps {
  nextDisabled?: boolean;
  nextLabel?: string;
  onNext?: () => void;
  hideNext?: boolean;
}

export function WizardNav({
  nextDisabled,
  nextLabel = "Suivant",
  onNext,
  hideNext,
}: WizardNavProps) {
  const { prev, next, currentStep } = useProjectStore();

  const handleNext = () => {
    if (onNext) onNext();
    else next();
  };

  return (
    <div className="flex items-center justify-between pt-4 border-t">
      <Button
        variant="ghost"
        onClick={prev}
        disabled={currentStep === 1}
      >
        <ArrowLeft className="size-4" /> Retour
      </Button>
      {!hideNext && (
        <Button onClick={handleNext} disabled={nextDisabled}>
          {nextLabel}
          <ArrowRight className="size-4" />
        </Button>
      )}
    </div>
  );
}
