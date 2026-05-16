"use client";

import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  DisplayTitle,
  Eyebrow,
  PaperPanel,
  SectionHead,
  SerifEm,
} from "@/components/editorial/editorial";
import { SelfieCapture } from "@/components/team/selfie-capture";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AudioRecorder,
  type RecordedSample,
} from "@/components/voice/audio-recorder";
import { cn } from "@/lib/utils";
import type { KeynotePromoProps } from "@/remotion/schema";

type Stage =
  | "idle"
  | "rendering-demo"
  | "cloning-voice"
  | "speaking"
  | "lipsync"
  | "final-render"
  | "done"
  | "error";

const STAGE_ORDER: Stage[] = [
  "rendering-demo",
  "cloning-voice",
  "speaking",
  "lipsync",
  "final-render",
  "done",
];

const STAGE_META: Record<
  Exclude<Stage, "idle" | "error">,
  { label: string; sub: string }
> = {
  "rendering-demo": { label: "Demo", sub: "clone · analyze · render" },
  "cloning-voice": { label: "Voice clone", sub: "instant · Gradium" },
  speaking: { label: "Narrate", sub: "single TTS pass" },
  lipsync: { label: "Lipsync", sub: "fal omnihuman" },
  "final-render": { label: "Compose", sub: "Remotion render" },
  done: { label: "Ready", sub: "your keynote" },
};

type Language = "en" | "fr" | "es" | "it" | "zh";

type JobView = {
  id: string;
  status: "queued" | "cloning" | "analyzing" | "rendering" | "done" | "failed";
  progressMessage: string | null;
  error: { stage: string; message: string } | null;
  hasVideo: boolean;
};

type Storyboard = {
  projectTitle: string;
  tagline: string;
  narration: string;
  scenes: Array<{ id: string; durationInFrames: number }>;
};

