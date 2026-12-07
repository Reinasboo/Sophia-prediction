import React from "react";
import { Composition, registerRoot } from "remotion";
import { SophiaDemo, FPS } from "./demo";
import timing from "./demo-timing.json";

function Root() {
  return (
    <Composition
      id="SophiaDemo"
      component={SophiaDemo}
      durationInFrames={Math.ceil(timing.total * FPS)}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
}
registerRoot(Root);
