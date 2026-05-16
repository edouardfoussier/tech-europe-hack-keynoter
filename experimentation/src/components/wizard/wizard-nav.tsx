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
  nextLabel = "Continue",
  onNext,
  hideNext,
}: WizardNavProps) {
  const { prev, next, currentStep } = useProjectStore();

  const handleNext = () => {
    if (onNext) onNext();
    else next();
  };

  return (
    <div className="flex items-center justify-between pt-6 mt-4 border-t border-[color:var(--line)]">
      <Button
        variant="ghost"
        onClick={prev}
        disabled={currentStep === 1}
        className="btn-pill h-10 px-5 text-sm"
      >
        <ArrowLeft className="size-4" /> Back
      </Button>
      {!hideNext && (
        <Button
          onClick={handleNext}
          disabled={nextDisabled}
          className="btn-pill h-11 px-6 bg-[color:var(--brand)] text-white hover:bg-[color:var(--brand-2)] disabled:opacity-50"
        >
          {nextLabel}
          <ArrowRight className="size-4" />
        </Button>
      )}
    </div>
  );
}
