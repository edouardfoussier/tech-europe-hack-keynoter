"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Mic, Save, Square, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface RecordedSample {
  blob: Blob;
  url: string;
  durationMs: number;
  mimeType: string;
  source: "record" | "upload" | "restored";
}

interface AudioRecorderProps {
  onSample: (sample: RecordedSample | null) => void;
  minDurationSec?: number;
  maxDurationSec?: number;
  /** localStorage key for auto-persistence. Pass undefined to disable. */
  storageKey?: string;
}

interface StoredSample {
  base64: string;
  mimeType: string;
  durationMs: number;
  savedAt: number;
}

function formatDuration(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("FileReader failed"));
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

function extFromMime(mimeType: string): string {
  if (mimeType.includes("webm")) return "webm";
  if (mimeType.includes("wav")) return "wav";
  if (mimeType.includes("mp3") || mimeType.includes("mpeg")) return "mp3";
  if (mimeType.includes("ogg") || mimeType.includes("opus")) return "ogg";
  if (mimeType.includes("m4a") || mimeType.includes("mp4")) return "m4a";
  if (mimeType.includes("aac")) return "aac";
  if (mimeType.includes("flac")) return "flac";
  return "audio";
}

const DEFAULT_STORAGE_KEY = "lab-voice-sample-v1";

