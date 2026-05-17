"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Download,
  Film,
  Layers,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import type { PhotoItem } from "@/components/photo/photo-input";
import {
  ANIMATION_MODELS,
  PROMPT_PRESETS,
  type AnimationModelId,
} from "@/lib/providers/animation-models";
import { cn } from "@/lib/utils";

interface AnimationResult {
  videoUrl: string;
  modelId: AnimationModelId;
  modelLabel: string;
  prompt: string;
  durationSec: number;
  costEstimate: number;
  elapsedMs: number;
  photoId: string;
  createdAt: number;
}

interface AnimationSectionProps {
  photos: PhotoItem[];
}

export function AnimationSection({ photos }: AnimationSectionProps) {
  const [modelId, setModelId] = useState<AnimationModelId>("kling-v2.5-turbo-pro");
  const [selectedPhotoId, setSelectedPhotoId] = useState<string>("");
  const [endPhotoFile, setEndPhotoFile] = useState<File | null>(null);
  const [endPhotoPreviewUrl, setEndPhotoPreviewUrl] = useState<string | null>(
    null,
  );
  const [prompt, setPrompt] = useState<string>(PROMPT_PRESETS[0].prompt);
  const [durationSec, setDurationSec] = useState<number>(5);
  const [aspectRatio, setAspectRatio] = useState<string>("16:9");
  const [generating, setGenerating] = useState(false);
  const [pendingModels, setPendingModels] = useState<Set<AnimationModelId>>(
    new Set(),
  );
  const [history, setHistory] = useState<AnimationResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const endPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const modelDef = ANIMATION_MODELS[modelId];

  const selectedPhoto = useMemo(
    () => photos.find((p) => p.id === selectedPhotoId),
    [photos, selectedPhotoId],
  );

  const handleModelChange = (next: AnimationModelId) => {
    setModelId(next);
    const def = ANIMATION_MODELS[next];
    if (!def.durations.includes(durationSec)) {
      setDurationSec(def.defaultDurationSec);
    }
  };

  const runAnimation = async (targetModelId: AnimationModelId) => {
    if (!selectedPhoto) throw new Error("Photo manquante");
    const def = ANIMATION_MODELS[targetModelId];
    const effectiveDuration = def.durations.includes(durationSec)
      ? durationSec
      : def.defaultDurationSec;

    setPendingModels((s) => new Set(s).add(targetModelId));
    try {
      const form = new FormData();
      form.append(
        "photo",
        new File([selectedPhoto.blob], "photo.jpg", {
          type: selectedPhoto.blob.type || "image/jpeg",
        }),
      );
      form.append("modelId", targetModelId);
      form.append("prompt", prompt);
      form.append("durationSec", String(effectiveDuration));
      if (def.acceptsAspectRatio) form.append("aspectRatio", aspectRatio);
      if (def.endImageField && endPhotoFile) {
        form.append("endPhoto", endPhotoFile);
      }

      const res = await fetch("/api/animate/image", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Animation failed");

      const result: AnimationResult = {
        videoUrl: data.videoUrl,
        modelId: targetModelId,
        modelLabel: def.label,
        prompt,
        durationSec: data.duration ?? effectiveDuration,
        costEstimate: data.costEstimate ?? effectiveDuration * def.pricePerSec,
        elapsedMs: data.elapsedMs ?? 0,
        photoId: selectedPhoto.id,
        createdAt: Date.now(),
      };
      setHistory((h) => [result, ...h].slice(0, 10));
      toast.success(
        `${def.label} → ${(result.elapsedMs / 1000).toFixed(1)}s (~$${result.costEstimate.toFixed(2)})`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`${def.label} échoué`, { description: msg });
      throw err;
    } finally {
      setPendingModels((s) => {
        const next = new Set(s);
        next.delete(targetModelId);
        return next;
      });
    }
  };

  const handleGenerate = async () => {
    if (!selectedPhoto) {
      toast.error("Sélectionne une photo");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      await runAnimation(modelId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateAll = async () => {
    if (!selectedPhoto) {
      toast.error("Sélectionne une photo");
      return;
    }
    setGenerating(true);
    setError(null);
    const ids = Object.keys(ANIMATION_MODELS) as AnimationModelId[];
    toast(`Lancement parallèle sur ${ids.length} modèles…`);
    await Promise.allSettled(ids.map((id) => runAnimation(id)));
    setGenerating(false);
  };

  const canGenerate = !!selectedPhoto && !generating;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Film className="size-5" />
          Photo animation · image-to-video
        </CardTitle>
        <CardDescription>
          Ranime la photo de groupe pour l&apos;intro / l&apos;outro. Compare
          plusieurs modèles fal sur le même prompt pour piquer le meilleur
          rendu.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {photos.length === 0 && (
          <Alert>
            <AlertTitle>Aucune photo</AlertTitle>
            <AlertDescription>
              Ajoute une photo de groupe dans la section 3 (photos).
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-2">
          <Label>Modèle</Label>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {(Object.values(ANIMATION_MODELS)).map((m) => {
              const isPending = pendingModels.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModelChange(m.id)}
                  className={cn(
                    "text-left rounded-lg border p-3 transition-colors",
                    modelId === m.id
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                      : "border-border hover:border-primary/50 hover:bg-muted/40",
                  )}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-sm flex items-center gap-1.5">
                      {isPending && (
                        <Loader2 className="size-3 animate-spin text-primary" />
                      )}
                      {m.label}
                    </span>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      ${m.pricePerSec}/s
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {m.description}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1.5">
                    {m.speedHint}
                  </p>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">
            fal id : <code className="font-mono">{modelDef.falId}</code>
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-2">
            <Label>Photo source</Label>
            <Select
              value={selectedPhotoId}
              onValueChange={(v) => setSelectedPhotoId(v as string)}
              disabled={photos.length === 0}
            >
              <SelectTrigger className="w-full">
                <span
                  data-slot="select-value"
                  className="flex flex-1 text-left truncate"
                >
                  {(() => {
                    const idx = photos.findIndex((p) => p.id === selectedPhotoId);
                    if (idx === -1) return "Choisir une photo";
                    const p = photos[idx];
                    return `Photo #${idx + 1} (${p.width}×${p.height})`;
                  })()}
                </span>
              </SelectTrigger>
              <SelectContent>
                {photos.map((p, i) => (
                  <SelectItem key={p.id} value={p.id}>
                    {`Photo #${i + 1} (${p.width}×${p.height} · ${p.source})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedPhoto && (
              <div className="relative aspect-video w-full max-w-md overflow-hidden rounded-md border bg-muted">
                <Image
                  src={selectedPhoto.url}
                  alt="source"
                  fill
                  className="object-cover"
                  unoptimized
                />
              </div>
            )}
          </div>
          <div className="grid gap-2">
            <Label>Durée (s)</Label>
            <Select
              value={String(durationSec)}
              onValueChange={(v) => setDurationSec(Number(v))}
            >
              <SelectTrigger className="w-full">
                <span
                  data-slot="select-value"
                  className="flex flex-1 text-left truncate"
                >
                  {durationSec}s · ~${(durationSec * modelDef.pricePerSec).toFixed(2)}
                </span>
              </SelectTrigger>
              <SelectContent>
                {modelDef.durations.map((d) => (
                  <SelectItem key={d} value={String(d)}>
                    {d}s · ~${(d * modelDef.pricePerSec).toFixed(2)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {modelDef.acceptsAspectRatio && (
              <>
                <Label>Aspect ratio</Label>
                <Select value={aspectRatio} onValueChange={setAspectRatio}>
                  <SelectTrigger className="w-full">
                    <span
                      data-slot="select-value"
                      className="flex flex-1 text-left truncate"
                    >
                      {aspectRatio}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="16:9">16:9 (paysage)</SelectItem>
                    <SelectItem value="9:16">9:16 (vertical)</SelectItem>
                    <SelectItem value="1:1">1:1 (carré)</SelectItem>
                  </SelectContent>
                </Select>
              </>
            )}
          </div>
        </div>

        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Label>Prompt</Label>
            <div className="flex gap-1 flex-wrap">
              {PROMPT_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setPrompt(p.prompt)}
                  className={cn(
                    "text-[10px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full border transition-colors",
                    prompt === p.prompt
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:bg-muted",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <Textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Slow cinematic camera dolly forward, subtle parallax…"
            className="bg-background"
          />
          <p className="text-[11px] text-muted-foreground">
            Astuce pour un &quot;ralenti&quot; cinématique : insiste sur
            &quot;slow&quot;, &quot;subtle&quot;, &quot;steady&quot;,
            &quot;no abrupt motion&quot;.
          </p>
        </div>

        {modelDef.endImageField && (
          <div className="grid gap-2 rounded-md border border-dashed bg-muted/30 p-3">
            <Label className="flex items-center gap-2">
              End frame (optionnel — VoodRadar-style chaining)
              <Badge variant="secondary" className="text-[10px] font-normal">
                {modelDef.endImageField === "end_image_url"
                  ? "Kling O3"
                  : "Kling tail"}
              </Badge>
            </Label>
            <p className="text-xs text-muted-foreground">
              Upload une 2e image vers laquelle la vidéo va transitionner
              proprement. Ex: ton logo &quot;Keynoter&quot; centered sur cream
              background → la photo de groupe se fond dedans à la fin.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={endPhotoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (!f.type.startsWith("image/")) {
                    toast.error("Image requise pour l'end frame");
                    return;
                  }
                  setEndPhotoFile(f);
                  if (endPhotoPreviewUrl) URL.revokeObjectURL(endPhotoPreviewUrl);
                  setEndPhotoPreviewUrl(URL.createObjectURL(f));
                  e.target.value = "";
                }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => endPhotoInputRef.current?.click()}
              >
                {endPhotoFile ? "Remplacer end frame" : "Importer end frame"}
              </Button>
              {endPhotoFile && (
                <>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {endPhotoFile.name}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (endPhotoPreviewUrl) URL.revokeObjectURL(endPhotoPreviewUrl);
                      setEndPhotoFile(null);
                      setEndPhotoPreviewUrl(null);
                    }}
                  >
                    Retirer
                  </Button>
                </>
              )}
            </div>
            {endPhotoPreviewUrl && (
              <Image
                src={endPhotoPreviewUrl}
                alt="end frame preview"
                width={200}
                height={120}
                unoptimized
                className="rounded border bg-black object-cover"
              />
            )}
          </div>
        )}

        {error && <p className="text-xs text-destructive break-words">{error}</p>}

        {history.length > 0 && (
          <div className="flex flex-col gap-2">
            <Label className="text-xs text-muted-foreground">
              Vidéos générées (récentes)
            </Label>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {history.map((r) => (
                <div
                  key={r.createdAt}
                  className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Badge variant="default" className="font-normal text-[10px]">
                      {r.modelLabel}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      ~${r.costEstimate.toFixed(2)} · {(r.elapsedMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                  <video
                    src={r.videoUrl}
                    controls
                    loop
                    autoPlay
                    muted
                    className="w-full rounded-md bg-black aspect-video"
                  />
                  <p className="text-[10px] text-muted-foreground line-clamp-2">
                    {r.prompt}
                  </p>
                  <a
                    href={r.videoUrl}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 self-start text-[10px] text-muted-foreground hover:text-foreground"
                  >
                    <Download className="size-3" /> download
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex items-center gap-2 flex-wrap">
        <Button onClick={handleGenerate} disabled={!canGenerate}>
          {pendingModels.has(modelId) ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Wand2 className="size-4" />
          )}
          Générer · {modelDef.label}
        </Button>
        <Button
          onClick={handleGenerateAll}
          disabled={!canGenerate}
          variant="outline"
        >
          {generating && pendingModels.size > 1 ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Layers className="size-4" />
          )}
          Comparer sur les 4 modèles
        </Button>
        {pendingModels.size > 0 && (
          <span className="text-xs text-muted-foreground">
            En cours : {Array.from(pendingModels).join(", ")}
          </span>
        )}
      </CardFooter>
    </Card>
  );
}
