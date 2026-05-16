"use client";

import { Construction } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { WizardNav } from "./wizard-nav";

export function Step4Generate() {
  return (
    <div className="flex flex-col gap-6">
      <Alert>
        <Construction className="size-4" />
        <AlertTitle>Step 4 — Génération (à venir)</AlertTitle>
        <AlertDescription>
          Promise.allSettled sur tous les segments : TTS Gradium puis Aurora
          quand showAvatar. Progress bar par segment.
        </AlertDescription>
      </Alert>
      <WizardNav />
    </div>
  );
}
