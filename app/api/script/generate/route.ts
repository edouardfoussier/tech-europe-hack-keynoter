import { openai } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 60;

const SegmentSchema = z.object({
  type: z
    .enum([
      "intro-group",
      "member-closeup",
      "screen-with-bubble",
      "screen-voiceover",
      "outro-group",
      "logo-card",
    ])
    .describe(
      "Type of segment. intro-group=opening bumper with team. member-closeup=single member talking head. screen-with-bubble=silent video below + avatar bubble in corner. screen-voiceover=silent video below + voice only. outro-group=closing with team. logo-card=final card with logo + CTA.",
    ),
  text: z
    .string()
    .min(1)
    .describe("What is spoken in this segment. Empty for pure visual cards."),
  speakerId: z
    .string()
    .nullable()
    .describe(
      "ID of the team member who speaks this segment. Use null for voice-over by a default voice.",
    ),
  showAvatar: z
    .boolean()
    .describe(
      "Whether to render the speaker's avatar on screen. True for intro-group/member-closeup/outro-group, configurable for screen-with-bubble.",
    ),
  expression: z
    .string()
    .nullable()
    .describe(
      "Expression hint for the avatar model (confident, friendly, smiling, enthusiastic, calm, neutral). Use null when no hint is needed.",
    ),
  durationSec: z
    .number()
    .int()
    .min(2)
    .max(60)
    .describe("Estimated spoken duration in seconds (1 second ≈ 2.5 words)."),
  chapterIndex: z
    .number()
    .int()
    .nullable()
    .describe(
      "Index (0-based) of the chapter this segment narrates. Required (non-null) for screen-with-bubble and screen-voiceover types; null for intro-group/member-closeup/outro-group/logo-card.",
    ),
});

const ScriptSchema = z.object({
  segments: z
    .array(SegmentSchema)
    .min(2)
    .describe(
      "Ordered list of segments composing the demo. First segment is intro, last is outro. Order in array = order in final video.",
    ),
});

interface GenerateBody {
  projectName: string;
  language: "fr" | "en" | "es" | "it" | "zh";
  chapters: Array<{
    startSec: number;
    endSec: number;
    label: string;
    description: string;
  }>;
  targetAudience?: string;
  tavilyContext?: string;
  members: Array<{
    id: string;
    name: string;
    role?: string;
  }>;
  bubblePipEnabled: boolean;
  hasGroupPhoto: boolean;
  hasLogo: boolean;
}

const LANG_LABEL: Record<GenerateBody["language"], string> = {
  fr: "French",
  en: "English",
  es: "Spanish",
  it: "Italian",
  zh: "Chinese (Mandarin, Simplified)",
};

export async function POST(req: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        {
          error:
            "OPENAI_API_KEY missing. Add it in .env.local (hackathon vouchers via chatgpt.com/p/<code>).",
        },
        { status: 500 },
      );
    }

    const body = (await req.json()) as GenerateBody;
    if (!body.projectName?.trim() || !body.chapters?.length) {
      return NextResponse.json(
        { error: "projectName and chapters required" },
        { status: 400 },
      );
    }

    const totalChapterDuration =
      body.chapters[body.chapters.length - 1].endSec -
      body.chapters[0].startSec;

    const memberLines = body.members.length
      ? body.members
          .map(
            (m) =>
              `- id: ${m.id} · name: ${m.name || "(unnamed)"}${m.role ? ` · role: ${m.role}` : ""}`,
          )
          .join("\n")
      : "(no team members — use voice-over only)";

    const chapterLines = body.chapters
      .map(
        (c, i) =>
          `[${i}] ${c.startSec.toFixed(1)}s → ${c.endSec.toFixed(1)}s · ${c.label}${c.description ? `\n      ${c.description}` : ""}`,
      )
      .join("\n");

    const systemPrompt = `You are a hackathon demo video scriptwriter. You produce tight, performable scripts in the requested language for a ~${Math.round(totalChapterDuration + 25)}s demo video. Voice MUST sound conversational, slightly punchy, like a founder pitching live, not a corporate voiceover.`;

    const userPrompt = `# Project
Name: ${body.projectName}
Output language: ${LANG_LABEL[body.language]}
Group photo available: ${body.hasGroupPhoto ? "yes" : "no"}
Logo available: ${body.hasLogo ? "yes" : "no"}
Bubble PiP during screen segments: ${body.bubblePipEnabled ? "enabled" : "disabled"}

# Team (will record voice + selfie for cloning)
${memberLines}

# Target audience / sponsor context
${body.targetAudience ? `Pitching to: ${body.targetAudience}` : "General hackathon jury."}
${body.tavilyContext ? `\nResearched context:\n${body.tavilyContext}` : ""}

# Silent product video chapters (timing in seconds, from the binôme's keynoter render)
${chapterLines}

# Script structure rules
1. **Intro (5-10s total)**: ONE \`intro-group\` segment if group photo OR ≥1 member, otherwise skip. Then ONE \`member-closeup\` per team member (4-6s each), each one introduces themselves briefly. If no team members, do a single voice-over \`intro-group\` (5s).
2. **Body (matches chapters)**: For EACH chapter (in order), produce ONE segment whose duration ≈ the chapter duration. Type = \`screen-with-bubble\` IF bubble PiP is enabled AND we have ≥1 team member, ELSE \`screen-voiceover\`. The text should narrate what is happening visually based on the chapter description. Set \`chapterIndex\` to the chapter's index.
3. **Outro (8-12s total)**: ONE \`outro-group\` (5-8s, thank-the-audience tone) and ONE \`logo-card\` (3-4s, CTA: where to find more, repo URL, etc.).

# Speaker assignment
- \`intro-group\`, \`outro-group\`: pick the first team member's id (or omit \`speakerId\` if no team).
- \`member-closeup\`: speakerId = THAT member's id. One segment per member, in the order given.
- \`screen-with-bubble\`: round-robin across members (alternate ids across chapters for variety).
- \`screen-voiceover\`: omit speakerId.
- \`logo-card\`: omit speakerId (voice-over with brand voice).

# Show avatar
- \`intro-group\`, \`outro-group\`, \`member-closeup\`: showAvatar = true (if speakerId set).
- \`screen-with-bubble\`: showAvatar = true.
- \`screen-voiceover\`, \`logo-card\`: showAvatar = false.

# Expression hints
Set \`expression\` per segment using one of: confident, friendly, smiling, enthusiastic, calm, neutral. Default to "friendly" for intro/outro, "confident" for product demo segments.

# Tone
- ${body.language === "fr" ? "Tutoiement, ton chaleureux mais punchy. Pas de jargon corporate." : "Conversational, slightly punchy. No corporate jargon."}
- ${body.tavilyContext ? "Weave in 1-2 explicit mentions of the sponsor's tech if it fits the product story." : "Stay grounded, focus on what the product does."}
- Keep sentences short. Avoid "delighted to present" / "we are excited" boilerplate.

Return strictly the JSON object matching the schema. Ordering of \`segments\` array IS the playback order.`;

    const result = await generateObject({
      model: openai("gpt-4o-mini"),
      schema: ScriptSchema,
      system: systemPrompt,
      prompt: userPrompt,
      temperature: 0.7,
    });

    // Stamp `order` based on array index (the schema doesn't include it because
    // the model would have to count).
    const segments = result.object.segments.map((s, i) => ({
      id: crypto.randomUUID(),
      order: i,
      ...s,
    }));

    return NextResponse.json({ segments, usage: result.usage });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[script/generate]", err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