export function AudioRecorder({
  onSample,
  minDurationSec = 10,
  maxDurationSec = 60,
  storageKey = DEFAULT_STORAGE_KEY,
}: AudioRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sample, setSample] = useState<RecordedSample | null>(null);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cleanupStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  // Persist a sample to localStorage and notify the parent.
  const commitSample = useCallback(
    async (next: RecordedSample) => {
      setSample(next);
      onSample(next);
      if (!storageKey) return;
      try {
        const base64 = await blobToBase64(next.blob);
        const stored: StoredSample = {
          base64,
          mimeType: next.mimeType,
          durationMs: next.durationMs,
          savedAt: Date.now(),
        };
        localStorage.setItem(storageKey, JSON.stringify(stored));
        setRestoredAt(stored.savedAt);
      } catch (err) {
        // QuotaExceeded most likely. Surface but don't block.
        console.warn("[audio-recorder] persist failed", err);
        toast.warning("Impossible de sauver en local (storage plein)", {
          description: err instanceof Error ? err.message : String(err),
        });
      }
    },
    [onSample, storageKey],
  );

  // On mount: try to restore from localStorage.
  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const stored = JSON.parse(raw) as StoredSample;
      const blob = base64ToBlob(stored.base64, stored.mimeType);
      const url = URL.createObjectURL(blob);
      const restored: RecordedSample = {
        blob,
        url,
        durationMs: stored.durationMs,
        mimeType: stored.mimeType,
        source: "restored",
      };
      setSample(restored);
      setRestoredAt(stored.savedAt);
      onSample(restored);
    } catch (err) {
      console.warn("[audio-recorder] restore failed", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      stopTimer();
      cleanupStream();
      if (sample?.url) URL.revokeObjectURL(sample.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = useCallback(async () => {
    try {
      if (sample?.url) URL.revokeObjectURL(sample.url);
      setSample(null);
      setRestoredAt(null);
      onSample(null);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const mr = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const durationMs = Date.now() - startedAtRef.current;
        const recorded: RecordedSample = {
          blob,
          url,
          durationMs,
          mimeType,
          source: "record",
        };
        cleanupStream();
        void commitSample(recorded);
      };

      startedAtRef.current = Date.now();
      mr.start();
      setRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => {
        const e = Date.now() - startedAtRef.current;
        setElapsed(e);
        if (e >= maxDurationSec * 1000) {
          stop();
        }
      }, 100);
    } catch (err) {
      console.error(err);
      toast.error("Impossible d'accéder au micro", {
        description: err instanceof Error ? err.message : String(err),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxDurationSec, onSample, sample, commitSample]);

  const stop = useCallback(() => {
    stopTimer();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  }, [stopTimer]);

  const reset = useCallback(() => {
    if (sample?.url) URL.revokeObjectURL(sample.url);
    setSample(null);
    setElapsed(0);
    setRestoredAt(null);
    onSample(null);
    if (storageKey) {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
    }
  }, [sample, onSample, storageKey]);

  const handleUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      // Be lenient: macOS exposes opus .webm as video/webm sometimes. Accept
      // anything that looks like audio OR video/webm OR has a known audio
      // extension.
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      const isAudioMime = file.type.startsWith("audio/");
      const isWebm = file.type === "video/webm" || ext === "webm";
      const isKnownAudioExt = [
        "wav",
        "mp3",
        "ogg",
        "opus",
        "m4a",
        "aac",
        "flac",
        "weba",
      ].includes(ext);

      if (!(isAudioMime || isWebm || isKnownAudioExt)) {
        toast.error("Format non reconnu", {
          description: `Reçu: ${file.type || "(no MIME)"} · ext: .${ext}`,
        });
        return;
      }

      if (sample?.url) URL.revokeObjectURL(sample.url);
      // Force a sensible audio MIME so the rest of the pipeline treats it
      // as audio even when the file picker reports video/webm.
      const effectiveMime = isWebm ? "audio/webm" : file.type || "audio/webm";
      const url = URL.createObjectURL(file);

      const audio = new Audio(url);
      const finalize = (durationMs: number) => {
        const uploaded: RecordedSample = {
          blob: file,
          url,
          durationMs,
          mimeType: effectiveMime,
          source: "upload",
        };
        void commitSample(uploaded);
      };
      let settled = false;
      audio.onloadedmetadata = () => {
        if (settled) return;
        settled = true;
        const dur = audio.duration;
        const ms = Number.isFinite(dur) && dur > 0 ? Math.round(dur * 1000) : 0;
        finalize(ms);
      };
      audio.onerror = () => {
        if (settled) return;
        settled = true;
        finalize(0);
      };
      // webm Opus often refuses to expose duration without playback. Fallback
      // after 1.5s.
      setTimeout(() => {
        if (settled) return;
        settled = true;
        finalize(0);
      }, 1500);
    },
    [sample, commitSample],
  );

  const handleDownload = useCallback(() => {
    if (!sample) return;
    const ext = extFromMime(sample.mimeType);
    const a = document.createElement("a");
    a.href = sample.url;
    a.download = `voice-sample-${new Date().toISOString().replace(/[:.]/g, "-")}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("Sample téléchargé");
  }, [sample]);

  const durationSec = sample ? sample.durationMs / 1000 : elapsed / 1000;
  const tooShort = sample && durationSec < minDurationSec;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        {!recording ? (
          <Button onClick={start} variant="default" size="sm">
            <Mic className="size-4" /> Enregistrer
          </Button>
        ) : (
          <Button onClick={stop} variant="destructive" size="sm">
            <Square className="size-4" /> Stop
          </Button>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,video/webm,.webm,.wav,.mp3,.ogg,.opus,.m4a,.aac,.flac,.weba"
          className="hidden"
          onChange={handleUpload}
        />
        <Button
          onClick={() => fileInputRef.current?.click()}
          variant="outline"
          size="sm"
        >
          <Upload className="size-4" /> Importer un fichier
        </Button>

        {sample && (
          <>
            <Button
              onClick={handleDownload}
              variant="outline"
              size="sm"
            >
              <Download className="size-4" /> Télécharger
            </Button>
            <Button onClick={reset} variant="ghost" size="sm">
              <Trash2 className="size-4" /> Effacer
            </Button>
          </>
        )}

        {(recording || sample) && (
          <Badge variant={recording ? "destructive" : "secondary"}>
            {recording ? "● REC " : "✓ "}
            {formatDuration(recording ? elapsed : sample!.durationMs)}
          </Badge>
        )}

        {restoredAt && sample?.source === "restored" && (
          <Badge variant="outline" className="font-mono text-[10px]">
            <Save className="size-3" /> restauré du dernier enregistrement
          </Badge>
        )}
      </div>

      {sample && (
        <div className="flex flex-col gap-2">
          <audio src={sample.url} controls className="w-full" />
          {tooShort && sample.durationMs > 0 && (
            <p className="text-xs text-amber-600">
              Échantillon court ({Math.round(durationSec)}s). Idéal : {minDurationSec}s+
              pour un bon clonage.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {(sample.blob.size / 1024).toFixed(1)} KB · {sample.mimeType} ·{" "}
            {sample.source === "record"
              ? "enregistré"
              : sample.source === "upload"
                ? "importé"
                : "restauré"}
            {storageKey && (
              <>
                {" · "}
                <span className="font-mono">auto-saved</span>
              </>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
