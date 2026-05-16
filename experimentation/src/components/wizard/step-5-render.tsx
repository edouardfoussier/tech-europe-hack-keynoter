"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Download,
  Film,
  Loader2,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PaperPanel, SectionHead } from "@/components/editorial/editorial";
import { useProjectStore } from "@/lib/store/project-store";
import { buildInputProps } from "@/lib/build-input-props";
import {
  FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from "@/remotion/schema";
import { computeTotalFrames } from "@/remotion/KeynotePromo";
import { WizardNav } from "./wizard-nav";

// `@remotion/player` is client-only and ships its own Suspense boundary;
// dynamic import avoids SSR.
const Player = dynamic(
  () => import("@remotion/player").then((m) => m.Player),
  { ssr: false },
);

const KeynotePromoLazy = dynamic(
  () =>
    import("@/remotion/KeynotePromo").then((m) => ({
      default: m.KeynotePromo,
    })),
  { ssr: false },
);

export function Step5Render() {
  const store = useProjectStore();
  const inputProps = useMemo(() => buildInputProps(store), [store]);
  const totalFrames = useMemo(
    () => Math.max(60, computeTotalFrames(inputProps.segments)),
    [inputProps.segments],
  );

  const [rendering, setRendering] = useState(false);
  const [renderUrl, setRenderUrl] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  const missingAudio = inputProps.segments.filter((s) => !s.audioUrl);
  const missingAvatar = inputProps.segments.filter(
    (s) => s.speakerSelfieUrl && !s.videoUrl && s.type !== "screen-voiceover",
  );

  const canRender =
    inputProps.segments.length > 0 && missingAudio.length === 0;

  const handleRender = async () => {
    setRendering(true);
    setRenderError(null);
    setRenderUrl(null);
    try {
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputProps }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Render failed");
      setRenderUrl(data.videoUrl);
      store.setFinalVideoUrl(data.videoUrl);
      toast.success("Final video ready");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setRenderError(msg);
      toast.error("Render failed", { description: msg });
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="flex flex-col gap-10">
      <SectionHead
        eyebrow={
          <>
            <Film className="size-3" />
            Cut
          </>
        }
        title={<>Preview, then export.</>}
        blurb="Live composition driven by Remotion Player. Hit Render to bake the final MP4."
      />

      {inputProps.segments.length === 0 ? (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>No segments to render</AlertTitle>
          <AlertDescription>
            Generate a script in step 3 first.
          </AlertDescription>
        </Alert>
      ) : (
        <PaperPanel className="flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="font-mono font-normal">
                {inputProps.segments.length} segments
              </Badge>
              <Badge variant="secondary" className="font-mono font-normal">
                {(totalFrames / FPS).toFixed(1)}s · {totalFrames} frames @ {FPS}fps
              </Badge>
              <Badge variant="secondary" className="font-mono font-normal">
                {VIDEO_WIDTH}×{VIDEO_HEIGHT}
              </Badge>
              {missingAudio.length > 0 && (
                <Badge className="font-mono font-normal bg-destructive text-destructive-foreground">
                  {missingAudio.length} missing audio
                </Badge>
              )}
            </div>
            <Button
              onClick={handleRender}
              disabled={!canRender || rendering}
              className="btn-pill bg-[color:var(--brand)] text-white hover:bg-[color:var(--brand-2)]"
            >
              {rendering ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Play className="size-4" />
              )}
              {rendering ? "Rendering…" : "Render MP4"}
            </Button>
          </div>

          <div className="rounded-[var(--radius)] overflow-hidden border border-[color:var(--line)] bg-black">
            <Player
              component={KeynotePromoLazy}
              inputProps={inputProps}
              durationInFrames={totalFrames}
              fps={FPS}
              compositionWidth={VIDEO_WIDTH}
              compositionHeight={VIDEO_HEIGHT}
              controls
              loop={false}
              style={{ width: "100%", aspectRatio: "16/9" }}
              acknowledgeRemotionLicense
            />
          </div>

          {missingAudio.length > 0 && (
            <Alert>
              <AlertTriangle className="size-4" />
              <AlertTitle>Some segments are silent</AlertTitle>
              <AlertDescription>
                {missingAudio.length} segment(s) have no audio yet. Go back to
                step 4 and generate them.
              </AlertDescription>
            </Alert>
          )}
          {missingAvatar.length > 0 && (
            <p className="font-mono text-[11px] text-[color:var(--ink-3)]">
              ⓘ {missingAvatar.length} segment(s) with a speaker will use a
              static selfie (no avatar video generated yet).
            </p>
          )}
        </PaperPanel>
      )}

      {renderError && (
        <Alert className="border-destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Render error</AlertTitle>
          <AlertDescription className="font-mono text-xs break-words">
            {renderError}
          </AlertDescription>
        </Alert>
      )}

      {renderUrl && (
        <PaperPanel className="flex flex-col gap-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--brand)]">
            ✓ rendered
          </p>
          <video
            src={renderUrl}
            controls
            className="w-full rounded-[var(--radius)] bg-black"
          />
          <a
            href={renderUrl}
            download="keynoter-demo.mp4"
            target="_blank"
            rel="noreferrer"
            className="self-start"
          >
            <Button variant="outline" className="btn-pill">
              <Download className="size-4" /> Download MP4
            </Button>
          </a>
        </PaperPanel>
      )}

      <WizardNav hideNext />
    </div>
  );
}
