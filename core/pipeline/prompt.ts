export const buildAnalyzePrompt = (params: {
  repoUrl: string;
  repoLocalPath: string;
}) => `Generate a ~60-90 second motion-design demo video for the GitHub project at:

- Public URL: ${params.repoUrl}
- Local source tree: ${params.repoLocalPath}

The AGENTS.md sitting next to you contains the hard rules for every
scene file (allowed imports, inline styles, no external assets, etc.)
plus pointers to the Remotion Agent Skills. Read AGENTS.md and the
linked SKILL.md before generating scenes.

Then:
1. Walk the source tree (README, package.json, app/, pages/, components/,
   src/). Get specific — every scene must be anchored to something
   you actually read.
2. Plan an ordered list of 3-8 scenes following the structure suggested
   in AGENTS.md (hook → problem → UI/code beat → 1-2 feature highlights
   → CTA).
3. Return the JSON document matching the user's outputSchema. No prose,
   no markdown fences — only the structured output.`;
