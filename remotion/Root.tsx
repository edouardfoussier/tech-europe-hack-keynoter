import { Composition } from "remotion";
import { DemoVideo, demoVideoSchema, defaultDemoVideoProps } from "./DemoVideo";

export const RemotionRoot = () => {
  return (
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
  );
};
