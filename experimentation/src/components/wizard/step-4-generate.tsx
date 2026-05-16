"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Loader2,
  Mic,
  Play,
  RefreshCw,
  Sparkles,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PaperPanel, SectionHead } from "@/components/editorial/editorial";
import {
  useProjectStore,
  type ScriptSegment,
} from "@/lib/store/project-store";
import {
  DEFAULT_GRADIUM_VOICE_BY_LANGUAGE,
} from "@/lib/providers/default-voices";
import { cn } from "@/lib/utils";
import { WizardNav } from "./wizard-nav";

type SegmentRuntimeStatus =
  | "queued"
  | "tts"
  | "avatar"
  | "done"
  | "error"
  | "skipped";

function statusFor(
  seg: ScriptSegment,
  audioPresent: boolean,
  videoPresent: boolean,
  hasError: boolean,
  busy: boolean | "tts" | "avatar",
): SegmentRuntimeStatus {
  if (hasError) return "error";
  if (videoPresent) return "done";
  if (audioPresent) {
    if (seg.showAvatar) {
      return busy === "avatar" ? "avatar" : audioPresent ? "queued" : "tts";
    }
    return "done";
  }
  if (busy === "tts") return "tts";
  return "queued";
}

const STATUS_STYLE: Record<SegmentRuntimeStatus, { label: string; tone: string }> =
  {
    queued: { label: "queued", tone: "bg-[color:var(--bg-elev)] text-[color:var(--ink-3)]" },
    tts: { label: "TTS…", tone: "bg-[color:var(--brand)]/15 text-[color:var(--brand-2)]" },
    avatar: { label: "avatar…", tone: "bg-[color:var(--brand)]/30 text-[color:var(--brand-2)]" },
    done: { label: "done", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
    error: { label: "error", tone: "bg-destructive/15 text-destructive" },
    skipped: { label: "skipped", tone: "bg-[color:var(--bg-elev)] text-[color:var(--ink-3)]" },
  };

export function Step4Generate() {
  const {
    segments,
    audioBySegment,
    videoBySegment,
    errorBySegment,
    members,
    language,
    setAudio,
    setVideo,
    setSegmentError,
    clearGeneration,
  } = useProjectStore();

  const [running, setRunning] = useState(false);
  const [busyMap, setBusyMap] = useState<Record<string, "tts" | "avatar" | undefined>>(
    {},
  );

  const sortedSegments = useMemo(
    () => segments.slice().sort((a, b) => a.order - b.order),
    [segments],
  );

  const totalSegments = sortedSegments.length;
  const audioReady = Object.keys(audioBySegment).length;
  const videoReady = Object.keys(videoBySegment).length;
  const segmentsNeedingAvatar = sortedSegments.filter(
    (s) => s.showAvatar && s.speakerId,
  ).length;
  const errorCount = Object.keys(errorBySegment).length;

  const totalSteps = totalSegments + segmentsNeedingAvatar;
  const completedSteps = audioReady + videoReady;
  const progressPct =
    totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100);

  const updateBusy = (id: string, next?: "tts" | "avatar") =>
    setBusyMap((prev) => ({ ...prev, [id]: next }));

  const generateForSegment = async (
    segment: ScriptSegment,
  ): Promise<void> => {
    setSegmentError(segment.id);
    const member = segment.speakerId
      ? members.find((m) => m.id === segment.speakerId)
      : undefined;

    // 1) TTS
    const voiceId =
      member?.gradiumVoiceId ??
      DEFAULT_GRADIUM_VOICE_BY_LANGUAGE[language].id;
    const voiceLabel = member?.gradiumVoiceId
      ? `${member?.name ?? "member"} (cloned)`
      : DEFAULT_GRADIUM_VOICE_BY_LANGUAGE[language].name;

    if (!segment.text.trim()) {
      setSegmentError(segment.id, "Segment text is empty");
      return;
    }

    if (!audioBySegment[segment.id]) {
      try {
        updateBusy(segment.id, "tts");
        const res = await fetch("/api/voice/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: segment.text,
            voiceId,
            language,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "TTS failed");
        setAudio({
          segmentId: segment.id,
          url: data.audioUrl,
          durationSec: segment.durationSec,
          voiceId: voiceLabel,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSegmentError(segment.id, `TTS: ${msg}`);
        updateBusy(segment.id, undefined);
        return;
      }
    }

    // 2) Avatar (only when showAvatar AND we have a speaker with a selfie)
    const shouldAvatar = segment.showAvatar && member?.selfieUrl;
    if (!shouldAvatar) {
      updateBusy(segment.id, undefined);
      return;
    }
    if (videoBySegment[segment.id]) {
      updateBusy(segment.id, undefined);
      return;
    }

    try {
      updateBusy(segment.id, "avatar");
      // We need a Blob for the selfie. In-session it's on the member; if the
      // user reloaded, blob is gone — fall back to fetch on the object URL
      // (works if same session) or fail with a clear message.
      const selfieBlob =
        member?.selfieBlob ??
        (member?.selfieUrl
          ? await fetch(member.selfieUrl).then((r) => r.blob()).catch(() => null)
          : null);
      if (!selfieBlob) {
        throw new Error(
          "Selfie not in memory (session expired). Re-upload in Step 2.",
        );
      }
      // Audio: pull the data URL we just set and re-blob it for upload.
      const audioUrl = audioBySegment[segment.id]?.url;
      if (!audioUrl) throw new Error("Audio missing");
      const audioBlob = await fetch(audioUrl).then((r) => r.blob());

      const form = new FormData();
      form.append("photo", selfieBlob, "selfie.jpg");
      form.append("audio", audioBlob, "voice.wav");
      form.append("modelId", "aurora");
      form.append("resolution", "720p");
      if (segment.expression) form.append("prompt", segment.expression);

      const res = await fetch("/api/avatar/generate", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Avatar generation failed");
      setVideo({
        segmentId: segment.id,
        url: data.videoUrl,
        durationSec: data.duration ?? segment.durationSec,
        modelId: data.modelId ?? "aurora",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSegmentError(segment.id, `Avatar: ${msg}`);
    } finally {
      updateBusy(segment.id, undefined);
    }
  };

  const handleGenerateAll = async () => {
    if (sortedSegments.length === 0) return;
    setRunning(true);
    toast(`Generating ${sortedSegments.length} segments in parallel…`);
    const results = await Promise.allSettled(
      sortedSegments.map((s) => generateForSegment(s)),
    );
    setRunning(false);
    const failed = results.filter((r) => r.status === "rejected").length;
    if (failed === 0 && Object.keys(errorBySegment).length === 0) {
      toast.success("All segments generated");
    } else if (failed > 0) {
      toast.error(`${failed} segment(s) failed — see error chips`);
    }
  };

  const handleRetry = (segment: ScriptSegment) => {
    setSegmentError(segment.id);
    generateForSegment(segment);
  };

  const handleReset = () => {
    clearGeneration();
    toast("Cleared all generated audio + video");
  };

  const canNext =
    audioReady === sortedSegments.length && sortedSegments.length > 0;

  return (
    <div className="flex flex-col gap-10">
      <SectionHead
        eyebrow={
          <>
            <Sparkles className="size-3" />
            Bake
          </>
        }
        title={<>Voice each line, animate the avatars.</>}
        blurb="All segments fire in parallel: Gradium TTS first, then fal Aurora for the segments with avatars. Per-segment retry on failure."
      />

      <PaperPanel className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex flex-col gap-1.5 min-w-[180px]">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              run status
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary" className="font-mono font-normal">
                {audioReady}/{totalSegments} audio
              </Badge>
              <Badge variant="secondary" className="font-mono font-normal">
                {videoReady}/{segmentsNeedingAvatar} avatars
              </Badge>
              {errorCount > 0 && (
                <Badge className="font-mono font-normal bg-destructive text-destructive-foreground">
                  {errorCount} errors
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {(audioReady > 0 || videoReady > 0) && (
              <Button
                variant="ghost"
                size="sm"
                className="btn-pill"
                onClick={handleReset}
                disabled={running}
              >
                <RefreshCw className="size-4" /> Clear
              </Button>
            )}
            <Button
              onClick={handleGenerateAll}
              disabled={running || sortedSegments.length === 0}
              className="btn-pill bg-[color:var(--brand)] text-white hover:bg-[color:var(--brand-2)]"
            >
              {running ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {running
                ? "Generating…"
                : audioReady > 0
                  ? "Resume / regenerate"
                  : "Generate all segments"}
            </Button>
          </div>
        </div>
        <Progress value={progressPct} className="h-2" />
        <p className="font-mono text-[11px] text-[color:var(--ink-3)]">
          {completedSteps} / {totalSteps} steps complete ({progressPct}%)
        </p>
      </PaperPanel>

      {sortedSegments.length === 0 && (
        <Alert>
          <AlertTriangle className="size-4" />
          <AlertTitle>No script yet</AlertTitle>
          <AlertDescription>
            Go back to Step 3 and generate a script first.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {sortedSegments.map((seg, idx) => {
          const audio = audioBySegment[seg.id];
          const video = videoBySegment[seg.id];
          const error = errorBySegment[seg.id];
          const busy = busyMap[seg.id];
          const status = statusFor(seg, !!audio, !!video, !!error, busy ?? false);
          const styles = STATUS_STYLE[status];
          const member = seg.speakerId
            ? members.find((m) => m.id === seg.speakerId)
            : undefined;
          return (
            <div
              key={seg.id}
              className="paper-card p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
                    seg · {String(idx + 1).padStart(2, "0")}
                  </span>
                  <Badge
                    className={cn(
                      "font-mono font-normal text-[10px] uppercase tracking-wider",
                      styles.tone,
                    )}
                  >
                    {status === "tts" || status === "avatar" ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : status === "done" ? (
                      <CheckCircle2 className="size-3" />
                    ) : status === "error" ? (
                      <AlertTriangle className="size-3" />
                    ) : null}
                    {styles.label}
                  </Badge>
                  <Badge
                    variant="secondary"
                    className="font-mono font-normal text-[10px]"
                  >
                    {seg.durationSec}s
                  </Badge>
                </div>
                {error && (
                  <Button
                    size="xs"
                    variant="ghost"
                    className="btn-pill"
                    onClick={() => handleRetry(seg)}
                    disabled={running}
                  >
                    <RefreshCw className="size-3" /> retry
                  </Button>
                )}
              </div>

              <div className="flex items-start gap-3">
                {member?.selfieUrl ? (
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-full border bg-[color:var(--bg-elev)]">
                    <Image
                      src={member.selfieUrl}
                      alt={member.name || "speaker"}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                ) : (
                  <div className="size-12 shrink-0 rounded-full bg-[color:var(--bg-elev)] flex items-center justify-center">
                    <User className="size-5 text-[color:var(--ink-3)]" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[color:var(--ink-3)] mb-0.5">
                    {member?.name
                      ? `${member.name}${member.role ? ` · ${member.role}` : ""}`
                      : "voice-over"}
                    {seg.expression && ` · ${seg.expression}`}
                  </p>
                  <p className="text-sm leading-relaxed text-[color:var(--ink-2)] line-clamp-3">
                    {seg.text}
                  </p>
                </div>
              </div>

              {audio && (
                <div className="flex items-center gap-2">
                  <Mic className="size-3.5 text-[color:var(--ink-3)]" />
                  <audio
                    src={audio.url}
                    controls
                    className="flex-1 h-8"
                    preload="none"
                  />
                </div>
              )}

              {video && (
                <div className="flex items-start gap-2">
                  <Film className="size-3.5 mt-2 text-[color:var(--ink-3)] shrink-0" />
                  <video
                    src={video.url}
                    controls
                    className="flex-1 rounded-md bg-black aspect-video"
                  />
                </div>
              )}

              {seg.showAvatar && !member?.selfieUrl && (
                <p className="font-mono text-[10px] text-[color:var(--ink-3)]">
                  ⚠ showAvatar=true but speaker has no selfie — avatar skipped.
                </p>
              )}

              {error && (
                <p className="font-mono text-[10px] text-destructive">
                  {error}
                </p>
              )}

              {!audio && status === "queued" && !running && (
                <Button
                  size="xs"
                  variant="outline"
                  className="btn-pill self-start"
                  onClick={() => generateForSegment(seg)}
                >
                  <Play className="size-3" /> generate this one
                </Button>
              )}
            </div>
          );
        })}
      </div>

      <WizardNav nextDisabled={!canNext} />
    </div>
  );
}
