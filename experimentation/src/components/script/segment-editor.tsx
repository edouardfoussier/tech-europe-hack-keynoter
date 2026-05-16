"use client";

import {
  Trash2,
  User,
  Mic,
  Camera,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  useProjectStore,
  type ScriptSegment,
  type TeamMember,
} from "@/lib/store/project-store";
import { cn } from "@/lib/utils";

const EXPRESSION_PRESETS = [
  "confident",
  "friendly",
  "smiling",
  "enthusiastic",
  "calm",
  "neutral",
] as const;

const TYPE_LABELS: Record<ScriptSegment["type"], { label: string; tone: string }> =
  {
    "intro-group": { label: "Intro · group", tone: "bg-[color:var(--brand)]/10 text-[color:var(--brand)]" },
    "member-closeup": { label: "Member close-up", tone: "bg-[color:var(--ink)]/8 text-[color:var(--ink-2)]" },
    "screen-with-bubble": { label: "Screen + bubble", tone: "bg-[color:var(--brand-3)]/40 text-[color:var(--accent-2)]" },
    "screen-voiceover": { label: "Screen + VO", tone: "bg-[color:var(--bg-elev)] text-[color:var(--ink-2)]" },
    "outro-group": { label: "Outro · group", tone: "bg-[color:var(--brand)]/10 text-[color:var(--brand)]" },
    "logo-card": { label: "Logo card", tone: "bg-[color:var(--ink)]/6 text-[color:var(--ink-2)]" },
  };

interface SegmentEditorProps {
  segment: ScriptSegment;
  index: number;
  members: TeamMember[];
}

export function SegmentEditor({ segment, index, members }: SegmentEditorProps) {
  const { updateSegment, removeSegment, chapters } = useProjectStore();

  const speakerLabel = (id?: string) => {
    if (!id) return "Voice-over (default voice)";
    const m = members.find((x) => x.id === id);
    return m ? `${m.name || "Unnamed"}${m.role ? ` · ${m.role}` : ""}` : id;
  };

  const isCustomExpression =
    !!segment.expression &&
    !EXPRESSION_PRESETS.includes(
      segment.expression as (typeof EXPRESSION_PRESETS)[number],
    );

  const typeStyle = TYPE_LABELS[segment.type];

  return (
    <div className="paper-card p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
            {String(index + 1).padStart(2, "0")}
          </span>
          <Badge
            className={cn(
              "font-mono font-normal text-[10px] uppercase tracking-wider",
              typeStyle.tone,
            )}
          >
            {typeStyle.label}
          </Badge>
          <Badge variant="secondary" className="font-mono font-normal text-[10px]">
            {segment.durationSec}s
          </Badge>
          {segment.chapterIndex !== undefined &&
            chapters[segment.chapterIndex] && (
              <Badge variant="outline" className="font-mono font-normal text-[10px]">
                ch · {chapters[segment.chapterIndex].label}
              </Badge>
            )}
        </div>
        <Button
          variant="ghost"
          size="xs"
          className="btn-pill"
          onClick={() => removeSegment(segment.id)}
        >
          <Trash2 className="size-3" /> Remove
        </Button>
      </div>

      <Textarea
        rows={3}
        value={segment.text}
        onChange={(e) => updateSegment(segment.id, { text: e.target.value })}
        placeholder="What is spoken in this segment…"
        className="bg-background text-[15px] leading-relaxed"
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label className="flex items-center gap-1.5 text-xs">
            <User className="size-3" /> Speaker
          </Label>
          <Select
            value={segment.speakerId ?? "_voiceover"}
            onValueChange={(v) =>
              updateSegment(segment.id, {
                speakerId: v === "_voiceover" ? undefined : (v as string),
              })
            }
          >
            <SelectTrigger className="w-full bg-background">
              <span
                data-slot="select-value"
                className="flex flex-1 text-left truncate"
              >
                {speakerLabel(segment.speakerId)}
              </span>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_voiceover">Voice-over (default voice)</SelectItem>
              {members.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name || "Unnamed"}
                  {m.role ? ` · ${m.role}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-1.5">
          <Label className="flex items-center gap-1.5 text-xs">
            <Camera className="size-3" /> Show avatar
          </Label>
          <div className="flex items-center gap-2 h-8">
            <Switch
              checked={segment.showAvatar}
              onCheckedChange={(b) =>
                updateSegment(segment.id, { showAvatar: b })
              }
              disabled={!segment.speakerId}
            />
            <span className="text-xs text-[color:var(--ink-3)]">
              {!segment.speakerId
                ? "Pick a speaker first"
                : segment.showAvatar
                  ? "Avatar visible"
                  : "Audio only"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-2">
        <Label className="flex items-center gap-1.5 text-xs">
          <Mic className="size-3" /> Expression
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {EXPRESSION_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() =>
                updateSegment(segment.id, {
                  expression:
                    segment.expression === preset ? undefined : preset,
                })
              }
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-mono uppercase tracking-wider transition-colors",
                segment.expression === preset
                  ? "border-[color:var(--brand)] bg-[color:var(--brand)] text-white"
                  : "border-[color:var(--line)] bg-background text-[color:var(--ink-2)] hover:bg-[color:var(--bg-elev)]",
              )}
            >
              {preset}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              if (!isCustomExpression)
                updateSegment(segment.id, { expression: "" });
            }}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-mono uppercase tracking-wider transition-colors",
              isCustomExpression
                ? "border-[color:var(--ink)] bg-[color:var(--ink)] text-[color:var(--paper)]"
                : "border-[color:var(--line)] bg-background text-[color:var(--ink-3)] hover:bg-[color:var(--bg-elev)]",
            )}
          >
            custom
          </button>
        </div>
        {isCustomExpression && (
          <Input
            value={segment.expression ?? ""}
            onChange={(e) =>
              updateSegment(segment.id, { expression: e.target.value })
            }
            placeholder="ex: subtle smirk, thinking, anxious…"
            className="bg-background text-sm"
          />
        )}
      </div>
    </div>
  );
}
