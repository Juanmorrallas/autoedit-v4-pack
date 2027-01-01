import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { z } from 'zod';
import {
  EDITORIAL_V3,
  SfxCue,
  clamp,
  createSfxCue,
  getSpringsForPacing,
  hexToRgba,
  lerp,
  parametricStageFields,
  resolveAssetUrl,
  useEditorialScale,
} from '../theme/editorialV3';
import {
  CameraState25D,
  EditorialHeadline,
  EditorialMicroDatum,
  EditorialMicroLabel,
  Stage25D,
} from './Stage25D';

export const SPLIT_COMPARE_DURATION = 210; // 7.0s @ 30fps

export const SplitCompare25DSchema = z.object({
  ...parametricStageFields,
  moodPreset: parametricStageFields.moodPreset.default('high-energy'),
  layout: parametricStageFields.layout.default('split'),
  cameraStyle: parametricStageFields.cameraStyle.default('whip-pan'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-center'),
  pacing: parametricStageFields.pacing.default('snappy'),
  /** Diagonal or vertical luminous dividing blade */
  splitOrientation: z.enum(['diagonal', 'vertical']).default('diagonal'),
  /** Left side transparent PNG */
  leftAssetUrl: z.string().min(1),
  /** Right side transparent PNG */
  rightAssetUrl: z.string().min(1),
  /** Short 1-2 word title for left option */
  leftTitle: z.string().max(26).default('MANUAL'),
  /** Single crisp technical datum for left option */
  leftDatum: z.string().max(28).default('±15% ERROR'),
  /** Short 1-2 word title for right option */
  rightTitle: z.string().max(26).default('CALIBRADO'),
  /** Single crisp technical datum for right option */
  rightDatum: z.string().max(28).default('±0.01MM'),
  /** Which side expands at the climax to claim victory */
  winner: z.enum(['left', 'right', 'none']).default('right'),
  /** Short 2-word kicker revealed on winner expansion (*word* in italic serif accent) */
  winnerLabel: z.string().max(28).default('CERO *MARGEN*'),
  microLabel: z.string().default('COMPARATIVA // REAL'),
  telemetryLabel: z.string().default('SEQ 08 // SPLIT COMPARE'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.12),
});

export type SplitCompare25DProps = z.infer<typeof SplitCompare25DSchema>;

export const defaultSplitCompare25DProps: SplitCompare25DProps = {
  moodPreset: 'high-energy',
  layout: 'split',
  cameraStyle: 'whip-pan',
  lightOrigin: 'top-center',
  accentColor: '#FF2E2E',
  pacing: 'snappy',
  splitOrientation: 'diagonal',
  leftAssetUrl: './demo/torque-driver.png',
  rightAssetUrl: './demo/precision-tool.png',
  leftTitle: 'ESTIMADO',
  leftDatum: '±15% ERROR',
  rightTitle: 'CALIBRADO',
  rightDatum: '±0.01MM',
  winner: 'right',
  winnerLabel: 'CERO *MARGEN*',
  microLabel: 'COMPARATIVA // REAL',
  telemetryLabel: 'SEQ 08 // SPLIT COMPARE',
  beamIntensity: 1.12,
};

const SC_BEATS = {
  bladeSweep: 6,
  labelsIn: 24,
  winnerPush: 118,
  winnerReveal: 132,
} as const;

export function getSplitCompareSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('sc-blade-open', SC_BEATS.bladeSweep, fps, 'whoosh_whip', 0.88, 'Barrido de línea divisoria'),
    createSfxCue('sc-labels-tick', SC_BEATS.labelsIn, fps, 'callout_tick', 0.72, 'Datos comparativos ambos lados'),
    createSfxCue('sc-winner-push', SC_BEATS.winnerPush, fps, 'whoosh_whip', 0.94, 'Desplazamiento ganador'),
    createSfxCue('sc-winner-lock', SC_BEATS.winnerReveal, fps, 'impact_sub', 0.92, 'Coronación de ganador'),
  ];
}

