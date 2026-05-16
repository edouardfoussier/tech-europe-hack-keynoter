"use client";

import type { ProjectState } from "@/lib/store/project-store";
import type { KeynotePromoProps, SegmentProps } from "@/remotion/schema";

/**
 * Project store → Remotion composition input props.
 * Resolves chapter timing for screen-* segments + audio/video URLs from
 * the generated artifact maps.
 */
export function buildInputProps(
  store: Pick<
    ProjectState,
    | "projectName"
    | "language"
    | "silentVideoUrl"
    | "groupPhotoUrl"
    | "logoUrl"
    | "bubblePipEnabled"
    | "chapters"
    | "members"
    | "segments"
    | "audioBySegment"
    | "videoBySegment"
  >,
): KeynotePromoProps {
  const segments: SegmentProps[] = store.segments
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((seg) => {
      const member = seg.speakerId
        ? store.members.find((m) => m.id === seg.speakerId)
        : undefined;
      const chapter =
        seg.chapterIndex !== undefined ? store.chapters[seg.chapterIndex] : undefined;
      const audio = store.audioBySegment[seg.id];
      const video = store.videoBySegment[seg.id];

      return {
        id: seg.id,
        order: seg.order,
        type: seg.type,
        text: seg.text,
        durationSec: seg.durationSec,
        speakerName: member?.name,
        speakerRole: member?.role,
        speakerSelfieUrl: member?.selfieUrl,
        audioUrl: audio?.url,
        videoUrl: video?.url,
        chapterIndex: seg.chapterIndex,
        chapterStartSec: chapter?.startSec,
        chapterEndSec: chapter?.endSec,
      };
    });

  return {
    projectName: store.projectName || "Keynoter",
    tagline: undefined,
    language: store.language,
    silentVideoUrl: store.silentVideoUrl,
    groupPhotoUrl: store.groupPhotoUrl,
    logoUrl: store.logoUrl,
    bubblePipEnabled: store.bubblePipEnabled,
    segments,
  };
}
