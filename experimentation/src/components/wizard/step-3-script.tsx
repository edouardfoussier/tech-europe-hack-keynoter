"use client";

import { useState } from "react";
import {
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PaperPanel, SectionHead } from "@/components/editorial/editorial";
import { SegmentEditor } from "@/components/script/segment-editor";
import {
  useProjectStore,
  type ScriptSegment,
} from "@/lib/store/project-store";
import { WizardNav } from "./wizard-nav";

export function Step3Script() {
  const {
    projectName,
    language,
    chapters,
    targetAudience,
    tavilyContext,
    members,
    bubblePipEnabled,
    groupPhotoUrl,
    logoUrl,
    segments,
    setSegments,
  } = useProjectStore();

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/script/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName,
          language,
          chapters,
          targetAudience,
          tavilyContext,
          members: members.map((m) => ({
            id: m.id,
            name: m.name,
            role: m.role,
          })),
          bubblePipEnabled,
          hasGroupPhoto: !!groupPhotoUrl,
          hasLogo: !!logoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Script generation failed");
      const newSegments = data.segments as ScriptSegment[];
      setSegments(newSegments);
      toast.success(`Script generated · ${newSegments.length} segments`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error("Generation failed", { description: msg });
    } finally {
      setGenerating(false);
    }
  };

  const totalDuration = segments.reduce((acc, s) => acc + s.durationSec, 0);
  const speakingSegments = segments.filter((s) => s.text.trim());
  const orphanSpeakers = segments.filter(
    (s) => s.speakerId && !members.find((m) => m.id === s.speakerId),
  );

  return (
    <div className="flex flex-col gap-10">
      <SectionHead
        eyebrow={
          <>
            <Pencil className="size-3" />
            Draft
          </>
        }
        title={<>Generate, then edit every line.</>}
        blurb="GPT writes an aligned script using your chapters, team, and sponsor brief. Everything below is editable."
      />

      {/* Generate / regenerate panel */}
      <PaperPanel className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex flex-col gap-1.5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              inputs ready
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary" className="font-mono font-normal">
                {chapters.length} chapters
              </Badge>
              <Badge variant="secondary" className="font-mono font-normal">
                {members.length} member{members.length !== 1 && "s"}
              </Badge>
              <Badge variant="secondary" className="font-mono font-normal">
                {language.toUpperCase()}
              </Badge>
              {tavilyContext && (
                <Badge
                  className="font-mono font-normal bg-[color:var(--brand)] text-white"
                >
                  Tavily brief
                </Badge>
              )}
              {bubblePipEnabled && (
                <Badge variant="outline" className="font-mono font-normal">
                  PiP enabled
                </Badge>
              )}
            </div>
          </div>
          <Button
            onClick={handleGenerate}
            disabled={generating || chapters.length === 0}
            className="btn-pill bg-[color:var(--brand)] text-white hover:bg-[color:var(--brand-2)]"
          >
            {generating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : segments.length > 0 ? (
              <RefreshCw className="size-4" />
            ) : (
              <Wand2 className="size-4" />
            )}
            {segments.length > 0 ? "Regenerate" : "Generate script"}
          </Button>
        </div>
        {error && (
          <p className="font-mono text-xs text-destructive">{error}</p>
        )}
        {chapters.length === 0 && (
          <p className="text-sm text-[color:var(--ink-3)]">
            No chapters loaded — go back to step 1 and upload the chapters JSON.
          </p>
        )}
      </PaperPanel>

      {orphanSpeakers.length > 0 && (
        <Alert className="bg-[color:var(--paper)] border-[color:var(--brand)]/40">
          <Sparkles className="size-4 text-[color:var(--brand)]" />
          <AlertTitle>Speaker IDs from a previous run</AlertTitle>
          <AlertDescription>
            {orphanSpeakers.length} segment{orphanSpeakers.length > 1 ? "s reference" : " references"}{" "}
            a speaker that&apos;s no longer in the team. Reassign them below or
            regenerate the script.
          </AlertDescription>
        </Alert>
      )}

      {segments.length > 0 && (
        <section className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="font-display text-2xl">Script timeline</h3>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="font-mono font-normal">
                {segments.length} segments
              </Badge>
              <Badge variant="secondary" className="font-mono font-normal">
                ~{totalDuration}s total
              </Badge>
              <Badge variant="secondary" className="font-mono font-normal">
                {speakingSegments.length} spoken
              </Badge>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            {segments
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((segment, idx) => (
                <SegmentEditor
                  key={segment.id}
                  segment={segment}
                  index={idx}
                  members={members}
                />
              ))}
          </div>
        </section>
      )}

      <WizardNav nextDisabled={segments.length === 0} />
    </div>
  );
}
