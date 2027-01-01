import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { z } from 'zod';
import {
  EDITORIAL_V3,
  SfxCue,
  createSfxCue,
  getSpringsForPacing,
  hexToRgba,
  lerp,
  parametricStageFields,
  useEditorialScale,
} from '../theme/editorialV3';
import {
  CameraState25D,
  EditorialHeadline,
  EditorialMicroDatum,
  EditorialMicroLabel,
  Stage25D,
} from './Stage25D';

export const CHAPTER_REVEAL_DURATION = 120; // 4.0s @ 30fps

export const ChapterReveal25DSchema = z.object({
  ...parametricStageFields,
  moodPreset: parametricStageFields.moodPreset.default('editorial-doc'),
  layout: parametricStageFields.layout.default('center'),
  cameraStyle: parametricStageFields.cameraStyle.default('push-in'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-left'),
  accentColor: parametricStageFields.accentColor.default('#E05A3F'),
  pacing: parametricStageFields.pacing.default('dramatic'),
  /** Giant monumental background chapter numeral (e.g. "01", "02", "03") */
  chapterNumber: z.string().max(4).default('02'),
  /** Uppercase micro-label above title */
  microLabel: z.string().default('ACTO II // EN CAMPO'),
  /** Short punchy act title (*word* renders in Italic Serif accent) */
  headline: z.string().default('EL PUNTO DE *QUIEBRE*'),
  /** Optional single micro tag below hairline */
  microDatum: z.string().max(30).optional(),
  telemetryLabel: z.string().default('SEQ 12 // CHAPTER REVEAL'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.18),
});

export type ChapterReveal25DProps = z.infer<typeof ChapterReveal25DSchema>;

export const defaultChapterReveal25DProps: ChapterReveal25DProps = {
  moodPreset: 'editorial-doc',
  layout: 'center',
  cameraStyle: 'push-in',
  lightOrigin: 'top-left',
  accentColor: '#E05A3F',
  pacing: 'dramatic',
  chapterNumber: '02',
  microLabel: 'ACTO II // EN CAMPO',
  headline: 'EL PUNTO DE *QUIEBRE*',
  microDatum: 'PARTE 02 / 03',
  telemetryLabel: 'SEQ 12 // CHAPTER REVEAL',
  beamIntensity: 1.18,
};

export function getChapterRevealSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('cr-light-sweep', 2, fps, 'light_sweep', 0.9, 'Barrido rápido de haz volumétrico'),
    createSfxCue('cr-title-impact', 14, fps, 'impact_sub', 0.96, 'Golpe editorial de apertura de acto'),
    createSfxCue('cr-dry-out', 100, fps, 'whoosh_soft', 0.72, 'Cierre seco hacia siguiente escena'),
  ];
}