export default function KeynotePage() {
  const [repoUrl, setRepoUrl] = useState("");
  const [reuseJobId, setReuseJobId] = useState("");
  const [forceReanalyze, setForceReanalyze] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const [selfie, setSelfie] = useState<File | null>(null);
  const [selfieUrl, setSelfieUrl] = useState<string | undefined>(undefined);
  const [voiceSample, setVoiceSample] = useState<File | null>(null);

  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [finalVideoUrl, setFinalVideoUrl] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (stage === "idle") startedRef.current = false;
  }, [stage]);

  const missing = [
    !repoUrl && !reuseJobId ? "repo url or reuse id" : null,
    !selfie ? "selfie" : null,
    !voiceSample ? "voice sample" : null,
  ].filter(Boolean) as string[];
  const canSubmit = missing.length === 0 && stage === "idle";

  const run = async () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setError(null);

    try {
      let jobId: string;
      if (reuseJobId.trim()) {
        setStage("rendering-demo");
        setProgress(`Reusing job ${reuseJobId.trim()}…`);
        jobId = reuseJobId.trim();
        const r = await fetch(`/api/jobs/${jobId}`);
        if (!r.ok)
          throw new Error(`reuse: job ${jobId} not found (${r.status})`);
        const j = (await r.json()) as JobView;
        if (j.status !== "done" || !j.hasVideo)
          throw new Error(
            `reuse: job ${jobId} status=${j.status} hasVideo=${j.hasVideo}`,
          );
      } else {
        setStage("rendering-demo");
        setProgress("Starting demo render…");
        const jobRes = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ repoUrl, force: forceReanalyze }),
        });
        if (!jobRes.ok)
          throw new Error(`Job create failed: ${jobRes.status}`);
        const created = (await jobRes.json()) as {
          id: string;
          cached?: boolean;
        };
        jobId = created.id;

        if (created.cached) {
          setProgress(`Cache hit — reusing prior demo (${jobId.slice(0, 8)}…)`);
        } else {
          while (true) {
            await new Promise((r) => setTimeout(r, 2500));
            const r = await fetch(`/api/jobs/${jobId}`);
            const job = (await r.json()) as JobView;
            if (job.progressMessage) setProgress(job.progressMessage);
            if (job.status === "failed")
              throw new Error(job.error?.message ?? "demo render failed");
            if (job.status === "done") break;
          }
        }
      }

      const fullRes = await fetch(`/api/jobs/${jobId}?include=storyboard`);
      const full = (await fullRes.json()) as JobView & {
        storyboard?: Storyboard;
      };
      if (!full.storyboard) throw new Error("storyboard missing");
      if (!full.storyboard.narration)
        throw new Error(
          "storyboard.narration missing — re-run analyze with the updated prompt",
        );

      const projectName = full.storyboard.projectTitle;
      const totalFrames = full.storyboard.scenes.reduce(
        (a, s) => a + s.durationInFrames,
        0,
      );
      const silentVideoUrl = `${window.location.origin}/api/jobs/${jobId}/video`;

      // 1. Voice clone (Gradium)
      setStage("cloning-voice");
      setProgress("Cloning your voice…");
      const cloneForm = new FormData();
      cloneForm.append("audio", voiceSample as File);
      cloneForm.append("name", `${projectName}-presenter`);
      cloneForm.append("language", language);
      const cloneRes = await fetch("/api/voice/clone", {
        method: "POST",
        body: cloneForm,
      });
      if (!cloneRes.ok)
        throw new Error(`voice clone: ${await cloneRes.text()}`);
      const { voiceId } = (await cloneRes.json()) as { voiceId: string };

      // 2. Single TTS pass over the whole narration
      setStage("speaking");
      setProgress("Speaking the full narration…");
      const ttsRes = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: full.storyboard.narration,
          voiceId,
        }),
      });
      if (!ttsRes.ok) throw new Error(`tts: ${await ttsRes.text()}`);
      const narrationAudioDataUrl = ((await ttsRes.json()) as {
        audioUrl: string;
      }).audioUrl;

      // 3. Single FAL lipsync covering the whole runtime
      setStage("lipsync");
      setProgress("Animating your avatar (one-shot lipsync)…");
      const narrationAudioBlob = await (
        await fetch(narrationAudioDataUrl)
      ).blob();
      const avForm = new FormData();
      avForm.append("photo", selfie as File);
      avForm.append(
        "audio",
        new File([narrationAudioBlob], "narration.wav", {
          type: narrationAudioBlob.type || "audio/wav",
        }),
      );
      avForm.append("modelId", "omnihuman");
      avForm.append("resolution", "720p");
      avForm.append("turboMode", "true");
      const avRes = await fetch("/api/avatar/generate", {
        method: "POST",
        body: avForm,
      });
      let lipsyncVideoUrl: string | undefined;
      let lipsyncDurationInFrames: number | undefined;
      if (avRes.ok) {
        const av = (await avRes.json()) as {
          videoUrl: string;
          duration?: number;
        };
        lipsyncVideoUrl = av.videoUrl;
        if (typeof av.duration === "number" && av.duration > 0) {
          lipsyncDurationInFrames = Math.round(av.duration * 30);
        }
      } else {
        const msg = await avRes.text();
        console.error("avatar gen failed", msg);
        // Bubble will be omitted; narration audio still plays.
      }

      // 4. Final Remotion render — Loom-style: demo full-bleed + locked bubble
      setStage("final-render");
      setProgress("Compositing the final video…");
      const inputProps: KeynotePromoProps = {
        projectName,
        tagline: full.storyboard.tagline,
        silentVideoUrl,
        narrationAudioUrl: narrationAudioDataUrl,
        lipsyncVideoUrl,
        lipsyncDurationInFrames,
        durationInFrames: totalFrames,
      };
      const renderRes = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputProps }),
      });
      if (!renderRes.ok) throw new Error(`render: ${await renderRes.text()}`);
      const { videoUrl } = (await renderRes.json()) as { videoUrl: string };
      setFinalVideoUrl(videoUrl);
      setStage("done");
      setProgress("Done.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStage("error");
    }
  };

  const currentIndex = STAGE_ORDER.indexOf(stage as (typeof STAGE_ORDER)[number]);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[color:var(--line-2)]">
        <div className="mx-auto max-w-[1180px] px-6 sm:px-8 py-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-display text-2xl tracking-tight">
              Keynoter
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[color:var(--ink-3)]">
              keynote
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-6 font-mono text-xs uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
            <span>Loom-style · cloned voice · lipsync</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] px-6 sm:px-8 py-10 sm:py-14 flex flex-col gap-10">
        <section className="flex flex-col gap-4">
          <Eyebrow>Single-shot keynote</Eyebrow>
          <DisplayTitle as="h1" size="xl">
            One repo. One face. One voice. → a <SerifEm>cinematic</SerifEm>{" "}
            walkthrough.
          </DisplayTitle>
          <p className="max-w-2xl text-base sm:text-lg text-[color:var(--ink-2)] leading-relaxed">
            Drop a public GitHub project, a selfie, and a 30-second voice
            sample. We render the silent demo from the code, clone your voice,
            draft a script aligned to chapters, lipsync your avatar, and
            composite the whole thing — you sit bottom-right like a Loom.
          </p>
        </section>

        {stage !== "idle" && <StageStrip currentIndex={currentIndex} />}

        {stage === "idle" && (
          <PaperPanel className="flex flex-col gap-8">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run();
              }}
              className="flex flex-col gap-8"
            >
              <FormSection
                eyebrow="A · Repo"
                title={
                  <>
                    What are we <SerifEm>showing</SerifEm>?
                  </>
                }
                blurb="Public GitHub repo. We clone it, read it with Codex, plan a storyboard, and render the silent demo."
              >
                <Field id="repo" label="GitHub repo URL">
                  <Input
                    id="repo"
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo"
                  />
                </Field>
                <Field
                  id="reuse"
                  label="Or — reuse an existing job ID (skips clone/analyze/render)"
                >
                  <Input
                    id="reuse"
                    value={reuseJobId}
                    onChange={(e) => setReuseJobId(e.target.value)}
                    placeholder="974aee37-9604-4914-835e-7d7819a03aa7"
                  />
                </Field>
                <label className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={forceReanalyze}
                    onChange={(e) => setForceReanalyze(e.target.checked)}
                    className="accent-[color:var(--brand)]"
                  />
                  Force re-analyze (skip per-repo cache)
                </label>
                <Field id="lang" label="Language">
                  <Select
                    value={language}
                    onValueChange={(v) => setLanguage(v as Language)}
                  >
                    <SelectTrigger id="lang">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="fr">Français</SelectItem>
                      <SelectItem value="es">Español</SelectItem>
                      <SelectItem value="it">Italiano</SelectItem>
                      <SelectItem value="zh">中文</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </FormSection>

              <div className="h-px bg-[color:var(--line)]" />

              <FormSection
                eyebrow="B · You"
                title={
                  <>
                    Who&apos;s on <SerifEm>camera</SerifEm>?
                  </>
                }
                blurb="Webcam selfie + a 30-second voice sample. We clone instantly and lipsync per segment."
              >
                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="flex flex-col gap-2">
                    <Label className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
                      Selfie
                    </Label>
                    <SelfieCapture
                      url={selfieUrl}
                      onChange={(blob, url) => {
                        if (blob) {
                          const f =
                            blob instanceof File
                              ? blob
                              : new File([blob], "selfie.jpg", {
                                  type: blob.type || "image/jpeg",
                                });
                          setSelfie(f);
                          setSelfieUrl(url ?? undefined);
                        } else {
                          setSelfie(null);
                          setSelfieUrl(undefined);
                        }
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
                      Voice sample · 10–60 s
                    </Label>
                    <AudioRecorder
                      onSample={(s: RecordedSample | null) => {
                        if (!s) {
                          setVoiceSample(null);
                          return;
                        }
                        const ext =
                          s.mimeType.split("/")[1]?.split(";")[0] ?? "webm";
                        setVoiceSample(
                          new File([s.blob], `voice.${ext}`, {
                            type: s.mimeType,
                          }),
                        );
                      }}
                    />
                  </div>
                </div>
              </FormSection>

              <div className="flex items-center justify-between gap-4">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
                  {missing.length
                    ? `Missing: ${missing.join(" · ")}`
                    : "~10–15 min · keep this tab open"}
                </p>
                <Button
                  type="submit"
                  disabled={!canSubmit}
                  size="lg"
                  className="btn-pill"
                >
                  Generate keynote →
                </Button>
              </div>
            </form>
          </PaperPanel>
        )}

        {stage !== "idle" && (
          <PaperPanel className="flex flex-col gap-3">
            <Eyebrow>Current stage</Eyebrow>
            <p className="font-display text-2xl tracking-tight">
              {stage === "error"
                ? "Something broke."
                : STAGE_META[stage as Exclude<Stage, "idle" | "error">]
                    ?.label}
            </p>
            <p className="text-[color:var(--ink-2)] text-base">{progress}</p>
            {error && (
              <p className="font-mono text-sm text-[color:var(--destructive)]">
                {error}
              </p>
            )}
          </PaperPanel>
        )}

        {finalVideoUrl && (
          <PaperPanel className="flex flex-col gap-4">
            <Eyebrow>Final keynote</Eyebrow>
            {/** biome-ignore lint/a11y/useMediaCaption: hackathon */}
            <video
              src={finalVideoUrl}
              controls
              className="w-full rounded-[var(--radius)] border border-[color:var(--line)]"
            />
            <a
              href={finalVideoUrl}
              download
              className="font-mono text-xs uppercase tracking-[0.14em] text-[color:var(--brand)] hover:underline"
            >
              Download MP4 →
            </a>
          </PaperPanel>
        )}
      </main>

      <footer className="mt-auto border-t border-[color:var(--line)] py-8">
        <div className="mx-auto max-w-[1180px] px-6 sm:px-8 font-mono text-xs text-[color:var(--ink-3)]">
          Keynoter — your release notes, but cinematic.
        </div>
      </footer>
    </div>
  );
}

