import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { z } from "zod";

export const demoVideoSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
});

export const defaultDemoVideoProps: z.infer<typeof demoVideoSchema> = {
  title: "Keynoter",
  subtitle: "Demo videos for GitHub projects",
};

export const DemoVideo = ({
  title,
  subtitle,
}: z.infer<typeof demoVideoSchema>) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 30], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#020617",
        color: "#f1f5f9",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "system-ui, sans-serif",
        opacity,
      }}
    >
      <div style={{ fontSize: 120, fontWeight: 600 }}>{title}</div>
      <div style={{ fontSize: 36, marginTop: 16, color: "#94a3b8" }}>
        {subtitle}
      </div>
    </AbsoluteFill>
  );
};
