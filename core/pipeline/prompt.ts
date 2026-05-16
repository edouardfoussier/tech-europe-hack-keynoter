type PromptParams = {
  repoUrl: string;
  repoLocalPath: string;
};

const baseGuidance = `Read AGENTS.md (sitting in your CWD) before generating scenes — it
contains the hard rules, the visual-fidelity expectations, and the
browser-chrome spec for UI scenes.`;

export const buildFreshAnalyzePrompt = (params: PromptParams) =>
  `Generate a ~60-90 second motion-design demo video for the GitHub project at:

- Public URL: ${params.repoUrl}
- Local source tree: ${params.repoLocalPath}

${baseGuidance}

Then:
1. Walk the source tree. Prioritize design tokens (globals.css,
   tailwind.config.*) and the most visually important components.
   Every scene must be anchored to something you actually read.
2. Plan an ordered list of 3-8 scenes following the structure suggested
   in AGENTS.md (hook → problem → UI/code beat → 1-2 feature highlights
   → CTA). At least one scene should be a stylized recreation of the
   product UI inside the browser-chrome wrapper defined in AGENTS.md.
3. Return the JSON document matching the user's outputSchema. No prose,
   no markdown fences — only the structured output.`;

export const buildResumeAnalyzePrompt = (params: PromptParams) =>
  `Same repository as our previous turn: ${params.repoUrl}
(local source at ${params.repoLocalPath}). You already have it in context.

Generate a FRESH variation of the demo video — different scene order,
different angle, different emphasis on features. Keep the visual style
consistent with the previous run (same colors, same typography, same
browser-chrome treatment for UI scenes) but do not reuse the exact
scenes from before.

${baseGuidance}

Return the JSON document matching the user's outputSchema. No prose,
no markdown fences — only the structured output.`;