function StageStrip({ currentIndex }: { currentIndex: number }) {
  return (
    <nav aria-label="Pipeline stages">
      <ol className="flex w-full items-stretch gap-3 overflow-x-auto pb-1">
        {STAGE_ORDER.map((s, i) => {
          const isActive = i === currentIndex;
          const isDone = i < currentIndex;
          const meta = STAGE_META[s as Exclude<Stage, "idle" | "error">];
          return (
            <li key={s} className="flex flex-1 min-w-[160px]">
              <div
                className={cn(
                  "flex w-full items-start gap-3 rounded-[var(--radius)] border px-4 py-3 text-left transition-colors",
                  isActive
                    ? "border-[color:var(--ink)] bg-[color:var(--paper)] shadow-[0_1px_0_rgba(0,0,0,0.04)]"
                    : "border-[color:var(--line)] bg-[color:var(--paper)]/60",
                )}
              >
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-semibold",
                    isActive &&
                      "bg-[color:var(--ink)] text-[color:var(--paper)]",
                    isDone && "bg-[color:var(--brand)] text-white",
                    !isActive &&
                      !isDone &&
                      "bg-[color:var(--bg-elev)] text-[color:var(--ink-3)]",
                  )}
                >
                  {isDone ? (
                    <Check className="size-3.5" />
                  ) : (
                    String(i + 1).padStart(2, "0")
                  )}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="font-display text-base font-semibold tracking-tight">
                    {meta.label}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[color:var(--ink-3)] mt-0.5">
                    {meta.sub}
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function FormSection({
  eyebrow,
  title,
  blurb,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  blurb?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5">
      <SectionHead eyebrow={eyebrow} title={title} blurb={blurb} />
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label
        htmlFor={id}
        className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]"
      >
        {label}
      </Label>
      {children}
    </div>
  );
}
