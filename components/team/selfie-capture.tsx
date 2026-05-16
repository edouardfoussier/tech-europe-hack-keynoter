"use client";

import { Camera, RefreshCw, Upload, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface SelfieCaptureProps {
  url?: string;
  onChange: (blob: Blob | null, url: string | null) => void;
}

/**
 * Single-photo capture for a team member's selfie.
 * Webcam capture or upload, with preview + clear.
 */
export function SelfieCapture({ url, onChange }: SelfieCaptureProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 720 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 50);
    } catch (err) {
      toast.error("Impossible d'accéder à la caméra", {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  }, []);

  const capture = useCallback(async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const size = Math.min(video.videoWidth, video.videoHeight);
    if (!size) {
      toast.error("Caméra pas prête");
      return;
    }
    if (!canvasRef.current) {
      canvasRef.current = document.createElement("canvas");
    }
    const canvas = canvasRef.current;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const offsetX = (video.videoWidth - size) / 2;
    const offsetY = (video.videoHeight - size) / 2;
    ctx.drawImage(video, offsetX, offsetY, size, size, 0, 0, size, size);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92),
    );
    if (!blob) {
      toast.error("Capture échouée");
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    onChange(blob, objectUrl);
    stopCamera();
  }, [onChange, stopCamera]);

  const handleUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        toast.error("Image requise");
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      onChange(file, objectUrl);
    },
    [onChange],
  );

  const clear = useCallback(() => {
    onChange(null, null);
  }, [onChange]);

  if (url) {
    return (
      <div className="flex items-center gap-3">
        <div className="relative size-24 overflow-hidden rounded-lg border bg-muted">
          <Image
            src={url}
            alt="selfie"
            fill
            className="object-cover"
            unoptimized
          />
        </div>
        <div className="flex flex-col gap-1">
          <Badge variant="secondary" className="font-normal w-fit">
            <Camera className="size-3" /> selfie
          </Badge>
          <Button size="xs" variant="ghost" onClick={clear}>
            <X className="size-3" /> Retirer
          </Button>
        </div>
      </div>
    );
  }

  if (cameraActive) {
    return (
      <div className="flex flex-col gap-2">
        <div className="relative w-full max-w-[240px] aspect-square overflow-hidden rounded-lg border bg-black">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            muted
          />
          <Badge className="absolute top-2 left-2" variant="destructive">
            <RefreshCw className="size-3 animate-spin" /> Live
          </Badge>
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={capture}>
            <Camera className="size-4" /> Capturer
          </Button>
          <Button size="sm" variant="ghost" onClick={stopCamera}>
            <X className="size-4" /> Fermer
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2 flex-wrap">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUpload}
      />
      <Button size="sm" variant="default" onClick={startCamera}>
        <Camera className="size-4" /> Caméra
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload className="size-4" /> Importer
      </Button>
    </div>
  );
}
