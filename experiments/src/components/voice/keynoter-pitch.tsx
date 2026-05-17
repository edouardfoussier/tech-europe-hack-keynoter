"use client";

import { useState } from "react";
import { Check, Copy, Megaphone, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export type PitchLang = "fr" | "en" | "es" | "it" | "zh";

const PITCH_LABELS: Record<PitchLang, string> = {
  fr: "Français",
  en: "English",
  es: "Español",
  it: "Italiano",
  zh: "中文",
};

const PITCHES: Record<PitchLang, { text: string; approxSec: number }> = {
  fr: {
    text: `Bonjour, je m'appelle Édouard, et voici Keynoter — le studio IA qui transforme vos releases produit en vidéos de démo cinématiques.

Vous shippez une nouvelle feature ? Une mise à jour ? Un changelog que personne ne lit ? Avec Keynoter, vous collez l'URL de votre produit, ou vous décrivez votre feature en une phrase, et en moins de cinq minutes vous obtenez une vidéo de démo prête à publier.

Keynoter écrit le script, clone votre voix à partir d'un simple échantillon de quinze secondes, anime votre avatar avec un lipsync ultra-réaliste, et compose le tout dans une vidéo verticale pour LinkedIn ou horizontale pour YouTube.

Plus besoin de réserver un studio, de réécrire vingt fois votre pitch, ou de payer un acteur. Vous êtes la star de votre propre démo — sans bouger de votre chaise.

Keynoter : la vidéo produit, sans le tournage.`,
    approxSec: 65,
  },
  en: {
    text: `Hi, I'm Édouard, and this is Keynoter — the AI studio that turns your product releases into cinematic demo videos.

Shipping a new feature? Pushing an update? Writing a changelog nobody reads? With Keynoter, you paste your product URL, or describe your feature in one sentence, and in under five minutes you get a publish-ready demo video.

Keynoter writes the script, clones your voice from a fifteen-second sample, animates your avatar with hyper-realistic lipsync, and composes the whole thing as a vertical video for LinkedIn, or horizontal for YouTube.

No more booking studios, no more rewriting your pitch twenty times, no more hiring actors. You're the star of your own demo — without leaving your chair.

Keynoter: product video, without the shoot.`,
    approxSec: 60,
  },
  es: {
    text: `Hola, soy Édouard, y esto es Keynoter — el estudio de IA que convierte tus lanzamientos de producto en vídeos demo cinematográficos.

¿Lanzas una nueva feature? ¿Una actualización? ¿Un changelog que nadie lee? Con Keynoter, pegas la URL de tu producto, o describes tu feature en una frase, y en menos de cinco minutos obtienes un vídeo demo listo para publicar.

Keynoter escribe el guion, clona tu voz a partir de una muestra de quince segundos, anima tu avatar con un lipsync ultra-realista, y compone todo en un vídeo vertical para LinkedIn, u horizontal para YouTube.

Ya no necesitas reservar un estudio, reescribir veinte veces tu pitch, ni contratar un actor. Eres la estrella de tu propia demo — sin moverte de tu silla.

Keynoter: el vídeo de producto, sin el rodaje.`,
    approxSec: 65,
  },
  it: {
    text: `Ciao, sono Édouard, e questo è Keynoter — lo studio AI che trasforma le tue release di prodotto in video demo cinematografici.

Stai lanciando una nuova feature? Un aggiornamento? Un changelog che nessuno legge? Con Keynoter, incolli l'URL del tuo prodotto, o descrivi la tua feature in una frase, e in meno di cinque minuti ottieni un video demo pronto da pubblicare.

Keynoter scrive lo script, clona la tua voce da un campione di quindici secondi, anima il tuo avatar con un lipsync iper-realistico, e compone il tutto in un video verticale per LinkedIn, o orizzontale per YouTube.

Niente più studi da prenotare, niente più riscritture infinite del pitch, niente più attori da assumere. Sei tu la star della tua demo — senza muoverti dalla sedia.

Keynoter: il video di prodotto, senza le riprese.`,
    approxSec: 65,
  },
  zh: {
    text: `你好，我是 Édouard，这是 Keynoter — 一个用 AI 把你的产品发布变成电影级演示视频的工作室。

你在上线一个新功能吗？发布一次更新？写了一份没人看的更新日志？用 Keynoter，你只需粘贴产品链接，或一句话描述你的功能，五分钟内就能得到一段可以直接发布的演示视频。

Keynoter 会撰写脚本，从一段十五秒的语音样本克隆你的声音，用超真实的对口型技术驱动你的虚拟形象，并把整个内容剪辑成 LinkedIn 竖版或 YouTube 横版视频。

不用再预约录音棚，不用再反复改 pitch，也不用再雇演员。你就是自己演示视频的主角——一动不动就能完成。

Keynoter：产品视频，无需拍摄。`,
    approxSec: 55,
  },
};

interface KeynoterPitchProps {
  lang: PitchLang;
  onLangChange: (lang: PitchLang) => void;
  onLoadIntoCards: (text: string) => void;
}

export function KeynoterPitch({
  lang,
  onLangChange,
  onLoadIntoCards,
}: KeynoterPitchProps) {
  const [copied, setCopied] = useState(false);
  const pitch = PITCHES[lang];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pitch.text);
      setCopied(true);
      toast.success("Pitch copié");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copie impossible");
    }
  };

  const handleLoad = () => {
    onLoadIntoCards(pitch.text);
    toast.success("Pitch chargé dans toutes les cartes TTS");
  };

  return (
    <div className="rounded-lg border border-indigo-200/60 dark:border-indigo-900/40 bg-gradient-to-br from-indigo-50/80 via-purple-50/40 to-transparent dark:from-indigo-950/20 dark:via-purple-950/10 p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Megaphone className="size-4 text-indigo-600 dark:text-indigo-400" />
          Pitch Keynoter · prêt à générer
        </div>
        <div className="inline-flex rounded-md border bg-background p-0.5 gap-0.5 flex-wrap">
          {(Object.keys(PITCH_LABELS) as PitchLang[]).map((l) => (
            <Button
              key={l}
              size="xs"
              variant={lang === l ? "default" : "ghost"}
              onClick={() => onLangChange(l)}
            >
              {PITCH_LABELS[l]}
            </Button>
          ))}
        </div>
      </div>

      <blockquote
        lang={lang}
        className="rounded-md border border-indigo-200/40 dark:border-indigo-900/30 bg-background/70 p-4 text-sm leading-relaxed text-foreground/90 whitespace-pre-line max-h-64 overflow-y-auto"
      >
        {pitch.text}
      </blockquote>

      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
        <Badge variant="secondary" className="font-normal">
          ~{pitch.approxSec}s · {pitch.text.length} caractères
        </Badge>
        <div className="flex items-center gap-1">
          <Button size="xs" variant="ghost" onClick={handleCopy}>
            {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
            {copied ? "Copié" : "Copier"}
          </Button>
          <Button size="xs" variant="default" onClick={handleLoad}>
            <Send className="size-3" />
            Charger dans les 3 cartes
          </Button>
        </div>
      </div>
    </div>
  );
}
