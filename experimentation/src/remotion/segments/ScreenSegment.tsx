import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { SegmentProps } from "../schema";

interface Props extends SegmentProps {
  silentVideoUrl?: string;
  withBubble: boolean;
}

const BUBBLE_FADE_FRAMES = 18;

export function ScreenSegment({
  text,
  audioUrl,
  videoUrl,
  speakerSelfieUrl,
  speakerName,
  silentVideoUrl,
  chapterStartSec,
  withBubble,
}: Props) {
  const { fps, durationInFrames } = useVideoConfig();
  const frame = useCurrentFrame();

  // Avatar bubble: appears in first 8s of segment, fades out.
  const bubbleHoldFrames = Math.min(durationInFrames, fps * 8);
  const bubbleOpacity = interpolate(
    frame,
    [
      0,
      BUBBLE_FADE_FRAMES,
      bubbleHoldFrames - BUBBLE_FADE_FRAMES,
      bubbleHoldFrames,
    ],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0807" }}>
      {silentVideoUrl ? (
        <OffthreadVideo
          src={silentVideoUrl}
          muted
          startFrom={Math.round((chapterStartSec ?? 0) * fps)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(180deg, #2a2520, #1a1714)",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <div
            style={{
              color: "rgba(250,247,241,0.4)",
              fontFamily: "Geist Mono, monospace",
              fontSize: 18,
              letterSpacing: "0.2em",
              textTransform: "uppercase",
            }}
          >
            no silent video provided
          </div>
        </AbsoluteFill>
      )}

      {/* Bottom caption with the spoken line */}
      <div
        style={{
          position: "absolute",
          left: 64,
          right: 64,
          bottom: 64,
          maxWidth: 1100,
          color: "#faf7f1",
          fontFamily: "Geist, sans-serif",
          fontSize: 28,
          lineHeight: 1.35,
          background: "rgba(26,23,20,0.55)",
          backdropFilter: "blur(8px)",
          padding: "18px 26px",
          borderRadius: 14,
          border: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {text}
      </div>

      {/* Avatar bubble in bottom-right */}
      {withBubble && (videoUrl || speakerSelfieUrl) && (
        <div
          style={{
            position: "absolute",
            right: 64,
            bottom: 64,
            width: 256,
            height: 256,
            borderRadius: 999,
            overflow: "hidden",
            border: "4px solid #d35a3a",
            boxShadow: "0 20px 60px -20px rgba(0,0,0,0.6)",
            opacity: bubbleOpacity,
          }}
        >
          {videoUrl ? (
            <OffthreadVideo
              src={videoUrl}
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : speakerSelfieUrl ? (
            <Img
              src={speakerSelfieUrl}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          ) : null}
          {speakerName && (
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                padding: "10px 14px",
                background:
                  "linear-gradient(180deg, transparent, rgba(0,0,0,0.7))",
                color: "#faf7f1",
                fontFamily: "Geist Mono, monospace",
                fontSize: 13,
                textAlign: "center",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              {speakerName}
            </div>
          )}
        </div>
      )}

      {audioUrl && <Audio src={audioUrl} />}
    </AbsoluteFill>
  );
}
