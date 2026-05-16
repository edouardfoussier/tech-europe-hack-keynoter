import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { SegmentProps } from "../schema";

interface Props extends SegmentProps {
  projectName: string;
  groupPhotoUrl?: string;
}

export function IntroGroup({
  text,
  audioUrl,
  projectName,
  groupPhotoUrl,
  speakerName,
}: Props) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateRight: "clamp",
  });
  const titleY = spring({
    frame,
    fps,
    config: { damping: 14 },
    durationInFrames: 30,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#f4f0e8" }}>
      {groupPhotoUrl && (
        <AbsoluteFill
          style={{
            backgroundImage: `url(${groupPhotoUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            filter: "brightness(0.55) saturate(1.05)",
          }}
        />
      )}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(80% 60% at 30% 50%, rgba(211,90,58,0.15), transparent 70%), linear-gradient(180deg, rgba(244,240,232,0.55), rgba(26,23,20,0.4))",
        }}
      />

      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          padding: 120,
          opacity: titleOpacity,
          transform: `translateY(${(1 - titleY) * 30}px)`,
        }}
      >
        <div
          style={{
            fontFamily: "Geist Mono, monospace",
            fontSize: 22,
            textTransform: "uppercase",
            letterSpacing: "0.2em",
            color: groupPhotoUrl ? "#faf7f1" : "#6b6356",
            display: "flex",
            alignItems: "center",
            gap: 16,
            marginBottom: 40,
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: 999,
              background: "#d35a3a",
            }}
          />
          {projectName}
        </div>
        <div
          style={{
            fontFamily: "Bricolage Grotesque, sans-serif",
            fontWeight: 700,
            fontSize: 120,
            letterSpacing: "-0.03em",
            lineHeight: 0.95,
            color: groupPhotoUrl ? "#faf7f1" : "#1a1714",
            textAlign: "center",
            maxWidth: 1500,
            textWrap: "balance",
          }}
        >
          {text}
        </div>
        {speakerName && (
          <div
            style={{
              fontFamily: "Geist, sans-serif",
              fontSize: 24,
              color: groupPhotoUrl ? "rgba(250,247,241,0.7)" : "#6b6356",
              marginTop: 32,
            }}
          >
            — {speakerName}
          </div>
        )}
      </AbsoluteFill>

      {audioUrl && <Audio src={audioUrl} />}
    </AbsoluteFill>
  );
}
