"use client";

import { useEffect, useState } from "react";
import { Loader2, Play, Wand2 } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { RecordedSample } from "./audio-recorder";
import type { Voice, VoiceProviderId } from "@/lib/providers/types";

export interface GeneratedClipPayload {
  url: string;
  mimeType: string;
  provider: VoiceProviderId;
  voiceName: string;
  text: string;
  model?: string;
}

interface TtsProviderCardProps {
  provider: VoiceProviderId;
  label: string;
  accent: string;
  description: string;
  builtInVoices: Voice[];
  voiceSample: RecordedSample | null;
  defaultText?: string;
  /** When this changes, the card's textarea is replaced with this text. */
  presetText?: string;
  presetVersion?: number;
  language?: string;
  /** Set to false when the provider does not support voice cloning. */
  cloneSupported?: boolean;
  cloneUnsupportedReason?: string;
  onClipGenerated?: (clip: GeneratedClipPayload) => void;
}

interface GenerationResult {
  audioUrl: string;
  mimeType: string;
  latencyMs: number;
  voiceId: string;
  voiceName: string;
  model?: string;
  text: string;
  timestamp: number;
}

interface ClonedVoice {
  voiceId: string;
  name: string;
  createdAt: string;
}

export function TtsProviderCard({
  provider,
  label,
  accent,
  description,
  builtInVoices,
  voiceSample,
  defaultText = "Bonjour, ceci est une démonstration du clonage de voix pour notre projet du hackathon Paris AI.",
  presetText,
  presetVersion,
  language,
  cloneSupported = true,
  cloneUnsupportedReason,
  onClipGenerated,
}: TtsProviderCardProps) {
  const [text, setText] = useState(presetText ?? defaultText);

  useEffect(() => {
    if (presetText !== undefined) {
      setText(presetText);
    }
    // Intentionally depend on the version so the same preset can be re-applied.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetVersion]);
  const [selectedVoice, setSelectedVoice] = useState<string>(
    builtInVoices[0]?.id ?? "",
  );
  const [generating, setGenerating] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [clonedVoice, setClonedVoice] = useState<ClonedVoice | null>(null);
  const [history, setHistory] = useState<GenerationResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const allVoices: Voice[] = clonedVoice
    ? [
        {
          id: clonedVoice.voiceId,
          name: `🎙 ${clonedVoice.name} (cloné)`,
          isCloned: true,
        },
        ...builtInVoices,
      ]
    : builtInVoices;

  const handleClone = async () => {
    if (!voiceSample) {
      toast.error("Enregistrez ou importez un échantillon audio d'abord");
      return;
    }
    setCloning(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("audio", voiceSample.blob, `sample.${getExt(voiceSample.mimeType)}`);
      form.append("name", `paris-hack-${Date.now()}`);

      const res = await fetch(`/api/voice/${provider}/clone`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Clone failed");

      const cloned: ClonedVoice = {
        voiceId: data.voiceId,
        name: data.name ?? "Ma voix",
        createdAt: data.createdAt ?? new Date().toISOString(),
      };
      setClonedVoice(cloned);
      setSelectedVoice(cloned.voiceId);
      toast.success(`Voix clonée sur ${label}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error(`Clone ${label} échoué`, { description: msg });
    } finally {
      setCloning(false);
    }
  };

  const handleGenerate = async () => {
    if (!text.trim()) {
      toast.error("Entrez du texte à générer");
      return;
    }
    if (!selectedVoice) {
      toast.error("Sélectionnez une voix");
      return;
    }
    setGenerating(true);
    setError(null);
    const startedAt = performance.now();
    try {
      const voice = allVoices.find((v) => v.id === selectedVoice);
      const res = await fetch(`/api/voice/${provider}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voiceId: selectedVoice,
          model: voice?.model,
          isCloned: voice?.isCloned ?? false,
          language: language ?? voice?.language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "TTS failed");

      const latencyMs = Math.round(performance.now() - startedAt);
      const result: GenerationResult = {
        audioUrl: data.audioUrl,
        mimeType: data.mimeType ?? "audio/mpeg",
        latencyMs,
        voiceId: selectedVoice,
        voiceName: voice?.name ?? selectedVoice,
        model: data.model,
        text,
        timestamp: Date.now(),
      };
      setHistory((h) => [result, ...h].slice(0, 5));
      toast.success(`${label} → audio prêt (${latencyMs}ms)`);
      onClipGenerated?.({
        url: result.audioUrl,
        mimeType: result.mimeType,
        provider,
        voiceName: result.voiceName,
        text: result.text,
        model: result.model,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error(`TTS ${label} échoué`, { description: msg });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Card className="relative overflow-hidden">
      <div
        className="absolute top-0 inset-x-0 h-1"
        style={{ background: accent }}
      />
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              {label}
              {clonedVoice && (
                <Badge variant="default" className="font-normal">
                  voix clonée prête
                </Badge>
              )}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {cloneSupported ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleClone}
            disabled={!voiceSample || cloning}
            className="self-start"
          >
            {cloning ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Wand2 className="size-4" />
            )}
            {clonedVoice ? "Re-cloner ma voix" : "Cloner ma voix"}
          </Button>
        ) : (
          <div className="rounded-md border border-dashed bg-muted/40 px-3 py-2 text-xs text-muted-foreground self-start">
            <span className="font-medium text-foreground">
              Pas de clonage natif —
            </span>{" "}
            {cloneUnsupportedReason ??
              "utilise les voix pré-entraînées ci-dessous."}
          </div>
        )}

        <Separator />

        <div className="grid gap-2">
          <Label htmlFor={`voice-${provider}`}>Voix</Label>
          {allVoices.length === 0 ? (
            <p className="text-xs text-muted-foreground rounded-md border border-dashed px-3 py-2 bg-muted/30">
              Pas de voix sélectionnable — clone ta voix d&apos;abord ↑
            </p>
          ) : (
            <Select
              value={selectedVoice}
              onValueChange={(v) => setSelectedVoice(v as string)}
            >
              <SelectTrigger id={`voice-${provider}`} className="w-full">
                <span
                  data-slot="select-value"
                  className="flex flex-1 text-left truncate"
                >
                  {allVoices.find((v) => v.id === selectedVoice)?.name ??
                    "Choisir une voix"}
                </span>
              </SelectTrigger>
              <SelectContent>
                {allVoices.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`text-${provider}`}>Texte à générer</Label>
          <Textarea
            id={`text-${provider}`}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Bonjour, ceci est un test..."
          />
        </div>

        <Button
          onClick={handleGenerate}
          disabled={generating || !text.trim() || !selectedVoice}
        >
          {generating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Play className="size-4" />
          )}
          Générer
        </Button>

        {error && (
          <p className="text-xs text-destructive break-words">{error}</p>
        )}

        {history.length > 0 && (
          <div className="flex flex-col gap-2">
            <Label className="text-xs text-muted-foreground">
              Résultats récents
            </Label>
            {history.map((r) => (
              <div
                key={r.timestamp}
                className="rounded-md border bg-muted/40 p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <Badge variant="outline" className="font-normal">
                    {r.voiceName}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {r.latencyMs}ms
                    {r.model && ` · ${r.model}`}
                  </span>
                </div>
                <audio src={r.audioUrl} controls className="w-full" />
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {r.text}
                </p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function getExt(mime: string): string {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("mp3") || mime.includes("mpeg")) return "mp3";
  if (mime.includes("wav")) return "wav";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("m4a") || mime.includes("mp4")) return "m4a";
  return "audio";
}
