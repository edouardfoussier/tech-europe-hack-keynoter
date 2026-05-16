"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type WizardStep = 1 | 2 | 3 | 4 | 5;

export type Language = "fr" | "en" | "es" | "it" | "zh";

export interface Chapter {
  startSec: number;
  endSec: number;
  label: string;
  description: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role?: string;
  /** Object URL or remote URL for selfie image. */
  selfieUrl?: string;
  /** Blob of the selfie. Not persisted between sessions (we re-upload). */
  selfieBlob?: Blob;
  /** Gradium uid returned by /api/voice/clone. */
  gradiumVoiceId?: string;
  /** Last recorded voice sample (raw, for re-cloning). */
  voiceSampleUrl?: string;
  /** Default expression hint for avatar generation. */
  defaultExpression?: string;
}

export type SegmentType =
  | "intro-group"
  | "member-closeup"
  | "screen-with-bubble"
  | "screen-voiceover"
  | "outro-group"
  | "logo-card";

export interface ScriptSegment {
  id: string;
  order: number;
  type: SegmentType;
  /** Spoken text. */
  text: string;
  /** Assigned member (omitted = voiceover with default voice). */
  speakerId?: string;
  /** Whether to render an avatar (vs voiceover only). */
  showAvatar: boolean;
  /** Expression hint for the avatar generation. */
  expression?: string;
  /** Target duration in seconds (estimated from text length). */
  durationSec: number;
  /** For screen-* types, link to the corresponding chapter index. */
  chapterIndex?: number;
}

export interface GeneratedAudio {
  segmentId: string;
  url: string;
  durationSec?: number;
  voiceId: string;
}

export interface GeneratedVideo {
  segmentId: string;
  url: string;
  durationSec?: number;
  modelId: string;
}

export interface ProjectState {
  // Wizard control
  currentStep: WizardStep;
  goToStep: (step: WizardStep) => void;
  next: () => void;
  prev: () => void;

  // Step 1 — project context
  projectName: string;
  setProjectName: (name: string) => void;
  logoUrl?: string;
  logoBlob?: Blob;
  setLogo: (blob?: Blob, url?: string) => void;
  silentVideoUrl?: string;
  silentVideoBlob?: Blob;
  setSilentVideo: (blob?: Blob, url?: string) => void;
  chapters: Chapter[];
  setChapters: (chapters: Chapter[]) => void;
  targetAudience?: string;
  setTargetAudience: (value: string) => void;
  tavilyContext?: string;
  setTavilyContext: (value?: string) => void;
  language: Language;
  setLanguage: (l: Language) => void;

  // Step 2 — team
  groupPhotoUrl?: string;
  groupPhotoBlob?: Blob;
  setGroupPhoto: (blob?: Blob, url?: string) => void;
  members: TeamMember[];
  addMember: (member: TeamMember) => void;
  updateMember: (id: string, patch: Partial<TeamMember>) => void;
  removeMember: (id: string) => void;

  // Step 3 — script
  segments: ScriptSegment[];
  setSegments: (segments: ScriptSegment[]) => void;
  updateSegment: (id: string, patch: Partial<ScriptSegment>) => void;
  removeSegment: (id: string) => void;
  addSegment: (segment: ScriptSegment) => void;

  // Step 4 — generation artifacts
  audioBySegment: Record<string, GeneratedAudio>;
  videoBySegment: Record<string, GeneratedVideo>;
  errorBySegment: Record<string, string>;
  setAudio: (audio: GeneratedAudio) => void;
  setVideo: (video: GeneratedVideo) => void;
  setSegmentError: (segmentId: string, message?: string) => void;
  clearGeneration: () => void;
  bubblePipEnabled: boolean;
  setBubblePipEnabled: (b: boolean) => void;

  // Step 5 — final render
  finalVideoUrl?: string;
  setFinalVideoUrl: (url?: string) => void;

  // Maintenance
  reset: () => void;
}