export const SplitCompare25D: React.FC<SplitCompare25DProps> = (rawProps) => {
  const props = useMemo(
    () => SplitCompare25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, props.moodPreset);
  const t = frame / fps;

  // Blade enters from extreme left -> locks at 50% center -> surges to crown winner!
  const openP = spring({
    frame: Math.max(0, frame - SC_BEATS.bladeSweep),
    fps,
    config: springs.whipPan,
  });
  const winP =
    props.winner === 'none'
      ? 0
      : spring({
          frame: Math.max(0, frame - SC_BEATS.winnerPush),
          fps,
          config: springs.whipPan,
        });

  const targetWinSplit = props.winner === 'right' ? 24 : props.winner === 'left' ? 76 : 50;
  const splitPct = lerp(lerp(0, 50, openP), targetWinSplit, winP);

  // Diagonal slant offset in % of viewport width (0 for vertical split)
  const slantPct = props.splitOrientation === 'diagonal' ? 7.5 : 0;
  const topX = clamp(splitPct + slantPct, 0, 100);
  const botX = clamp(splitPct - slantPct, 0, 100);

  // Exact polygon clip-paths matching the luminous blade pixel-for-pixel
  const leftClip = `polygon(0% 0%, ${topX.toFixed(2)}% 0%, ${botX.toFixed(2)}% 100%, 0% 100%)`;
  const rightClip = `polygon(${topX.toFixed(2)}% 0%, 100% 0%, 100% 100%, ${botX.toFixed(2)}% 100%)`;

  // Optical rack focus & dimming for loser vs illuminated crisp focus for winner
  const leftBlur = props.winner === 'right' ? winP * 14 : 0;
  const rightBlur = props.winner === 'left' ? winP * 14 : 0;
  const leftOpacity = props.winner === 'right' ? lerp(1, 0.24, winP) : 1;
  const rightOpacity = props.winner === 'left' ? lerp(1, 0.24, winP) : 1;

  // Dynamic object centering smoothly tracks the expanding/shrinking half
  const leftCenterX = lerp(470, props.winner === 'left' ? 760 : 210, winP);
  const rightCenterX = lerp(1450, props.winner === 'right' ? 1160 : 1710, winP);
  const leftObjScale = lerp(1.0, props.winner === 'left' ? 1.18 : 0.8, winP);
  const rightObjScale = lerp(1.0, props.winner === 'right' ? 1.18 : 0.8, winP);

  const camZoom = interpolate(frame, [0, SPLIT_COMPARE_DURATION], [0.97, 1.07], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const cameraState: CameraState25D = {
    x: lerp(0, props.winner === 'right' ? 40 : props.winner === 'left' ? -40 : 0, winP),
    y: 0,
    zoom: camZoom,
    rotateZ: lerp(-0.5, props.winner === 'right' ? 0.6 : -0.6, winP),
    focusDepth: 0,
  };

  const winnerKickerP = spring({
    frame: Math.max(0, frame - SC_BEATS.winnerReveal),
    fps,
    config: springs.textReveal,
  });

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={0.34}
      particleSeed={8391}
      filterPrefix="sc25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Top-center subtle comparison micro-label */}
          <div
            style={{
              position: 'absolute',
              top: px(58),
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              opacity: interpolate(frame, [SC_BEATS.winnerPush, SC_BEATS.winnerPush + 12], [0.85, 0.35], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
            }}
          >
            <EditorialMicroLabel
              text={props.microLabel}
              enterFrame={10}
              align="center"
              accentColor={props.accentColor}
              pacing={props.pacing}
            />
          </div>

          {/* LEFT SIDE SHORT EDITORIAL SPEC (fades smoothly if left loses) */}
          <div
            style={{
              position: 'absolute',
              left: px(96),
              bottom: px(84),
              width: px(640),
              opacity: leftOpacity * openP,
              filter: leftBlur > 0.4 ? `blur(${px(leftBlur * 0.45).toFixed(1)}px)` : undefined,
            }}
          >
            <EditorialHeadline
              text={props.leftTitle}
              enterFrame={SC_BEATS.labelsIn}
              size={props.winner === 'left' && winP > 0.4 ? 76 : 60}
              accentColor={props.accentColor}
              pacing={props.pacing}
              maxWidth={640}
            />
            <EditorialMicroDatum
              text={props.leftDatum}
              enterFrame={SC_BEATS.labelsIn + 7}
              accentColor={
                props.winner === 'left' ? props.accentColor : EDITORIAL_V3.colors.inkSecondary
              }
              pacing={props.pacing}
              style={{ marginTop: px(12) }}
            />
          </div>

          {/* RIGHT SIDE SHORT EDITORIAL SPEC (fades smoothly if right loses) */}
          <div
            style={{
              position: 'absolute',
              right: px(96),
              bottom: px(84),
              width: px(640),
              textAlign: 'right',
              opacity: rightOpacity * openP,
              filter: rightBlur > 0.4 ? `blur(${px(rightBlur * 0.45).toFixed(1)}px)` : undefined,
            }}
          >
            <EditorialHeadline
              text={props.rightTitle}
              enterFrame={SC_BEATS.labelsIn + 3}
              size={props.winner === 'right' && winP > 0.4 ? 76 : 60}
              align="right"
              accentColor={props.accentColor}
              pacing={props.pacing}
              maxWidth={640}
            />
            <EditorialMicroDatum
              text={props.rightDatum}
              enterFrame={SC_BEATS.labelsIn + 10}
              align="right"
              accentColor={
                props.winner === 'right' ? props.accentColor : EDITORIAL_V3.colors.inkSecondary
              }
              pacing={props.pacing}
              style={{ marginTop: px(12) }}
            />
          </div>

          {/* WINNER CROWN KICKER floating cleanly in the expanded winning space */}
          {props.winner !== 'none' && frame >= SC_BEATS.winnerReveal - 2 && (
            <div
              style={{
                position: 'absolute',
                top: px(130),
                ...(props.winner === 'right'
                  ? { right: px(108), textAlign: 'right' }
                  : { left: px(108), textAlign: 'left' }),
                opacity: winnerKickerP,
                transform: `translate3d(0, ${px((1 - winnerKickerP) * 20)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text="GANADOR"
                enterFrame={SC_BEATS.winnerReveal}
                align={props.winner === 'right' ? 'right' : 'left'}
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(10) }}
              />
              <EditorialHeadline
                text={props.winnerLabel}
                enterFrame={SC_BEATS.winnerReveal + 2}
                size={68}
                align={props.winner === 'right' ? 'right' : 'left'}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={720}
              />
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D SPLIT STAGE */}
      <AbsoluteFill>
        {/* LEFT HALF CLIPPED DOMAIN */}
        <AbsoluteFill style={{ clipPath: leftClip, WebkitClipPath: leftClip }}>
          {/* Subtle cool slate tint for left half */}
          <AbsoluteFill
            style={{
              background:
                'radial-gradient(ellipse 68% 64% at 30% 48%, rgba(145, 178, 224, 0.08) 0%, transparent 70%)',
              opacity: leftOpacity,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: px(leftCenterX - 310),
              top: px(505 - 290 + Math.sin(t * 1.45) * 9),
              width: px(620),
              height: px(580),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: leftOpacity,
              transform: `scale(${leftObjScale.toFixed(4)}) rotateY(${(Math.sin(t * 0.7) * 4).toFixed(2)}deg)`,
              filter: `${leftBlur > 0.2 ? `blur(${px(leftBlur).toFixed(1)}px) ` : ''}drop-shadow(0 ${px(28)}px ${px(48)}px rgba(0,0,0,0.85))`,
            }}
          >
            <Img
              src={resolveAssetUrl(props.leftAssetUrl)}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>
        </AbsoluteFill>

        {/* RIGHT HALF CLIPPED DOMAIN */}
        <AbsoluteFill style={{ clipPath: rightClip, WebkitClipPath: rightClip }}>
          {/* Subtle crisp spotlight rim for right half */}
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse 68% 64% at 70% 48%, ${hexToRgba(props.accentColor, 0.11)} 0%, rgba(220, 236, 255, 0.06) 44%, transparent 72%)`,
              opacity: rightOpacity,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: px(rightCenterX - 320),
              top: px(505 - 290 + Math.cos(t * 1.38) * 9),
              width: px(640),
              height: px(580),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: rightOpacity,
              transform: `scale(${rightObjScale.toFixed(4)}) rotateY(${(Math.cos(t * 0.68) * -4).toFixed(2)}deg)`,
              filter: `${rightBlur > 0.2 ? `blur(${px(rightBlur).toFixed(1)}px) ` : ''}drop-shadow(0 ${px(28)}px ${px(48)}px rgba(0,0,0,0.85))`,
            }}
          >
            <Img
              src={resolveAssetUrl(props.rightAssetUrl)}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>
        </AbsoluteFill>

        {/* RAZOR LUMINOUS DIVIDING BLADE (sweeps with inertia between halves) */}
        <svg
          viewBox="0 0 1920 1080"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <filter id="sc-blade-glow" x="-60%" y="-20%" width="220%" height="140%">
              <feGaussianBlur stdDeviation="8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <line
            x1={(topX / 100) * 1920}
            y1={-40}
            x2={(botX / 100) * 1920}
            y2={1120}
            stroke={props.accentColor}
            strokeWidth={3.5}
            filter="url(#sc-blade-glow)"
            opacity={0.78}
          />
          <line
            x1={(topX / 100) * 1920}
            y1={-40}
            x2={(botX / 100) * 1920}
            y2={1120}
            stroke="#FFFFFF"
            strokeWidth={1.3}
            opacity={0.92}
          />
        </svg>
      </AbsoluteFill>
    </Stage25D>
  );
};
