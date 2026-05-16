"use client";

import { Film } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Stepper } from "@/components/wizard/stepper";
import { Step1Project } from "@/components/wizard/step-1-project";
import { Step2Team } from "@/components/wizard/step-2-team";
import { Step3Script } from "@/components/wizard/step-3-script";
import { Step4Generate } from "@/components/wizard/step-4-generate";
import { Step5Render } from "@/components/wizard/step-5-render";
import { useProjectStore } from "@/lib/store/project-store";

export default function WorkflowPage() {
  const currentStep = useProjectStore((s) => s.currentStep);
  const projectName = useProjectStore((s) => s.projectName);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-[10px]">
            keynoter · workflow
          </Badge>
          <Badge variant="outline" className="font-mono text-[10px]">
            paris-ai-hack
          </Badge>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight flex items-center gap-3">
          <Film className="size-8 text-indigo-500" />
          {projectName || "Compose your demo"}
        </h1>
        <p className="text-muted-foreground max-w-2xl text-sm">
          Layer voix clonée + avatars + script aligné aux chapitres au-dessus
          d&apos;une vidéo silencieuse générée par <code className="text-xs font-mono">keynoter</code>.
        </p>
      </header>

      <Stepper />

      <main>
        {currentStep === 1 && <Step1Project />}
        {currentStep === 2 && <Step2Team />}
        {currentStep === 3 && <Step3Script />}
        {currentStep === 4 && <Step4Generate />}
        {currentStep === 5 && <Step5Render />}
      </main>
    </div>
  );
}
