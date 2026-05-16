"use client";

import { Construction } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { WizardNav } from "./wizard-nav";

export function Step3Script() {
  return (
    <div className="flex flex-col gap-6">
      <Alert>
        <Construction className="size-4" />
        <AlertTitle>Step 3 — Script (à venir)</AlertTitle>
        <AlertDescription>
          OpenAI structured output → segments alignés aux chapitres, assignés
          aux membres, expression chips, durée par segment.
        </AlertDescription>
      </Alert>
      <WizardNav />
    </div>
  );
}
