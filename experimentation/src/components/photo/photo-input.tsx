"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Camera, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface PhotoItem {
  id: string;
  url: string;
  blob: Blob;
  width: number;
  height: number;
  source: "upload" | "camera";
}

interface PhotoInputProps {
  photos: PhotoItem[];
  onPhotosChange: (photos: PhotoItem[]) => void;
  maxPhotos?: number;
}

export function PhotoInput({
  photos,
  onPhotosChange,
  maxPhotos = 5,
}: PhotoInputProps) {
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
      photos.forEach((p) => URL.revokeObjectURL(p.url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      // Attach to video el once mounted
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 50);
    } catch (err) {
      console.error(err);
      toast.error("Impossible d'accéder à la caméra", {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  }, []);

  const capture = useCallback(async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) {
      toast.error("La caméra n'est pas encore prête");
      return;
    }

    if (!canvasRef.current) {
      canvasRef.current = document.createElement("canvas");
    }
    const canvas = canvasRef.current;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92),
    );
    if (!blob) {
      toast.error("Capture échouée");
      return;
    }

    const url = URL.createObjectURL(blob);
    const newPhoto: PhotoItem = {
      id: crypto.randomUUID(),
      url,
      blob,
      width: w,
      height: h,
      source: "camera",
    };

    if (photos.length + 1 >= maxPhotos) stopCamera();
    onPhotosChange([...photos, newPhoto]);
    toast.success("Photo capturée");
  }, [maxPhotos, onPhotosChange, photos, stopCamera]);

  const handleUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      if (!files.length) return;
      const remaining = maxPhotos - photos.length;
      const toAdd: PhotoItem[] = [];
      for (const file of files.slice(0, remaining)) {
        if (!file.type.startsWith("image/")) continue;
        const url = URL.createObjectURL(file);
        const dims = await getImageDimensions(url);
        toAdd.push({
          id: crypto.randomUUID(),
          url,
          blob: file,
          width: dims.width,
          height: dims.height,
          source: "upload",
        });
      }
      onPhotosChange([...photos, ...toAdd]);
      e.target.value = "";
    },
    [maxPhotos, onPhotosChange, photos],
  );

  const removePhoto = useCallback(
    (id: string) => {
      const target = photos.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      onPhotosChange(photos.filter((p) => p.id !== id));
    },
    [onPhotosChange, photos],
  );

  const clearAll = useCallback(() => {
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    onPhotosChange([]);
  }, [onPhotosChange, photos]);

  const reachedMax = photos.length >= maxPhotos;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {!cameraActive ? (
          <Button
            onClick={startCamera}
            size="sm"
            variant="default"
            disabled={reachedMax}
          >
            <Camera className="size-4" /> Caméra
          </Button>
        ) : (
          <>
            <Button onClick={capture} size="sm" variant="default">
              <Camera className="size-4" /> Capturer
            </Button>
            <Button onClick={stopCamera} size="sm" variant="ghost">
              <X className="size-4" /> Fermer
            </Button>
          </>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleUpload}
        />
        <Button
          onClick={() => fileInputRef.current?.click()}
          variant="outline"
          size="sm"
          disabled={reachedMax}
        >
          <Upload className="size-4" /> Importer
        </Button>

        {photos.length > 0 && (
          <Button onClick={clearAll} size="sm" variant="ghost">
            <Trash2 className="size-4" /> Tout effacer
          </Button>
        )}

        <Badge variant="secondary">
          {photos.length}/{maxPhotos}
        </Badge>
      </div>

      {cameraActive && (
        <div className="relative w-full max-w-md overflow-hidden rounded-lg border bg-black">
          <video
            ref={videoRef}
            className="w-full h-auto"
            playsInline
            muted
          />
          <Badge className="absolute top-2 left-2" variant="destructive">
            <RefreshCw className="size-3 animate-spin" /> Live
          </Badge>
        </div>
      )}

      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
          {photos.map((p) => (
            <div
              key={p.id}
              className="relative aspect-[3/4] overflow-hidden rounded-md border bg-muted group"
            >
              <Image
                src={p.url}
                alt="capture"
                fill
                className="object-cover"
                unoptimized
              />
              <button
                onClick={() => removePhoto(p.id)}
                className="absolute top-1 right-1 rounded-full bg-black/70 text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                type="button"
                aria-label="Supprimer"
              >
                <X className="size-3" />
              </button>
              <Badge
                variant="secondary"
                className="absolute bottom-1 left-1 text-[10px] py-0"
              >
                {p.source === "camera" ? "📷" : "↑"} {p.width}×{p.height}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function getImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = reject;
    img.src = url;
  });
}
