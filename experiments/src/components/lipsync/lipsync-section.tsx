"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  Download,
  Film,
  Layers,
  Loader2,
  Sparkles,
  Upload,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import type { PhotoItem } from "@/components/photo/photo-input";
import {
  LIPSYNC_MODELS,
  type LipsyncModelId,
} from "@/lib/providers/lipsync-models";

export interface AudioClip {
  id: string;
  url: string;
  label: string;
  provider: string;
  voiceName: string;
  mimeType: string;
  text: string;
  createdAt: number;
  /** Approximate duration of the source text in seconds (rough estimate). */
  approxDurationSec?: number;
}

interface LipsyncSectionProps {
  photos: PhotoItem[];
  audioClips: AudioClip[];
}

interface VideoResult {
  videoUrl: string;
  mimeType: string;
  duration?: number;
  costEstimateUsd: number;
  photoId: string;
  audioLabel: string;
  resolution: string;
  modelId: LipsyncModelId;
  modelLabel: string;
  createdAt: number;
}

export function LipsyncSection({ photos, audioClips }: LipsyncSectionProps) {
  const [modelId, setModelId] = useState<LipsyncModelId>("omnihuman");
  const [selectedPhotoId, setSelectedPhotoId] = useState<string>("");
  const [selectedClipId, setSelectedClipId] = useState<string>("");
  const [uploadedAudio, setUploadedAudio] = useState<File | null>(null);
  const [resolution, setResolution] = useState<string>("720p");
  const [turboMode, setTurboMode] = useState(true);
  const [prompt, setPrompt] = useState<string>("");
  const [maskFile, setMaskFile] = useState<File | null>(null);
  const [maskPreviewUrl, setMaskPreviewUrl] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [pendingModels, setPendingModels] = useState<Set<LipsyncModelId>>(
    new Set(),
  );
  const [history, setHistory] = useState<VideoResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const maskInputRef = useRef<HTMLInputElement | null>(null);

  const modelDef = LIPSYNC_MODELS[modelId];

  // Keep resolution valid when model changes.
  const handleModelChange = (next: LipsyncModelId) => {
    setModelId(next);
    const allowedValues = LIPSYNC_MODELS[next].resolutions.map((r) => r.value);
    if (!allowedValues.includes(resolution)) {
      setResolution(allowedValues[0]);
    }
  };

  const selectedPhoto = useMemo(
    () => photos.find((p) => p.id === selectedPhotoId),
    [photos, selectedPhotoId],
  );
  const selectedClip = useMemo(
    () => audioClips.find((c) => c.id === selectedClipId),
    [audioClips, selectedClipId],
  );

  const buildForm = async (targetModelId: LipsyncModelId) => {
    if (!selectedPhoto) throw new Error("Photo manquante");
    if (!selectedClip && !uploadedAudio)
      throw new Error("Clip audio manquant");

    const def = LIPSYNC_MODELS[targetModelId];
    const allowedRes = def.resolutions.map((r) => r.value);
    const effectiveResolution = allowedRes.includes(resolution)
      ? resolution
      : allowedRes[0];

    const form = new FormData();
    form.append(
      "photo",
      new File([selectedPhoto.blob], "photo.jpg", {
        type: selectedPhoto.blob.type || "image/jpeg",
      }),
    );
    if (uploadedAudio) {
      form.append("audio", uploadedAudio);
    } else if (selectedClip) {
      if (
        selectedClip.url.startsWith("http") &&
        !selectedClip.url.includes("localhost")
      ) {
        form.append("audioUrl", selectedClip.url);
      } else {
        const audioBlob = await fetch(selectedClip.url).then((r) => r.blob());
        form.append(
          "audio",
          new File([audioBlob], "voice.wav", {
            type: audioBlob.type || "audio/wav",
          }),
        );
      }
    }
    form.append("modelId", targetModelId);
    form.append("resolution", effectiveResolution);
    if (def.supportsTurbo) form.append("turboMode", String(turboMode));
    if (def.acceptsPrompt && prompt.trim()) {
      form.append("prompt", prompt.trim());
    }
    if (def.acceptsMask && maskFile) {
      form.append("mask", maskFile);
    }
    return { form, effectiveResolution };
  };

  const runLipsync = async (targetModelId: LipsyncModelId) => {
    const def = LIPSYNC_MODELS[targetModelId];
    setPendingModels((s) => new Set(s).add(targetModelId));
    try {
      const { form, effectiveResolution } = await buildForm(targetModelId);

      const startedAt = performance.now();
      const res = await fetch("/api/lipsync", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Lipsync failed");
      const elapsed = Math.round(performance.now() - startedAt);

      const approxDuration =
        data.duration ?? selectedClip?.approxDurationSec ?? 15;
      const resDef = def.resolutions.find((r) => r.value === effectiveResolution);
      const costEstimate = approxDuration * (resDef?.pricePerSec ?? 0.16);

      const newResult: VideoResult = {
        videoUrl: data.videoUrl,
        mimeType: data.mimeType ?? "video/mp4",
        duration: data.duration,
        costEstimateUsd: costEstimate,
        photoId: selectedPhoto!.id,
        audioLabel: uploadedAudio?.name ?? selectedClip?.label ?? "audio",
        resolution: effectiveResolution,
        modelId: targetModelId,
        modelLabel: def.label,
        createdAt: Date.now(),
      };
      setHistory((h) => [newResult, ...h].slice(0, 12));
      toast.success(
        `${def.label} → vidéo en ${(elapsed / 1000).toFixed(1)}s (~$${costEstimate.toFixed(2)})`,
      );
      return newResult;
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
    if (!selectedClip && !uploadedAudio) {
      toast.error("Sélectionne un clip audio ou importe un fichier");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      await runLipsync(modelId);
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
    if (!selectedClip && !uploadedAudio) {
      toast.error("Sélectionne un clip audio ou importe un fichier");
      return;
    }
    setGenerating(true);
    setError(null);
    const allIds = Object.keys(LIPSYNC_MODELS) as LipsyncModelId[];
    toast(`Lancement parallèle sur ${allIds.length} modèles…`);
    const results = await Promise.allSettled(allIds.map((id) => runLipsync(id)));
    const failures = results.filter((r) => r.status === "rejected").length;
    if (failures > 0) {
      setError(`${failures} modèle(s) en erreur — voir toasts`);
    }
    setGenerating(false);
  };

  const handleAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("audio/")) {
      toast.error("Fichier audio requis");
      return;
    }
    setUploadedAudio(file);
    setSelectedClipId("");
    e.target.value = "";
  };

  const canGenerate =
    !!selectedPhoto && (!!selectedClip || !!uploadedAudio) && !generating;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Film className="size-5" />
          Avatar lipsync · comparateur de modèles
        </CardTitle>
        <CardDescription>
          Compare 3 modèles fal qui prennent photo + audio → vidéo parlante.
          Astuce : générer la même paire (photo + clip) sur les 3 modèles pour
          comparer la qualité/prix.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {photos.length === 0 && (
          <Alert>
            <AlertTitle>Aucune photo</AlertTitle>
            <AlertDescription>
              Ajoute au moins une photo dans la section 3 pour activer le
              lipsync.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-2">
          <Label>Modèle</Label>
          <div className="grid gap-2 sm:grid-cols-3">
            {Object.values(LIPSYNC_MODELS).map((m) => {
              const isPending = pendingModels.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModelChange(m.id)}
                  className={`text-left rounded-lg border p-3 transition-colors ${
                    modelId === m.id
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                      : "border-border hover:border-primary/50 hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-sm flex items-center gap-1.5">
                      {isPending && (
                        <Loader2 className="size-3 animate-spin text-primary" />
                      )}
                      {m.label}
                    </span>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      ${m.resolutions[0].pricePerSec}/s
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {m.description}
                  </p>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {modelDef.audioLimits} · fal id : <code className="font-mono">{modelDef.falId}</code>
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
                    return `Photo #${idx + 1} (${p.width}×${p.height} · ${p.source})`;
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
              <div className="relative aspect-square w-full max-w-[180px] overflow-hidden rounded-md border bg-muted">
                <Image
                  src={selectedPhoto.url}
                  alt="selected"
                  fill
                  className="object-cover"
                  unoptimized
                />
              </div>
            )}
          </div>

          <div className="grid gap-2">
            <Label>Audio source</Label>
            <Select
              value={selectedClipId}
              onValueChange={(v) => {
                setSelectedClipId(v as string);
                setUploadedAudio(null);
              }}
              disabled={audioClips.length === 0 && !!uploadedAudio}
            >
              <SelectTrigger className="w-full">
                <span
                  data-slot="select-value"
                  className="flex flex-1 text-left truncate"
                >
                  {audioClips.find((c) => c.id === selectedClipId)?.label ??
                    (audioClips.length === 0
                      ? "Aucun clip généré"
                      : "Choisir un clip généré")}
                </span>
              </SelectTrigger>
              <SelectContent>
                {audioClips.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={handleAudioFile}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => audioInputRef.current?.click()}
              >
                <Upload className="size-4" /> Ou importer un fichier audio
              </Button>
              {uploadedAudio && (
                <Badge variant="secondary" className="text-xs">
                  {uploadedAudio.name}
                </Badge>
              )}
            </div>
            {selectedClip && (
              <audio
                src={selectedClip.url}
                controls
                className="w-full"
                preload="none"
              />
            )}
            {uploadedAudio && (
              <audio
                src={URL.createObjectURL(uploadedAudio)}
                controls
                className="w-full"
                preload="none"
              />
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label>Résolution</Label>
            <Select
              value={resolution}
              onValueChange={(v) => setResolution(v as string)}
            >
              <SelectTrigger className="w-full">
                <span
                  data-slot="select-value"
                  className="flex flex-1 text-left truncate"
                >
                  {modelDef.resolutions.find((r) => r.value === resolution)
                    ?.label ?? resolution}
                </span>
              </SelectTrigger>
              <SelectContent>
                {modelDef.resolutions.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {`${r.label} · $${r.pricePerSec}/s`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {modelDef.supportsTurbo && (
            <div className="grid gap-2">
              <Label>Mode</Label>
              <Select
                value={turboMode ? "turbo" : "quality"}
                onValueChange={(v) => setTurboMode(v === "turbo")}
              >
                <SelectTrigger className="w-full">
                  <span
                    data-slot="select-value"
                    className="flex flex-1 text-left truncate"
                  >
                    {turboMode ? "Turbo (rapide)" : "Quality (plus lent)"}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="turbo">Turbo (rapide)</SelectItem>
                  <SelectItem value="quality">Quality (plus lent)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        {modelDef.acceptsPrompt && (
          <div className="grid gap-2">
            <Label htmlFor="lipsync-prompt">Prompt (optionnel)</Label>
            <Textarea
              id="lipsync-prompt"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="ex: confident product demo, slight smile"
            />
            <p className="text-[11px] text-muted-foreground">
              Astuce : décris l&apos;émotion / le ton souhaité pour
              l&apos;avatar.
            </p>
          </div>
        )}

        {modelDef.acceptsMask && (
          <div className="grid gap-2 rounded-md border border-dashed bg-muted/30 p-3">
            <Label className="flex items-center gap-2">
              Masque (optionnel — multi-personnes)
              <Badge variant="secondary" className="text-[10px] font-normal">
                OmniHuman only
              </Badge>
            </Label>
            <p className="text-xs text-muted-foreground">
              PNG noir/blanc de la même taille que la photo : zone{" "}
              <strong>blanche = visage qui parle</strong>, reste = noir. Sans
              masque, OmniHuman anime le visage le plus proéminent.
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <input
                ref={maskInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (!f.type.startsWith("image/")) {
                    toast.error("Image requise pour le masque");
                    return;
                  }
                  setMaskFile(f);
                  if (maskPreviewUrl) URL.revokeObjectURL(maskPreviewUrl);
                  setMaskPreviewUrl(URL.createObjectURL(f));
                  e.target.value = "";
                }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => maskInputRef.current?.click()}
              >
                <Upload className="size-4" />
                {maskFile ? "Remplacer le masque" : "Importer un masque"}
              </Button>
              {maskFile && (
                <>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {maskFile.name}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (maskPreviewUrl) URL.revokeObjectURL(maskPreviewUrl);
                      setMaskFile(null);
                      setMaskPreviewUrl(null);
                    }}
                  >
                    Retirer
                  </Button>
                </>
              )}
            </div>
            {maskPreviewUrl && (
              <Image
                src={maskPreviewUrl}
                alt="mask preview"
                width={120}
                height={120}
                unoptimized
                className="rounded border bg-black"
              />
            )}
          </div>
        )}

        {error && (
          <p className="text-xs text-destructive break-words">{error}</p>
        )}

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
                    <Badge
                      variant="default"
                      className="font-normal text-[10px]"
                    >
                      {r.modelLabel}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      ~${r.costEstimateUsd.toFixed(2)}
                    </span>
                  </div>
                  <video
                    src={r.videoUrl}
                    controls
                    className="w-full rounded-md bg-black"
                  />
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>
                      {r.resolution} · {r.duration?.toFixed(1) ?? "?"}s
                    </span>
                    <a
                      href={r.videoUrl}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-foreground"
                    >
                      <Download className="size-3" /> dl
                    </a>
                  </div>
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
            <Sparkles className="size-4" />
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
          Comparer sur les 3 modèles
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
