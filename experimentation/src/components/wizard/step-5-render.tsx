"use client";

import { Construction } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { WizardNav } from "./wizard-nav";

export function Step5Render() {
  return (
    <div className="flex flex-col gap-6">
      <Alert>
        <Construction className="size-4" />
        <AlertTitle>Step 5 — Rendu (à venir)</AlertTitle>
        <AlertDescription>
          Remotion Player pour preview + /api/render avec @remotion/renderer
          pour produire le MP4 final.
        </AlertDescription>
      </Alert>
      <WizardNav hideNext />
    </div>
  );
}
