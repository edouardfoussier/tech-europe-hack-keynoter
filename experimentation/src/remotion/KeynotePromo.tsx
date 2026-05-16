import { Series } from "remotion";
import { FPS, type KeynotePromoProps } from "./schema";
import { IntroGroup } from "./segments/IntroGroup";
import { MemberCloseup } from "./segments/MemberCloseup";
import { ScreenSegment } from "./segments/ScreenSegment";
import { LogoCard } from "./segments/LogoCard";

export function KeynotePromo(props: KeynotePromoProps) {
  const {
    projectName,
    tagline,
    silentVideoUrl,
    groupPhotoUrl,
    logoUrl,
    bubblePipEnabled,
    segments,
  } = props;

  const ordered = segments.slice().sort((a, b) => a.order - b.order);

  return (
    <Series>
      {ordered.map((segment) => {
        const durationInFrames = Math.max(
          1,
          Math.round(segment.durationSec * FPS),
        );
        const common = { ...segment };
        return (
          <Series.Sequence
            key={segment.id}
            durationInFrames={durationInFrames}
          >
            {segment.type === "intro-group" && (
              <IntroGroup
                {...common}
                projectName={projectName}
                groupPhotoUrl={groupPhotoUrl}
              />
            )}
            {segment.type === "member-closeup" && (
              <MemberCloseup {...common} />
            )}
            {segment.type === "outro-group" && (
              <IntroGroup
                {...common}
                projectName={projectName}
                groupPhotoUrl={groupPhotoUrl}
              />
            )}
            {(segment.type === "screen-with-bubble" ||
              segment.type === "screen-voiceover") && (
              <ScreenSegment
                {...common}
                silentVideoUrl={silentVideoUrl}
                withBubble={
                  bubblePipEnabled &&
                  segment.type === "screen-with-bubble"
                }
              />
            )}
            {segment.type === "logo-card" && (
              <LogoCard
                {...common}
                projectName={projectName}
                logoUrl={logoUrl}
                tagline={tagline}
              />
            )}
          </Series.Sequence>
        );
      })}
    </Series>
  );
}

export function computeTotalFrames(segments: KeynotePromoProps["segments"]): number {
  return segments.reduce(
    (acc, s) => acc + Math.max(1, Math.round(s.durationSec * FPS)),
    0,
  );
}
