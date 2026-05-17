"use client";

import { useState } from "react";
import { Check, Copy, Info, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export type ScriptLang = "fr" | "en";

interface ScriptDef {
  text: string;
  durationSec: number;
  source: string;
  sourceUrl: string;
}

const SCRIPTS: Record<ScriptLang, ScriptDef> = {
  fr: {
    text: "Bonjour ! Voici une phrase test pour cloner ma voix : huit zigzags, deux quilts, un sphinx. Les enfants jouent dans le parc, et nous cherchons une jupe violette et une éponge neuve. Maître Renard gagne — mais maître Corbeau rit aussi : au zoo, chez Yves, tout sonne juste.\n\nEst-ce que tu m'entends clairement ? J'aime quand la voix porte bien — chaque syllabe nette, sans précipitation, sans monotonie. Parle-moi du temps qu'il fait, de ce que tu prévois pour aujourd'hui. Voilà : c'est exactement le rythme qu'il nous faut. Doucement, naturellement, avec confiance.",
    durationSec: 50,
    source:
      "Composite phonémique FR (nasales, /ʁ/, sibilantes, palatales) + variété prosodique (questions, emphase) — inspiré La Fontaine + Fharvard",
    sourceUrl:
      "https://www.sciencedirect.com/science/article/abs/pii/S0167639320302454",
  },
  en: {
    text: "Hello! Here's a phonetic test to clone my voice. The birch canoe slid on the smooth planks. Glue the sheet to the dark blue background. It's easy to tell the depth of a well. These days a chicken leg is a rare dish. Rice is often served in round bowls. The juice of lemons makes fine punch.\n\nCan you hear me clearly? I like a voice that carries well — every syllable crisp, never rushed, never flat. Tell me about your day, the weather, the plans you have. There — that's exactly the pace we need. Calmly, naturally, with confidence.",
    durationSec: 48,
    source:
      "Harvard sentences (IEEE 1969) + variété prosodique (questions, emphase)",
    sourceUrl: "https://en.wikipedia.org/wiki/Harvard_sentences",
  },
};

const CHECKLIST = [
  {
    label: "Pièce calme",
    detail: "Fenêtres/portes fermées, notifications coupées, tissus = moins de réverb",
  },
  {
    label: "Micro ~20 cm",
    detail: "Légèrement décalé, pare-pop ou main devant le micro pour les [p]/[b]",
  },
  {
    label: "Niveau correct",
    detail: "Pics ~ −3 dB, RMS −23 à −18 dB (ElevenLabs IVC docs)",
  },
  {
    label: "Énergie constante",
    detail: "Pas d'émotions extrêmes — la prosodie est dans le texte, pas dans le jeu d'acteur",
  },
  {
    label: "~45s en continu",
    detail: "Sweet spot multi-provider. 60-90s recommandé si tu cibles ElevenLabs.",
  },
];

interface RecordingScriptProps {
  lang: ScriptLang;
  onLangChange: (lang: ScriptLang) => void;
}

export function RecordingScript({ lang, onLangChange }: RecordingScriptProps) {
  const [copied, setCopied] = useState(false);
  const script = SCRIPTS[lang];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script.text);
      setCopied(true);
      toast.success("Script copié");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copie impossible");
    }
  };

  return (
    <div className="rounded-lg border border-amber-200/60 dark:border-amber-900/40 bg-gradient-to-br from-amber-50/80 via-orange-50/40 to-transparent dark:from-amber-950/20 dark:via-orange-950/10 p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-amber-600 dark:text-amber-400" />
          Script optimisé · lire à voix haute
        </div>
        <div className="inline-flex rounded-md border bg-background p-0.5 gap-0.5">
          {(["fr", "en"] as const).map((l) => (
            <Button
              key={l}
              size="xs"
              variant={lang === l ? "default" : "ghost"}
              onClick={() => onLangChange(l)}
              className="uppercase"
            >
              {l}
            </Button>
          ))}
        </div>
      </div>

      <blockquote
        lang={lang}
        className="rounded-md border border-amber-200/40 dark:border-amber-900/30 bg-background/70 p-4 text-base sm:text-lg leading-relaxed font-medium text-foreground/90 italic whitespace-pre-line"
      >
        « {script.text} »
      </blockquote>

      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Badge variant="secondary" className="font-normal">
            ~{script.durationSec}s · cible 45s
          </Badge>
          <a
            href={script.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-foreground hover:underline hidden sm:inline"
          >
            {script.source}
          </a>
        </div>
        <Button size="xs" variant="ghost" onClick={handleCopy}>
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          {copied ? "Copié" : "Copier"}
        </Button>
      </div>

      <details className="group text-xs text-muted-foreground">
        <summary className="cursor-pointer select-none flex items-center gap-1.5 hover:text-foreground transition-colors">
          <Info className="size-3" />
          Checklist avant d'enregistrer (5 points)
        </summary>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2 pl-1">
          {CHECKLIST.map((item, i) => (
            <li key={item.label} className="flex gap-2">
              <span className="text-amber-600 dark:text-amber-400 font-mono shrink-0">
                {i + 1}.
              </span>
              <span>
                <span className="font-medium text-foreground">{item.label}</span>
                {" — "}
                <span>{item.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
