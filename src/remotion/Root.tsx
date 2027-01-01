import React from 'react';
import { Composition } from 'remotion';
import {
  ANATOMY_BREAKDOWN_DURATION,
  AnatomyBreakdown25D,
  AnatomyBreakdown25DSchema,
  defaultAnatomyBreakdown25DProps,
} from '../components/AnatomyBreakdown25D';
import {
  CAUSE_EFFECT_FLOW_DURATION,
  CauseEffectFlow25D,
  CauseEffectFlow25DSchema,
  defaultCauseEffectFlow25DProps,
} from '../components/CauseEffectFlow25D';
import './fonts';

/**
 * Remotion 4 Root for AutoEdit V4 Pack.
 * Base resolution: 1920x1080 @ 30fps (natively scalable to 720p previews or 4K UHD).
 * Drop-in compatible with AutoEdit V3 local studio pipeline.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="AnatomyBreakdown25D"
        component={AnatomyBreakdown25D}
        schema={AnatomyBreakdown25DSchema}
        durationInFrames={ANATOMY_BREAKDOWN_DURATION}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultAnatomyBreakdown25DProps}
      />

      <Composition
        id="CauseEffectFlow25D"
        component={CauseEffectFlow25D}
        schema={CauseEffectFlow25DSchema}
        durationInFrames={CAUSE_EFFECT_FLOW_DURATION}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultCauseEffectFlow25DProps}
      />
    </>
  );
};
