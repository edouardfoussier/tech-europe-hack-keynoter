"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  AudioRecorder,
  type RecordedSample,
} from "@/components/voice/audio-recorder";
import { SelfieCapture } from "@/components/team/selfie-capture";
import {
  useProjectStore,
  type TeamMember,
  type Language,
} from "@/lib/store/project-store";

interface MemberCardProps {
  member: TeamMember;
  index: number;
}

const LANG_TO_GRADIUM: Record<Language, string> = {
  fr: "fr",
  en: "en",
  es: "es",
  it: "en", // fallback - Gradium n'a pas l'italien
  zh: "en", // fallback
};

export function MemberCard({ member, index }: MemberCardProps) {
  const { updateMember, removeMember, language } = useProjectStore();
  const [sample, setSample] = useState<RecordedSample | null>(null);
  const [cloning, setCloning] = useState(false);

  const handleClone = async () => {
    if (!sample) {
      toast.error("Enregistre d'abord 30s+ d'audio");
      return;
    }
    setCloning(true);
    try {
      const form = new FormData();
      const ext = sample.mimeType.includes("webm")
        ? "webm"
        : sample.mimeType.includes("wav")
          ? "wav"
          : "audio";
      form.append("audio", sample.blob, `${member.name || "member"}-sample.${ext}`);
      form.append("name", `keynoter-${member.id}`);
      form.append("language", LANG_TO_GRADIUM[language]);

      const res = await fetch("/api/voice/clone", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Clone failed");

      updateMember(member.id, {
        gradiumVoiceId: data.voiceId,
        voiceSampleUrl: sample.url,
      });
      toast.success(`Voix de ${member.name || `membre ${index + 1}`} clonée`);
    } catch (err) {
      toast.error("Clonage échoué", {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setCloning(false);
    }
  };

  return (
    <Card className="relative bg-[color:var(--paper)] border-[color:var(--line)]">
      <CardHeader>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="flex items-center gap-3 text-base">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              cast · {String(index + 1).padStart(2, "0")}
            </span>
            {member.gradiumVoiceId && (
              <Badge className="font-mono font-normal text-[10px] bg-[color:var(--brand)] text-white">
                <CheckCircle2 className="size-3" /> cloned
              </Badge>
            )}
          </CardTitle>
          <Button
            size="xs"
            variant="ghost"
            className="btn-pill"
            onClick={() => removeMember(member.id)}
          >
            <Trash2 className="size-3" /> Remove
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor={`name-${member.id}`}>Name</Label>
            <Input
              id={`name-${member.id}`}
              value={member.name}
              onChange={(e) => updateMember(member.id, { name: e.target.value })}
              placeholder="Édouard"
              className="bg-background"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`role-${member.id}`}>Role (optional)</Label>
            <Input
              id={`role-${member.id}`}
              value={member.role ?? ""}
              onChange={(e) => updateMember(member.id, { role: e.target.value })}
              placeholder="ex: CTO, Founder, Designer…"
              className="bg-background"
            />
          </div>
        </div>

        <div className="grid gap-2">
          <Label>Selfie</Label>
          <SelfieCapture
            url={member.selfieUrl}
            onChange={(blob, url) =>
              updateMember(member.id, {
                selfieBlob: blob ?? undefined,
                selfieUrl: url ?? undefined,
              })
            }
          />
        </div>

        <Separator />

        <div className="grid gap-2">
          <Label>Voice sample (30-60s)</Label>
          <AudioRecorder
            onSample={setSample}
            minDurationSec={20}
            maxDurationSec={90}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleClone}
            disabled={!sample || cloning}
            className="btn-pill self-start"
          >
            {cloning ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Wand2 className="size-4" />
            )}
            {member.gradiumVoiceId ? "Re-clone voice" : "Clone voice"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
