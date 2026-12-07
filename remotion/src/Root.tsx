import React from "react";
import { Composition } from "remotion";
import { ZondShort, ZOND_FRAMES } from "./videos/zond/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="ZondShort" component={ZondShort} durationInFrames={ZOND_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
