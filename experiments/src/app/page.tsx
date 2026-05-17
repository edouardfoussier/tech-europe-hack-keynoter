"use client";

import { useCallback, useState } from "react";
import { Film, Image as ImageIcon, Mic2, Sparkles } from "lucide-react";
import {
  AudioRecorder,
  type RecordedSample,
} from "@/components/voice/audio-recorder";
import {
  RecordingScript,
  type ScriptLang,
} from "@/components/voice/recording-script";
import {
  KeynoterPitch,
  type PitchLang,
} from "@/components/voice/keynoter-pitch";
import {
  PhotoInput,
  type PhotoItem,
} from "@/components/photo/photo-input";
import {
  TtsProviderCard,
  type GeneratedClipPayload,
} from "@/components/voice/tts-provider-card";
import {
  LipsyncSection,
  type AudioClip,
} from "@/components/lipsync/lipsync-section";
import { AnimationSection } from "@/components/animation/animation-section";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { GRADIUM_VOICES } from "@/lib/providers/gradium-voices";
import { SLNG_VOICES } from "@/lib/providers/slng-voices";
import { FAL_VOICES } from "@/lib/providers/fal-voices";

const PITCH_LANG_TO_BCP47: Record<PitchLang, string> = {
  fr: "fr-FR",
  en: "en-US",
  es: "es-ES",
  it: "it-IT",
  zh: "zh-CN",
};

