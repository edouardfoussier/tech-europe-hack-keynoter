"use client";

import { useRef } from "react";
import Image from "next/image";
import { CheckCircle2, ImagePlus, Sparkles, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { MemberCard } from "@/components/team/member-card";
import { PaperPanel, SectionHead } from "@/components/editorial/editorial";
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
      toast.error(`Maximum ${MAX_MEMBERS} members`);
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
    <div className="flex flex-col gap-10">
      <Alert className="bg-[color:var(--paper)] border-[color:var(--line)]">
        <Users className="size-4" />
        <AlertTitle className="font-display text-base">
          Team is optional (0–{MAX_MEMBERS})
        </AlertTitle>
        <AlertDescription>
          Skip this step and you get a clean voice-over. Add members and they
          each get a cloned voice + animated avatar on their lines.
        </AlertDescription>
      </Alert>

      {/* Members */}
      <section>
        <SectionHead
          eyebrow={
            <>
              <Users className="size-3" />
              Cast
            </>
          }
          title={<>Up to five people, each in their own scene.</>}
          blurb="Order = order of appearance in the intro and outro. Selfie + 30s of audio is all we need."
        />
        <div className="flex items-center justify-between gap-2 flex-wrap mb-5">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="font-mono font-normal">
              {members.length}/{MAX_MEMBERS} members
            </Badge>
            {clonedCount > 0 && (
              <Badge
                className="font-mono font-normal bg-[color:var(--brand)] text-white"
              >
                <CheckCircle2 className="size-3" /> {clonedCount} voice
                {clonedCount > 1 ? "s" : ""} cloned
              </Badge>
            )}
          </div>
          <Button
            onClick={handleAdd}
            disabled={members.length >= MAX_MEMBERS}
            size="sm"
            className="btn-pill bg-[color:var(--brand)] text-white hover:bg-[color:var(--brand-2)]"
          >
            <UserPlus className="size-4" /> Add member
          </Button>
        </div>

        {members.length === 0 ? (
          <PaperPanel className="items-center text-center py-12">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)] mb-2">
              empty cast
            </p>
            <p className="text-[color:var(--ink-2)] max-w-sm">
              No member added — hit{" "}
              <span className="font-medium">&laquo; Add member &raquo;</span> to
              start, or skip ahead to render with a generic voice-over.
            </p>
          </PaperPanel>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {members.map((member, idx) => (
              <MemberCard key={member.id} member={member} index={idx} />
            ))}
          </div>
        )}
      </section>

      {/* Group photo */}
      <section>
        <SectionHead
          eyebrow={
            <>
              <ImagePlus className="size-3" />
              Group bumper
            </>
          }
          title={<>Optional group photo for intro/outro.</>}
          blurb="A 2-3s establishing shot before close-ups. Skip if you don't have one."
        />
        <PaperPanel>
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
              className="btn-pill"
              onClick={() => groupPhotoRef.current?.click()}
            >
              <ImagePlus className="size-4" /> Upload group photo
            </Button>
            {groupPhotoUrl && (
              <>
                <div className="relative size-24 overflow-hidden rounded-[var(--radius)] border border-[color:var(--line)] bg-[color:var(--bg-elev)]">
                  <Image
                    src={groupPhotoUrl}
                    alt="group"
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="btn-pill"
                  onClick={() => setGroupPhoto(undefined, undefined)}
                >
                  <X className="size-3" /> Remove
                </Button>
              </>
            )}
          </div>
        </PaperPanel>
      </section>

      {/* PiP toggle */}
      <section>
        <SectionHead
          eyebrow={
            <>
              <Sparkles className="size-3" />
              Render options
            </>
          }
          title={<>Picture-in-picture avatar during screen segments.</>}
        />
        <PaperPanel>
          <div className="flex items-start gap-4">
            <Switch
              id="pip-toggle"
              checked={bubblePipEnabled}
              onCheckedChange={setBubblePipEnabled}
            />
            <div className="grid gap-1">
              <Label htmlFor="pip-toggle" className="cursor-pointer">
                Avatar bubble during screen recording
              </Label>
              <p className="text-sm text-[color:var(--ink-3)]">
                Shows a talking avatar in the bottom-right corner for ~7s at the
                start of each chapter. Turn off for pure voice-over.
              </p>
            </div>
          </div>
        </PaperPanel>
      </section>

      <WizardNav />
    </div>
  );
}
