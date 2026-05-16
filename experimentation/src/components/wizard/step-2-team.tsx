"use client";

import { useRef } from "react";
import Image from "next/image";
import { CheckCircle2, ImagePlus, Sparkles, UserPlus, Users, X } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { MemberCard } from "@/components/team/member-card";
import { useProjectStore } from "@/lib/store/project-store";
import { WizardNav } from "./wizard-nav";

const MAX_MEMBERS = 5;

export function Step2Team() {
  const {
    members,
    addMember,
    groupPhotoUrl,
    setGroupPhoto,
    bubblePipEnabled,
    setBubblePipEnabled,
  } = useProjectStore();

  const groupPhotoRef = useRef<HTMLInputElement | null>(null);

  const handleAdd = () => {
    if (members.length >= MAX_MEMBERS) {
      toast.error(`Maximum ${MAX_MEMBERS} membres`);
      return;
    }
    addMember({
      id: crypto.randomUUID(),
      name: "",
    });
  };

  const handleGroupPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Image requise");
      return;
    }
    const url = URL.createObjectURL(file);
    setGroupPhoto(file, url);
    e.target.value = "";
  };

  const clonedCount = members.filter((m) => m.gradiumVoiceId).length;

  return (
    <div className="flex flex-col gap-6">
      <Alert>
        <Users className="size-4" />
        <AlertTitle>Équipe (optionnelle, 0–{MAX_MEMBERS} membres)</AlertTitle>
        <AlertDescription>
          Si tu skip cette étape, la vidéo finale aura juste une voix off
          générique. Chaque membre = selfie + ~30s d&apos;audio à cloner sur
          Gradium.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <Users className="size-5" />
              Membres
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="font-normal">
                {members.length}/{MAX_MEMBERS} ajoutés
              </Badge>
              {clonedCount > 0 && (
                <Badge variant="default" className="font-normal">
                  <CheckCircle2 className="size-3" /> {clonedCount} voix
                  clonée{clonedCount > 1 ? "s" : ""}
                </Badge>
              )}
              <Button
                onClick={handleAdd}
                disabled={members.length >= MAX_MEMBERS}
                size="sm"
              >
                <UserPlus className="size-4" /> Ajouter un membre
              </Button>
            </div>
          </div>
          <CardDescription>
            Ordre = ordre d&apos;apparition dans l&apos;intro et l&apos;outro.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {members.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Aucun membre — clique &laquo; Ajouter un membre &raquo; pour
              commencer, ou passe directement à l&apos;étape suivante pour une
              vidéo en voix off.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {members.map((member, idx) => (
                <MemberCard key={member.id} member={member} index={idx} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImagePlus className="size-5" />
            Photo de groupe (optionnelle)
          </CardTitle>
          <CardDescription>
            Affichée en bumper d&apos;intro et/ou en transition. Pas obligatoire
            — on peut juste enchaîner les close-ups individuels.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <input
            ref={groupPhotoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleGroupPhoto}
          />
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => groupPhotoRef.current?.click()}
            >
              <ImagePlus className="size-4" /> Importer
            </Button>
            {groupPhotoUrl && (
              <>
                <div className="relative size-20 overflow-hidden rounded border bg-muted">
                  <Image
                    src={groupPhotoUrl}
                    alt="groupe"
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setGroupPhoto(undefined, undefined)}
                >
                  <X className="size-3" /> retirer
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="size-5" />
            Options de rendu
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-start gap-4">
          <Switch
            id="pip-toggle"
            checked={bubblePipEnabled}
            onCheckedChange={setBubblePipEnabled}
          />
          <div className="grid gap-0.5">
            <Label htmlFor="pip-toggle" className="cursor-pointer">
              Bubble PiP pendant le screen recording
            </Label>
            <p className="text-xs text-muted-foreground">
              Affiche un avatar parlant en bas-droite au début de chaque
              segment vidéo (5-8s). Désactiver = voix-off uniquement.
            </p>
          </div>
        </CardContent>
      </Card>

      <WizardNav />
    </div>
  );
}