export const ChapterReveal25D: React.FC<ChapterReveal25DProps> = (rawProps) => {
  const props = useMemo(
    () => ChapterReveal25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, props.moodPreset);

  // Fast opening volumetric sweep (0..28f)
  const sweepProg = interpolate(frame, [0, 28], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  // Heavy parallax entrance for giant background numeral vs crisp foreground title
  const numEnter = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: springs.cameraGlide,
  });
  const titleEnter = spring({
    frame: Math.max(0, frame - 12),
    fps,
    config: springs.whipPan,
  });
  const ruleDraw = spring({
    frame: Math.max(0, frame - 20),
    fps,
    config: springs.lineDraw,
  });

  // Clean dry cinema extinguish at end (98..118f) so editors can cut sharply into next B-roll
  const dryExit = interpolate(frame, [98, 118], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.cubic),
  });

  // Living camera push-in with opposite parallax feel
  const camZoom = interpolate(frame, [0, CHAPTER_REVEAL_DURATION], [0.95, 1.12], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const alignMode: 'left' | 'center' | 'right' =
    props.layout === 'left' ? 'left' : props.layout === 'right' ? 'right' : 'center';

  const cameraState: CameraState25D = {
    x: interpolate(frame, [0, CHAPTER_REVEAL_DURATION], [-24, 24]),
    y: 0,
    zoom: camZoom,
    rotateZ: lerp(-0.55, 0.35, frame / CHAPTER_REVEAL_DURATION),
    focusDepth: 0,
  };

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity * dryExit}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      halftoneOpacity={0.14 * dryExit}
      redAtmosphere={0.44 * dryExit}
      particleSeed={2099}
      filterPrefix="cr25d"
      hudOverlay={
        <AbsoluteFill style={{ opacity: dryExit }}>
          {/* Foreground Mixed Editorial Title floating with opposite parallax depth */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              padding: `0 ${px(130)}px`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems:
                alignMode === 'center'
                  ? 'center'
                  : alignMode === 'right'
                    ? 'flex-end'
                    : 'flex-start',
              textAlign: alignMode,
              transform: `translate3d(${px(interpolate(frame, [0, CHAPTER_REVEAL_DURATION], [18, -18]))}px, 0, 0)`,
            }}
          >
            <EditorialMicroLabel
              text={props.microLabel}
              enterFrame={10}
              align={alignMode}
              accentColor={props.accentColor}
              pacing={props.pacing}
              style={{ marginBottom: px(20) }}
            />

            <EditorialHeadline
              text={props.headline}
              enterFrame={14}
              size={104}
              align={alignMode}
              accentColor={props.accentColor}
              pacing={props.pacing}
              maxWidth={1400}
            />

            {/* Surgical 1px accent hairline */}
            <div
              style={{
                marginTop: px(30),
                marginBottom: px(22),
                width: px(280 * ruleDraw),
                height: Math.max(1, px(1.3)),
                background:
                  alignMode === 'center'
                    ? `linear-gradient(90deg, transparent, ${props.accentColor}, transparent)`
                    : alignMode === 'right'
                      ? `linear-gradient(90deg, transparent, ${props.accentColor})`
                      : `linear-gradient(90deg, ${props.accentColor}, transparent)`,
              }}
            />

            {props.microDatum && (
              <EditorialMicroDatum
                text={props.microDatum}
                enterFrame={26}
                align={alignMode}
                accentColor={EDITORIAL_V3.colors.inkSecondary}
                pacing={props.pacing}
              />
            )}
          </div>
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER: Fast Sweeping Volumetric Shaft + Giant Halftone/Outline Numeral */}
      <AbsoluteFill style={{ opacity: dryExit }}>
        {/* Fast Opening Volumetric Light Shaft Sweeping Across the Frame */}
        <div
          style={{
            position: 'absolute',
            top: px(-260),
            left: `${lerp(-30, 125, sweepProg)}%`,
            width: px(560),
            height: px(1600),
            transformOrigin: '50% 0%',
            transform: 'translateX(-50%) rotate(16deg)',
            background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(props.accentColor, 0.22)} 35%, rgba(255, 244, 228, 0.44) 50%, ${hexToRgba(props.accentColor, 0.18)} 65%, transparent 100%)`,
            opacity: Math.sin(sweepProg * Math.PI) * 0.95,
            filter: `blur(${px(24)}px)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />

        {/* Monumental Giant Background Chapter Numeral (Outline + Halftone Texture in Deep Parallax) */}
        <svg
          viewBox="0 0 1920 1080"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            overflow: 'visible',
            pointerEvents: 'none',
            opacity: numEnter * 0.85,
            transform: `translate3d(${px(interpolate(frame, [0, CHAPTER_REVEAL_DURATION], [-32, 32]))}px, ${px((1 - numEnter) * 70)}px, 0) scale(${(1.16 - numEnter * 0.16).toFixed(4)})`,
          }}
        >
          <defs>
            <pattern
              id="cr-halftone-num"
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="6" cy="6" r="2.2" fill={hexToRgba(props.accentColor, 0.24)} />
            </pattern>
            <linearGradient id="cr-outline-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(255, 242, 224, 0.26)" />
              <stop offset="55%" stopColor={hexToRgba(props.accentColor, 0.32)} />
              <stop offset="100%" stopColor="rgba(255, 242, 224, 0.04)" />
            </linearGradient>
          </defs>

          <text
            x={alignMode === 'left' ? 420 : alignMode === 'right' ? 1500 : 960}
            y={740}
            textAnchor="middle"
            fontFamily="Inter, sans-serif"
            fontWeight="900"
            fontSize="660"
            letterSpacing="-30"
            fill="url(#cr-halftone-num)"
            stroke="url(#cr-outline-grad)"
            strokeWidth="2.2"
          >
            {props.chapterNumber}
          </text>
        </svg>

        {/* Subtle warm bloom behind title center */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: px(980),
            height: px(420),
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(ellipse at 50% 50%, ${hexToRgba(props.accentColor, 0.14)} 0%, transparent 70%)`,
            opacity: titleEnter,
            filter: `blur(${px(44)}px)`,
            mixBlendMode: 'screen',
          }}
        />
      </AbsoluteFill>
    </Stage25D>
  );
};