export default function LabPage() {
  const [voiceSample, setVoiceSample] = useState<RecordedSample | null>(null);
  const [scriptLang, setScriptLang] = useState<ScriptLang>("fr");
  const [pitchLang, setPitchLang] = useState<PitchLang>("fr");
  const [presetText, setPresetText] = useState<string | undefined>(undefined);
  const [presetVersion, setPresetVersion] = useState(0);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [audioClips, setAudioClips] = useState<AudioClip[]>([]);

  const handleLoadPitch = useCallback((text: string) => {
    setPresetText(text);
    setPresetVersion((v) => v + 1);
  }, []);

  const handleClipGenerated = useCallback((clip: GeneratedClipPayload) => {
    const id = crypto.randomUUID();
    const approxDurationSec = Math.max(3, Math.round(clip.text.length / 14));
    const newClip: AudioClip = {
      id,
      url: clip.url,
      label: `${clip.provider.toUpperCase()} · ${clip.voiceName} — "${clip.text.slice(0, 40)}${clip.text.length > 40 ? "…" : ""}"`,
      provider: clip.provider,
      voiceName: clip.voiceName,
      mimeType: clip.mimeType,
      text: clip.text,
      createdAt: Date.now(),
      approxDurationSec,
    };
    setAudioClips((prev) => [newClip, ...prev].slice(0, 20));
  }, []);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-10">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-mono text-[10px]">
            paris-ai-hack · lab
          </Badge>
          <Badge variant="outline" className="font-mono text-[10px]">
            voice + avatar de-risking
          </Badge>
        </div>
        <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3">
          <Sparkles className="size-7 text-amber-500" />
          Voice & Avatar Lab
        </h1>
        <p className="text-muted-foreground max-w-2xl">
          One-pager d'expérimentation pour tester voix clonées et entrées photo
          en parallèle sur SLNG, Gradium et fal — avant d'intégrer le meilleur
          dans l'app finale.
        </p>
      </header>

      <Alert>
        <Mic2 className="size-4" />
        <AlertTitle>Workflow</AlertTitle>
        <AlertDescription>
          1) Enregistre 15–30s d'audio propre · 2) Clone ta voix sur Gradium / fal
          (SLNG = voix pré-entraînées seulement) · 3) Génère le même texte
          partout · 4) Compare le rendu et choisis · 5) Combine la meilleure voix
          + une photo pour le lipsync.
        </AlertDescription>
      </Alert>

      <section className="flex flex-col gap-4">
        <SectionHeader
          step="1"
          icon={<Mic2 className="size-5" />}
          title="Échantillon de voix"
          subtitle="Lis le script à voix haute pour maximiser la couverture phonémique."
        />
        <Card>
          <CardContent className="pt-6 flex flex-col gap-5">
            <RecordingScript
              lang={scriptLang}
              onLangChange={setScriptLang}
            />
            <Separator />
            <AudioRecorder
              onSample={setVoiceSample}
              minDurationSec={20}
              maxDurationSec={120}
            />
          </CardContent>
        </Card>
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeader
          step="2"
          icon={<Sparkles className="size-5" />}
          title="TTS & Voice Cloning Playground"
          subtitle="Clone la voix sur chaque provider (quand supporté), génère le même texte, compare."
        />
        {!voiceSample && (
          <p className="text-xs text-muted-foreground">
            ↑ Enregistre un échantillon pour activer le clonage.
          </p>
        )}
        <KeynoterPitch
          lang={pitchLang}
          onLangChange={setPitchLang}
          onLoadIntoCards={handleLoadPitch}
        />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <TtsProviderCard
            provider="slng"
            label="SLNG"
            accent="linear-gradient(90deg,#6366f1,#a855f7)"
            description="Voice AI infra (Aura, Rime, ElevenLabs). Voix pré-entraînées seulement."
            builtInVoices={SLNG_VOICES}
            voiceSample={voiceSample}
            presetText={presetText}
            presetVersion={presetVersion}
            language={PITCH_LANG_TO_BCP47[pitchLang]}
            cloneSupported={false}
            cloneUnsupportedReason="SLNG agrège des providers tiers — pas d'API de clonage natif. Cloner via Gradium ou fal."
            onClipGenerated={handleClipGenerated}
          />
          <TtsProviderCard
            provider="gradium"
            label="Gradium"
            accent="linear-gradient(90deg,#06b6d4,#0ea5e9)"
            description="237 voix FR/EN/DE/ES/PT · clonage instantané (~10s d'audio suffisent)"
            builtInVoices={GRADIUM_VOICES}
            voiceSample={voiceSample}
            presetText={presetText}
            presetVersion={presetVersion}
            language={PITCH_LANG_TO_BCP47[pitchLang]}
            onClipGenerated={handleClipGenerated}
          />
          <TtsProviderCard
            provider="fal"
            label="fal · Lux TTS"
            accent="linear-gradient(90deg,#f43f5e,#f59e0b)"
            description="Zero-shot cloning : utilise ton sample comme référence. Pas de voix par défaut — clone d'abord."
            builtInVoices={FAL_VOICES}
            voiceSample={voiceSample}
            presetText={presetText}
            presetVersion={presetVersion}
            language={PITCH_LANG_TO_BCP47[pitchLang]}
            onClipGenerated={handleClipGenerated}
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeader
          step="3"
          icon={<ImageIcon className="size-5" />}
          title="Photos pour l'avatar"
          subtitle="Capture ou importe quelques photos (visage neutre, bien éclairé, fond simple)."
        />
        <Card>
          <CardContent className="pt-6">
            <PhotoInput photos={photos} onPhotosChange={setPhotos} maxPhotos={6} />
          </CardContent>
        </Card>
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeader
          step="4"
          icon={<Film className="size-5" />}
          title="Avatar lipsync"
          subtitle="Photo + clip audio → vidéo parlante. Compare 3 modèles fal (OmniHuman, Aurora, Fabric)."
        />
        <LipsyncSection photos={photos} audioClips={audioClips} />
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeader
          step="5"
          icon={<Film className="size-5" />}
          title="Photo animation"
          subtitle="Anime une photo statique (groupe / hero) en vidéo cinématique. Idéal pour l'intro Keynoter."
        />
        <AnimationSection photos={photos} />
      </section>

      <footer className="text-xs text-muted-foreground text-center pt-6 pb-2">
        Lab interne — non destiné à la prod. Soumission @ 19:00.
      </footer>
    </div>
  );
}

function SectionHeader({
  step,
  icon,
  title,
  subtitle,
}: {
  step: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="size-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-mono text-sm shrink-0">
        {step}
      </div>
      <div className="flex flex-col gap-0.5">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          {icon}
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}
