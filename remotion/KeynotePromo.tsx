import { AbsoluteFill, Audio, OffthreadVideo, Sequence } from "remotion";
import type { KeynotePromoProps } from "./schema";

const BUBBLE_SIZE = 320;
const BUBBLE_INSET = 64;
const BUBBLE_BORDER = "#d35a3a";

export function KeynotePromo(props: KeynotePromoProps) {
  const {
    silentVideoUrl,
    narrationAudioUrl,
    lipsyncVideoUrl,
    lipsyncDurationInFrames,
    durationInFrames,
  } = props;
  const bubbleFrames = Math.max(
    1,
    Math.min(lipsyncDurationInFrames ?? durationInFrames, durationInFrames),
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0807" }}>
      {silentVideoUrl ? (
        <OffthreadVideo
          src={silentVideoUrl}
          muted
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : null}

      {/* Loom-style bottom-right bubble — only while the FAL clip is playing.
          When the lipsync ends (or never existed), the bubble disappears and
          the narration audio continues alone. */}
      {lipsyncVideoUrl && (
        <Sequence from={0} durationInFrames={bubbleFrames}>
          <div
            style={{
              position: "absolute",
              right: BUBBLE_INSET,
              bottom: BUBBLE_INSET,
              width: BUBBLE_SIZE,
              height: BUBBLE_SIZE,
              borderRadius: "50%",
              overflow: "hidden",
              border: `5px solid ${BUBBLE_BORDER}`,
              boxShadow: "0 24px 64px -16px rgba(0,0,0,0.55)",
              background: "#1a1714",
            }}
          >
            <OffthreadVideo
              src={lipsyncVideoUrl}
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        </Sequence>
      )}

      {narrationAudioUrl ? <Audio src={narrationAudioUrl} /> : null}
    </AbsoluteFill>
  );
}

export function computeTotalFrames(props: { durationInFrames: number }): number {
  return Math.max(1, props.durationInFrames);
}
