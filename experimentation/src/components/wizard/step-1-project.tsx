"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  FileVideo,
  Loader2,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PaperPanel, SectionHead } from "@/components/editorial/editorial";
import {
  useProjectStore,
  type Chapter,
  type Language,
} from "@/lib/store/project-store";
import { WizardNav } from "./wizard-nav";

const LANGUAGE_LABELS: Record<Language, string> = {
  fr: "Français",
  en: "English",
  es: "Español",
  it: "Italiano",
  zh: "中文",
};

export function Step1Project() {
  const {
    projectName,
    setProjectName,
    logoUrl,
    setLogo,
    silentVideoUrl,
    setSilentVideo,
    chapters,
    setChapters,
    targetAudience,
    setTargetAudience,
    tavilyContext,
    setTavilyContext,
    language,
    setLanguage,
  } = useProjectStore();

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const chaptersInputRef = useRef<HTMLInputElement | null>(null);
  const [chaptersText, setChaptersText] = useState<string>(
    chapters.length ? JSON.stringify(chapters, null, 2) : "",
  );
  const [researching, setResearching] = useState(false);
  const [silentVideoMeta, setSilentVideoMeta] = useState<{
    name?: string;
    sizeKb?: number;
    durationSec?: number;
  }>({});

  useEffect(() => {
    if (silentVideoUrl) {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.src = silentVideoUrl;
      v.onloadedmetadata = () =>
        setSilentVideoMeta((m) => ({ ...m, durationSec: v.duration }));
    }
  }, [silentVideoUrl]);

  const handleVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      toast.error("Fichier vidéo requis");
      return;
    }
    const url = URL.createObjectURL(file);
    setSilentVideo(file, url);
    setSilentVideoMeta({ name: file.name, sizeKb: file.size / 1024 });
    e.target.value = "";
  };

  const handleLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Image requise");
      return;
    }
    const url = URL.createObjectURL(file);
    setLogo(file, url);
    e.target.value = "";
  };

  const handleChaptersFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setChaptersText(text);
    try {
      const parsed = JSON.parse(text) as Chapter[];
      validateAndSetChapters(parsed);
    } catch (err) {
      toast.error("JSON invalide", {
        description: err instanceof Error ? err.message : String(err),
      });
    }
    e.target.value = "";
  };

  const validateAndSetChapters = (raw: unknown) => {
    if (!Array.isArray(raw)) {
      toast.error("Format attendu : tableau de chapitres");
      return;
    }
    const ok: Chapter[] = [];
    for (const c of raw) {
      if (
        typeof c === "object" &&
        c !== null &&
        typeof (c as Chapter).startSec === "number" &&
        typeof (c as Chapter).endSec === "number" &&
        typeof (c as Chapter).label === "string"
      ) {
        ok.push({
          startSec: (c as Chapter).startSec,
          endSec: (c as Chapter).endSec,
          label: (c as Chapter).label,
          description: (c as Chapter).description ?? "",
        });
      }
    }
    if (ok.length === 0) {
      toast.error("Aucun chapitre valide trouvé");
      return;
    }
    setChapters(ok);
    toast.success(`${ok.length} chapitres chargés`);
  };

  const handleChaptersTextChange = (v: string) => {
    setChaptersText(v);
    if (!v.trim()) {
      setChapters([]);
      return;
    }
    try {
      const parsed = JSON.parse(v);
      validateAndSetChapters(parsed);
    } catch {
      // silently ignore until valid JSON
    }
  };

  const runTavily = async () => {
    if (!targetAudience?.trim()) {
      toast.error("Entre une cible (sponsor, entreprise, jury)");
      return;
    }
    setResearching(true);
    try {
      const res = await fetch("/api/target/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: targetAudience.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tavily failed");
      setTavilyContext(data.context);
      toast.success("Contexte cible récupéré");
    } catch (err) {
      toast.error("Tavily échoué", {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setResearching(false);
    }
  };

  const canNext = !!projectName.trim() && !!silentVideoUrl && chapters.length > 0;

  const totalChapterDuration =
    chapters.length > 0
      ? chapters[chapters.length - 1].endSec - chapters[0].startSec
      : 0;

  return (
    <div className="flex flex-col gap-10">
      {/* Project identity */}
      <section>
        <SectionHead
          eyebrow={
            <>
              <Sparkles className="size-3 text-[color:var(--brand)]" />
              Identity
            </>
          }
          title={<>Name it, pick a language, drop a logo.</>}
          blurb="Optional logo + chosen output language drive the script generation tone."
        />
        <PaperPanel className="grid gap-5 md:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="project-name">Project name *</Label>
            <Input
              id="project-name"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Keynoter"
              className="bg-background"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="language">Output language</Label>
            <Select
              value={language}
              onValueChange={(v) => setLanguage(v as Language)}
            >
              <SelectTrigger id="language" className="w-full bg-background">
                <span
                  data-slot="select-value"
                  className="flex flex-1 text-left truncate"
                >
                  {LANGUAGE_LABELS[language]}
                </span>
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(LANGUAGE_LABELS) as Language[]).map((l) => (
                  <SelectItem key={l} value={l}>
                    {LANGUAGE_LABELS[l]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2 md:col-span-2">
            <Label>Logo (optional)</Label>
            <div className="flex items-center gap-3 flex-wrap">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogo}
              />
              <Button
                variant="outline"
                size="sm"
                className="btn-pill"
                onClick={() => logoInputRef.current?.click()}
              >
                <Upload className="size-4" /> Upload a logo
              </Button>
              {logoUrl && (
                <div className="flex items-center gap-2">
                  <div className="relative size-12 overflow-hidden rounded border bg-[color:var(--bg-elev)]">
                    <Image
                      src={logoUrl}
                      alt="logo"
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setLogo(undefined, undefined)}
                    className="btn-pill"
                  >
                    <X className="size-3" /> Remove
                  </Button>
                </div>
              )}
            </div>
          </div>
        </PaperPanel>
      </section>

      {/* Silent video + chapters */}
      <section>
        <SectionHead
          eyebrow={
            <>
              <FileVideo className="size-3" />
              Inputs from keynoter
            </>
          }
          title={<>Silent video + chapter map.</>}
          blurb="Drop the MP4 your teammate generated, plus the JSON describing each slide's timing."
        />
        <PaperPanel className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-3">
            <Label>Silent video (MP4) *</Label>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={handleVideo}
            />
            <Button
              variant="outline"
              size="sm"
              className="btn-pill self-start"
              onClick={() => videoInputRef.current?.click()}
            >
              <Upload className="size-4" /> Upload .mp4
            </Button>
            {silentVideoUrl && (
              <div className="flex flex-col gap-2">
                <video
                  src={silentVideoUrl}
                  controls
                  muted
                  className="w-full rounded-[var(--radius)] border border-[color:var(--line)] bg-black"
                />
                <div className="flex flex-wrap gap-2 text-xs">
                  {silentVideoMeta.name && (
                    <Badge variant="secondary" className="font-mono font-normal">
                      {silentVideoMeta.name}
                    </Badge>
                  )}
                  {silentVideoMeta.sizeKb && (
                    <Badge variant="secondary" className="font-mono font-normal">
                      {(silentVideoMeta.sizeKb / 1024).toFixed(1)} MB
                    </Badge>
                  )}
                  {silentVideoMeta.durationSec && (
                    <Badge variant="secondary" className="font-mono font-normal">
                      {silentVideoMeta.durationSec.toFixed(1)}s
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <Label>Chapters (JSON) *</Label>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={chaptersInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleChaptersFile}
              />
              <Button
                variant="outline"
                size="sm"
                className="btn-pill"
                onClick={() => chaptersInputRef.current?.click()}
              >
                <Upload className="size-4" /> Upload .json
              </Button>
              {chapters.length > 0 && (
                <Badge
                  className="font-mono font-normal bg-[color:var(--brand)] text-white"
                >
                  {chapters.length} chapters · {totalChapterDuration.toFixed(0)}s
                </Badge>
              )}
            </div>
            <Textarea
              rows={8}
              value={chaptersText}
              onChange={(e) => handleChaptersTextChange(e.target.value)}
              placeholder={`[\n  { "startSec": 0, "endSec": 8, "label": "Dashboard", "description": "..." },\n  ...\n]`}
              className="font-mono text-xs bg-background"
            />
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[color:var(--ink-3)]">
              expected · array of {`{ startSec, endSec, label, description }`}
            </p>
          </div>
        </PaperPanel>
      </section>

      {/* Tavily target research */}
      <section>
        <SectionHead
          eyebrow={
            <>
              <Search className="size-3" />
              Audience research · Tavily
            </>
          }
          title={<>Tailor the pitch to a sponsor.</>}
          blurb="Optional — pulls public context about your target so the script speaks their language."
        />
        <PaperPanel className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Input
              value={targetAudience ?? ""}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="ex: fal.ai, Mistral AI, the Paris AI Hack jury…"
              className="flex-1 min-w-[200px] bg-background"
            />
            <Button
              onClick={runTavily}
              disabled={researching || !targetAudience?.trim()}
              variant="outline"
              className="btn-pill"
            >
              {researching ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Search className="size-4" />
              )}
              Research
            </Button>
          </div>
          {tavilyContext && (
            <Alert className="bg-[color:var(--bg-elev)] border-[color:var(--line)]">
              <Sparkles className="size-4" />
              <AlertTitle>Brief recovered</AlertTitle>
              <AlertDescription className="whitespace-pre-line text-xs">
                {tavilyContext.slice(0, 600)}
                {tavilyContext.length > 600 && "…"}
              </AlertDescription>
            </Alert>
          )}
        </PaperPanel>
      </section>

      <WizardNav nextDisabled={!canNext} />
    </div>
  );
}
