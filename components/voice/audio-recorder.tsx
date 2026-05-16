"use client";

import { Mic, Square, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface RecordedSample {
  blob: Blob;
  url: string;
  durationMs: number;
  mimeType: string;
  source: "record" | "upload";
}

interface AudioRecorderProps {
  onSample: (sample: RecordedSample | null) => void;
  minDurationSec?: number;
  maxDurationSec?: number;
}

function formatDuration(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function AudioRecorder({
  onSample,
  minDurationSec = 10,
  maxDurationSec = 60,
}: AudioRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sample, setSample] = useState<RecordedSample | null>(null);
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
        setSample(recorded);
        onSample(recorded);
        cleanupStream();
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
  }, [maxDurationSec, onSample, sample]);

  const stop = useCallback(() => {
    stopTimer();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  }, [stopTimer]);

  const reset = useCallback(() => {
    if (sample?.url) URL.revokeObjectURL(sample.url);
    setSample(null);
    setElapsed(0);
    onSample(null);
  }, [sample, onSample]);

  const handleUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith("audio/")) {
        toast.error("Veuillez sélectionner un fichier audio");
        return;
      }
      if (sample?.url) URL.revokeObjectURL(sample.url);
      const url = URL.createObjectURL(file);
      // Probe duration
      const audio = new Audio(url);
      audio.onloadedmetadata = () => {
        const durationMs = Math.round(audio.duration * 1000);
        const uploaded: RecordedSample = {
          blob: file,
          url,
          durationMs,
          mimeType: file.type,
          source: "upload",
        };
        setSample(uploaded);
        onSample(uploaded);
      };
      e.target.value = "";
    },
    [onSample, sample],
  );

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
          accept="audio/*"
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
          <Button onClick={reset} variant="ghost" size="sm">
            <Trash2 className="size-4" /> Effacer
          </Button>
        )}

        {(recording || sample) && (
          <Badge variant={recording ? "destructive" : "secondary"}>
            {recording ? "● REC " : "✓ "}
            {formatDuration(recording ? elapsed : sample!.durationMs)}
          </Badge>
        )}
      </div>

      {sample && (
        <div className="flex flex-col gap-2">
          <audio src={sample.url} controls className="w-full" />
          {tooShort && (
            <p className="text-xs text-amber-600">
              Échantillon court ({Math.round(durationSec)}s). Idéal :{" "}
              {minDurationSec}s+ pour un bon clonage.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {(sample.blob.size / 1024).toFixed(1)} KB · {sample.mimeType} ·{" "}
            {sample.source === "record" ? "enregistré" : "importé"}
          </p>
        </div>
      )}
    </div>
  );
}
