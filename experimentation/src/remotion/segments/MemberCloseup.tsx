import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  interpolate,
  useCurrentFrame,
} from "remotion";
import type { SegmentProps } from "../schema";

export function MemberCloseup({
  text,
  audioUrl,
  videoUrl,
  speakerName,
  speakerRole,
  speakerSelfieUrl,
}: SegmentProps) {
  const frame = useCurrentFrame();
  const captionOpacity = interpolate(frame, [4, 18], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1714" }}>
      {videoUrl ? (
        <OffthreadVideo src={videoUrl} muted />
      ) : speakerSelfieUrl ? (
        <Img
          src={speakerSelfieUrl}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(60% 60% at 50% 40%, rgba(211,90,58,0.4), transparent 70%), #2a2520",
            justifyContent: "center",
            alignItems: "center",
            color: "#faf7f1",
            fontFamily: "Bricolage Grotesque, sans-serif",
            fontSize: 96,
            fontWeight: 700,
          }}
        >
          {speakerName?.[0]?.toUpperCase() ?? "?"}
        </AbsoluteFill>
      )}

      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, transparent 60%, rgba(0,0,0,0.7) 100%)",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 80,
          bottom: 80,
          right: 80,
          opacity: captionOpacity,
          color: "#faf7f1",
        }}
      >
        {speakerName && (
          <div
            style={{
              fontFamily: "Bricolage Grotesque, sans-serif",
              fontWeight: 700,
              fontSize: 72,
              letterSpacing: "-0.02em",
              lineHeight: 1,
            }}
          >
            {speakerName}
          </div>
        )}
        {speakerRole && (
          <div
            style={{
              fontFamily: "Geist Mono, monospace",
              fontSize: 22,
              textTransform: "uppercase",
              letterSpacing: "0.16em",
              color: "rgba(250,247,241,0.6)",
              marginTop: 12,
            }}
          >
            {speakerRole}
          </div>
        )}
        <div
          style={{
            fontFamily: "Instrument Serif, serif",
            fontStyle: "italic",
            fontSize: 36,
            color: "rgba(250,247,241,0.85)",
            marginTop: 24,
            maxWidth: 1100,
            lineHeight: 1.3,
          }}
        >
          “{text}”
        </div>
      </div>

      {audioUrl && !videoUrl && <Audio src={audioUrl} />}
    </AbsoluteFill>
  );
}