const initial = {
  currentStep: 1 as WizardStep,
  projectName: "",
  logoUrl: undefined,
  logoBlob: undefined,
  silentVideoUrl: undefined,
  silentVideoBlob: undefined,
  chapters: [],
  targetAudience: undefined,
  tavilyContext: undefined,
  language: "fr" as Language,
  groupPhotoUrl: undefined,
  groupPhotoBlob: undefined,
  members: [],
  segments: [],
  audioBySegment: {},
  videoBySegment: {},
  errorBySegment: {},
  bubblePipEnabled: true,
  finalVideoUrl: undefined,
};

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      ...initial,

      goToStep: (step) => set({ currentStep: step }),
      next: () => {
        const s = get().currentStep;
        if (s < 5) set({ currentStep: (s + 1) as WizardStep });
      },
      prev: () => {
        const s = get().currentStep;
        if (s > 1) set({ currentStep: (s - 1) as WizardStep });
      },

      setProjectName: (projectName) => set({ projectName }),
      setLogo: (logoBlob, logoUrl) => set({ logoBlob, logoUrl }),
      setSilentVideo: (silentVideoBlob, silentVideoUrl) =>
        set({ silentVideoBlob, silentVideoUrl }),
      setChapters: (chapters) => set({ chapters }),
      setTargetAudience: (targetAudience) => set({ targetAudience }),
      setTavilyContext: (tavilyContext) => set({ tavilyContext }),
      setLanguage: (language) => set({ language }),

      setGroupPhoto: (groupPhotoBlob, groupPhotoUrl) =>
        set({ groupPhotoBlob, groupPhotoUrl }),

      addMember: (member) =>
        set((s) => ({ members: [...s.members, member] })),
      updateMember: (id, patch) =>
        set((s) => ({
          members: s.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        })),
      removeMember: (id) =>
        set((s) => ({ members: s.members.filter((m) => m.id !== id) })),

      setSegments: (segments) => set({ segments }),
      updateSegment: (id, patch) =>
        set((s) => ({
          segments: s.segments.map((seg) =>
            seg.id === id ? { ...seg, ...patch } : seg,
          ),
        })),
      removeSegment: (id) =>
        set((s) => ({ segments: s.segments.filter((seg) => seg.id !== id) })),
      addSegment: (segment) =>
        set((s) => ({ segments: [...s.segments, segment] })),

      setAudio: (audio) =>
        set((s) => ({
          audioBySegment: { ...s.audioBySegment, [audio.segmentId]: audio },
        })),
      setVideo: (video) =>
        set((s) => ({
          videoBySegment: { ...s.videoBySegment, [video.segmentId]: video },
        })),
      setSegmentError: (segmentId, message) =>
        set((s) => {
          const next = { ...s.errorBySegment };
          if (message) {
            next[segmentId] = message;
          } else {
            delete next[segmentId];
          }
          return { errorBySegment: next };
        }),
      clearGeneration: () =>
        set({ audioBySegment: {}, videoBySegment: {}, errorBySegment: {} }),
      setBubblePipEnabled: (bubblePipEnabled) => set({ bubblePipEnabled }),

      setFinalVideoUrl: (finalVideoUrl) => set({ finalVideoUrl }),

      reset: () => set(initial),
    }),
    {
      name: "keynoter-workflow",
      storage: createJSONStorage(() => localStorage),
      // Blobs cannot be serialized to localStorage — keep only URL refs and
      // metadata. On reload the user re-uploads if they need raw blobs.
      partialize: (s) => ({
        currentStep: s.currentStep,
        projectName: s.projectName,
        logoUrl: s.logoUrl,
        silentVideoUrl: s.silentVideoUrl,
        chapters: s.chapters,
        targetAudience: s.targetAudience,
        tavilyContext: s.tavilyContext,
        language: s.language,
        groupPhotoUrl: s.groupPhotoUrl,
        members: s.members.map((m) => ({
          id: m.id,
          name: m.name,
          role: m.role,
          selfieUrl: m.selfieUrl,
          gradiumVoiceId: m.gradiumVoiceId,
          voiceSampleUrl: m.voiceSampleUrl,
          defaultExpression: m.defaultExpression,
        })),
        segments: s.segments,
        audioBySegment: s.audioBySegment,
        videoBySegment: s.videoBySegment,
        errorBySegment: s.errorBySegment,
        bubblePipEnabled: s.bubblePipEnabled,
        finalVideoUrl: s.finalVideoUrl,
      }),
    },
  ),
);
