import React from "react";
import { Composition, registerRoot } from "remotion";
import { SophiaPitch, PITCH_FRAMES } from "./pitch";
import { SophiaTech, TECH_FRAMES } from "./tech";

function Root() {
  return (
    <>
      <Composition id="SophiaPitch" component={SophiaPitch} durationInFrames={PITCH_FRAMES} fps={30} width={1920} height={1080} />
      <Composition id="SophiaTech" component={SophiaTech} durationInFrames={TECH_FRAMES} fps={30} width={1920} height={1080} />
    </>
  );
}
registerRoot(Root);
