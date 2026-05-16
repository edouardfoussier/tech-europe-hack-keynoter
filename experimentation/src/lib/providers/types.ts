export type VoiceProviderId = "slng" | "gradium" | "fal";

export interface Voice {
  id: string;
  name: string;
  language?: string;
  gender?: "male" | "female" | "neutral";
  description?: string;
  isCloned?: boolean;
  // Provider-specific routing hint (SLNG model path, fal model id, etc.)
  model?: string;
}

export interface TtsRequest {
  text: string;
  voiceId: string;
  language?: string;
  speed?: number;
  format?: "mp3" | "wav" | "pcm";
}

export interface TtsResponse {
  audioUrl: string;
  audioBase64?: string;
  mimeType: string;
  latencyMs: number;
  provider: VoiceProviderId;
  voiceId: string;
  model?: string;
}

export interface CloneRequest {
  name: string;
  audioFile: File | Blob;
  consentText?: string;
}

export interface CloneResponse {
  voiceId: string;
  provider: VoiceProviderId;
  name: string;
  createdAt: string;
}
