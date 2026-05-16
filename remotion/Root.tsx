import { Composition } from "remotion";
import { DemoVideo, defaultDemoVideoProps, demoVideoSchema } from "./DemoVideo";
import { KeynotePromo } from "./KeynotePromo";
import {
  DEFAULT_PROPS,
  FPS,
  KeynotePromoPropsSchema,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from "./schema";

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="DemoVideo"
        component={DemoVideo}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        schema={demoVideoSchema}
        defaultProps={defaultDemoVideoProps}
      />
      <Composition
        id="KeynotePromo"
        component={KeynotePromo}
        durationInFrames={DEFAULT_PROPS.durationInFrames}
        fps={FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        schema={KeynotePromoPropsSchema}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.max(60, props.durationInFrames),
        })}
      />
    </>
  );
};
