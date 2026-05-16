import { Composition } from "remotion";
import {
  DEFAULT_PROPS,
  FPS,
  KeynotePromoPropsSchema,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from "./schema";
import { KeynotePromo, computeTotalFrames } from "./KeynotePromo";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="KeynotePromo"
      component={KeynotePromo}
      durationInFrames={computeTotalFrames(DEFAULT_PROPS.segments) || 150}
      fps={FPS}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
      schema={KeynotePromoPropsSchema}
      defaultProps={DEFAULT_PROPS}
      calculateMetadata={({ props }) => ({
        durationInFrames: Math.max(60, computeTotalFrames(props.segments)),
      })}
    />
  );
};
