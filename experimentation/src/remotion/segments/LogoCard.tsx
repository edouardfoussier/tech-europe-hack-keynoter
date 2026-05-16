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
  logoUrl?: string;
  tagline?: string;
}

export function LogoCard({
  text,
  audioUrl,
  projectName,
  logoUrl,
  tagline,
}: Props) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fade = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: "clamp" });
  const scale = spring({ frame, fps, config: { damping: 18 }, durationInFrames: 40 });

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(60% 60% at 70% 30%, rgba(211,90,58,0.35), transparent 60%), #1a1714",
        color: "#faf7f1",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          opacity: fade,
          transform: `scale(${0.95 + scale * 0.05})`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 32,
          textAlign: "center",
          padding: 80,
        }}
      >
        {logoUrl && (
          <Img
            src={logoUrl}
            style={{
              width: 220,
              height: 220,
              objectFit: "contain",
              filter: "drop-shadow(0 0 24px rgba(0,0,0,0.4))",
            }}
          />
        )}
        <div
          style={{
            fontFamily: "Bricolage Grotesque, sans-serif",
            fontWeight: 700,
            fontSize: 144,
            letterSpacing: "-0.04em",
            lineHeight: 0.92,
          }}
        >
          {projectName}
        </div>
        {tagline && (
          <div
            style={{
              fontFamily: "Instrument Serif, serif",
              fontStyle: "italic",
              fontSize: 48,
              color: "#efb9a3",
              maxWidth: 1100,
            }}
          >
            {tagline}
          </div>
        )}
        {text && text !== tagline && (
          <div
            style={{
              fontFamily: "Geist, sans-serif",
              fontSize: 28,
              color: "rgba(250,247,241,0.7)",
              maxWidth: 1100,
              lineHeight: 1.4,
            }}
          >
            {text}
          </div>
        )}
      </div>
      {audioUrl && <Audio src={audioUrl} />}
    </AbsoluteFill>
  );
}
