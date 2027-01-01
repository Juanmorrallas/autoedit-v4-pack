import React from 'react';
import { Composition } from 'remotion';
import {
  ANATOMY_BREAKDOWN_DURATION,
  AnatomyBreakdown25D,
  AnatomyBreakdown25DSchema,
  BIG_STAT_IMPACT_DURATION,
  BigStatImpact25D,
  BigStatImpact25DSchema,
  CAUSE_EFFECT_FLOW_DURATION,
  CauseEffectFlow25D,
  CauseEffectFlow25DSchema,
  GEAR_LOADOUT_DURATION,
  GearLoadout25D,
  GearLoadout25DSchema,
  MULTI_STEP_PLAN_DURATION,
  MultiStepPlan25D,
  MultiStepPlan25DSchema,
  TIME_PASSAGE_DURATION,
  TimePassage25D,
  TimePassage25DSchema,
  defaultAnatomyBreakdown25DProps,
  defaultBigStatImpact25DProps,
  defaultCauseEffectFlow25DProps,
  defaultGearLoadout25DProps,
  defaultMultiStepPlan25DProps,
  defaultTimePassage25DProps,
} from '../components';
import './fonts';

/**
 * Remotion 4 Root for AutoEdit V4 Pack (6 parametric 2.5D editorial scenes).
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

      <Composition
        id="GearLoadout25D"
        component={GearLoadout25D}
        schema={GearLoadout25DSchema}
        durationInFrames={GEAR_LOADOUT_DURATION}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultGearLoadout25DProps}
      />

      <Composition
        id="BigStatImpact25D"
        component={BigStatImpact25D}
        schema={BigStatImpact25DSchema}
        durationInFrames={BIG_STAT_IMPACT_DURATION}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultBigStatImpact25DProps}
      />

      <Composition
        id="TimePassage25D"
        component={TimePassage25D}
        schema={TimePassage25DSchema}
        durationInFrames={TIME_PASSAGE_DURATION}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultTimePassage25DProps}
      />

      <Composition
        id="MultiStepPlan25D"
        component={MultiStepPlan25D}
        schema={MultiStepPlan25DSchema}
        durationInFrames={MULTI_STEP_PLAN_DURATION}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultMultiStepPlan25DProps}
      />
    </>
  );
};
