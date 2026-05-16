"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  FileVideo,
  Image as ImageIcon,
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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-5 text-amber-500" />
            Projet & contexte
          </CardTitle>
          <CardDescription>
            Nom, langue de génération, logo (optionnel), et cible pour ajuster le
            ton du script.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="project-name">Nom du projet *</Label>
            <Input
              id="project-name"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Keynoter"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="language">Langue de la vidéo</Label>
            <Select
              value={language}
              onValueChange={(v) => setLanguage(v as Language)}
            >
              <SelectTrigger id="language" className="w-full">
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
            <Label>Logo (optionnel)</Label>
            <div className="flex items-center gap-3">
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
                onClick={() => logoInputRef.current?.click()}
              >
                <Upload className="size-4" /> Importer un logo
              </Button>
              {logoUrl && (
                <div className="flex items-center gap-2">
                  <div className="relative size-12 overflow-hidden rounded border bg-muted">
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
                  >
                    <X className="size-3" /> retirer
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileVideo className="size-5" />
            Vidéo silencieuse + chapitres
          </CardTitle>
          <CardDescription>
            Importe le MP4 généré par <code className="font-mono text-xs">keynoter</code> et le JSON de
            chapitres pour aligner le script.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-3">
            <Label>Vidéo silencieuse (MP4) *</Label>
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
              className="self-start"
              onClick={() => videoInputRef.current?.click()}
            >
              <Upload className="size-4" /> Importer le MP4
            </Button>
            {silentVideoUrl && (
              <div className="flex flex-col gap-2">
                <video
                  src={silentVideoUrl}
                  controls
                  muted
                  className="w-full rounded-md border bg-black"
                />
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {silentVideoMeta.name && (
                    <Badge variant="secondary" className="font-normal">
                      {silentVideoMeta.name}
                    </Badge>
                  )}
                  {silentVideoMeta.sizeKb && (
                    <Badge variant="secondary" className="font-normal">
                      {(silentVideoMeta.sizeKb / 1024).toFixed(1)} MB
                    </Badge>
                  )}
                  {silentVideoMeta.durationSec && (
                    <Badge variant="secondary" className="font-normal">
                      {silentVideoMeta.durationSec.toFixed(1)}s
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <Label>Chapitres (JSON) *</Label>
            <div className="flex items-center gap-2">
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
                onClick={() => chaptersInputRef.current?.click()}
              >
                <Upload className="size-4" /> Importer .json
              </Button>
              {chapters.length > 0 && (
                <Badge variant="default" className="font-normal">
                  {chapters.length} chapitres · {totalChapterDuration.toFixed(0)}s total
                </Badge>
              )}
            </div>
            <Textarea
              rows={8}
              value={chaptersText}
              onChange={(e) => handleChaptersTextChange(e.target.value)}
              placeholder={`[\n  { "startSec": 0, "endSec": 8, "label": "Dashboard", "description": "..." },\n  ...\n]`}
              className="font-mono text-xs"
            />
            <p className="text-xs text-muted-foreground">
              Format attendu : tableau de{" "}
              <code className="font-mono">
                {`{ startSec, endSec, label, description }`}
              </code>
              .
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="size-5" />
            Cible & sponsor research (Tavily)
          </CardTitle>
          <CardDescription>
            Optionnel — le contexte est injecté dans le prompt de génération du
            script pour adresser explicitement le sponsor ou le jury.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Input
              value={targetAudience ?? ""}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="ex: fal.ai, Mistral AI, le jury de Paris AI Hack…"
              className="flex-1 min-w-[200px]"
            />
            <Button
              onClick={runTavily}
              disabled={researching || !targetAudience?.trim()}
              variant="outline"
            >
              {researching ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Search className="size-4" />
              )}
              Rechercher
            </Button>
          </div>
          {tavilyContext && (
            <Alert>
              <ImageIcon className="size-4" />
              <AlertTitle>Contexte récupéré</AlertTitle>
              <AlertDescription className="whitespace-pre-line text-xs">
                {tavilyContext.slice(0, 600)}
                {tavilyContext.length > 600 && "…"}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <WizardNav nextDisabled={!canNext} />
    </div>
  );
}
