import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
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

export const TIME_PASSAGE_DURATION = 180; // 6.0s @ 30fps

export const MoodShiftSchema = z.enum([
  'dawn-to-dusk',
  'dusk-to-night',
  'cool-to-warm',
  'warm-to-cool',
]);
export type MoodShift = z.infer<typeof MoodShiftSchema>;

export const TimePassage25DSchema = z.object({
  ...parametricStageFields,
  layout: parametricStageFields.layout.default('split'),
  cameraStyle: parametricStageFields.cameraStyle.default('push-in'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-left'),
  /** Transparent PNG hero object (e.g. chronograph, project piece, field gear) */
  assetUrl: z.string().min(1),
  /** Micro technical label */
  microLabel: z.string().default('SALTO TEMPORAL // JORNADA REAL'),
  /** Starting time (HH:MM interpolates smoothly, or arbitrary label like "DÍA 01") */
  fromTime: z.string().default('06:00'),
  /** Ending time (HH:MM interpolates smoothly, or arbitrary label like "DÍA 04") */
  toTime: z.string().default('18:30'),
  /** Short editorial jump headline (*word* in italic serif accent, max 3-4 words) */
  elapsedHeadline: z.string().default('12 HORAS *DESPUÉS*'),
  /** Optional single micro technical tag (e.g. "LUZ NATURAL · +14°C") */
  microDatum: z.string().max(36).optional(),
  /** Atmospheric lighting & color-temperature transition curve */
  moodShift: MoodShiftSchema.default('dawn-to-dusk'),
  telemetryLabel: z.string().default('SEQ 05 // TIME PASSAGE 2.5D'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.05),
});

export type TimePassage25DProps = z.infer<typeof TimePassage25DSchema>;

export const defaultTimePassage25DProps: TimePassage25DProps = {
  layout: 'split',
  cameraStyle: 'push-in',
  lightOrigin: 'top-left',
  accentColor: '#FF2E2E',
  pacing: 'editorial',
  assetUrl: './demo/chronograph.png',
  microLabel: 'SALTO TEMPORAL // JORNADA REAL',
  fromTime: '06:00',
  toTime: '18:30',
  elapsedHeadline: '12 HORAS *DESPUÉS*',
  microDatum: '06:00 → 18:30',
  moodShift: 'dawn-to-dusk',
  telemetryLabel: 'SEQ 05 // TIME PASSAGE 2.5D',
  beamIntensity: 1.08,
};

const TIME_BEATS = {
  sweepStart: 22,
  sweepEnd: 112,
  lockFrame: 114,
} as const;

export function getTimePassageSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('tp-open-focus', 4, fps, 'rack_focus', 0.58, 'Entrada atmosférica inicial'),
    createSfxCue('tp-light-sweep', TIME_BEATS.sweepStart, fps, 'light_sweep', 0.85, 'Barrido de luz y salto temporal'),
    createSfxCue('tp-time-lock', TIME_BEATS.lockFrame, fps, 'shutter_click', 0.82, 'Cierre exacto en hora destino'),
  ];
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

function mixRgb(a: RGB, b: RGB, t: number, alpha: number): string {
  const r = Math.round(lerp(a.r, b.r, t));
  const g = Math.round(lerp(a.g, b.g, t));
  const bl = Math.round(lerp(a.b, b.b, t));
  return `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(3)})`;
}

function getMoodPalettes(mood: MoodShift): {
  startTop: RGB;
  startBottom: RGB;
  endTop: RGB;
  endBottom: RGB;
} {
  switch (mood) {
    case 'dusk-to-night':
      return {
        startTop: { r: 226, g: 120, b: 58 },
        startBottom: { r: 120, g: 50, b: 42 },
        endTop: { r: 36, g: 68, b: 128 },
        endBottom: { r: 14, g: 24, b: 48 },
      };
    case 'warm-to-cool':
      return {
        startTop: { r: 235, g: 148, b: 72 },
        startBottom: { r: 145, g: 76, b: 36 },
        endTop: { r: 78, g: 148, b: 224 },
        endBottom: { r: 32, g: 64, b: 112 },
      };
    case 'cool-to-warm':
    case 'dawn-to-dusk':
    default:
      return {
        startTop: { r: 74, g: 136, b: 218 },
        startBottom: { r: 28, g: 58, b: 108 },
        endTop: { r: 238, g: 134, b: 58 },
        endBottom: { r: 158, g: 52, b: 44 },
      };
  }
}

function parseClockMinutes(str: string): number | null {
  const m = str.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function formatClockMinutes(totalMin: number): string {
  const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const hh = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export const TimePassage25D: React.FC<TimePassage25DProps> = (rawProps) => {
  const props = useMemo(() => TimePassage25DSchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing);

  const t = frame / fps;

  // Master atmospheric time-lapse progression (0 -> 1)
  const timeProg = interpolate(frame, [TIME_BEATS.sweepStart, TIME_BEATS.sweepEnd], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  // Living camera movement (never frozen)
  const isReversed = props.layout === 'right';
  const camX = interpolate(
    frame,
    [0, TIME_PASSAGE_DURATION],
    isReversed ? [42, -46] : [-42, 46]
  );
  const camY =
    props.cameraStyle === 'vertical-glide'
      ? interpolate(frame, [0, TIME_PASSAGE_DURATION], [28, -28])
      : interpolate(frame, [0, TIME_PASSAGE_DURATION], [12, -10]);
  const camZoom = interpolate(frame, [0, TIME_PASSAGE_DURATION], [0.96, 1.1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const cameraState: CameraState25D = {
    x: camX,
    y: camY,
    zoom: camZoom,
    rotateZ: lerp(-0.9, 0.9, timeProg) * (isReversed ? -1 : 1),
    focusDepth: 0,
  };

  // Atmospheric color-temperature wash shifting dawn -> dusk (or selected mood)
  const mood = getMoodPalettes(props.moodShift);
  const atmosphereWash = {
    topColor: mixRgb(mood.startTop, mood.endTop, timeProg, 0.24),
    bottomColor: mixRgb(mood.startBottom, mood.endBottom, timeProg, 0.14),
    opacity: 0.92,
  };

  // Smooth clock counter interpolation if HH:MM format, else clean cross-cut
  const fromMin = parseClockMinutes(props.fromTime);
  const toMin = parseClockMinutes(props.toTime);
  const liveClockLabel =
    fromMin !== null && toMin !== null
      ? formatClockMinutes(lerp(fromMin, toMin >= fromMin ? toMin : toMin + 1440, timeProg))
      : timeProg < 0.5
        ? props.fromTime
        : props.toTime;

  // Kinetic volumetric light sweep traveling across the object
  const sweepXPercent = isReversed ? lerp(115, -15, timeProg) : lerp(-15, 115, timeProg);
  const sweepAngle = isReversed ? lerp(-24, 24, timeProg) : lerp(24, -24, timeProg);

  const heroEnter = spring({ frame, fps, config: springs.cameraGlide });
  const lockSpring = spring({
    frame: Math.max(0, frame - TIME_BEATS.lockFrame),
    fps,
    config: springs.microLock,
  });

  // Parametric object vs text positioning
  const isCentered = props.layout === 'center';
  const heroPos = isCentered
    ? { x: 960, y: 470, w: 520, h: 520 }
    : isReversed
      ? { x: 1320, y: 515, w: 590, h: 590 }
      : { x: 600, y: 515, w: 590, h: 590 };

  const textPos: React.CSSProperties = isCentered
    ? {
        left: px(160),
        right: px(160),
        bottom: px(168),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
      }
    : isReversed
      ? { left: px(124), top: px(320), width: px(780), textAlign: 'left' }
      : { left: px(990), top: px(320), width: px(790), textAlign: 'left' };

  const textAlign: 'left' | 'center' = isCentered ? 'center' : 'left';

  // Horizontal precision chronometer tick strip scrolling along bottom
  const tickCount = 48;
  const rulerShiftPx = -timeProg * 640;

  return (
    <Stage25D
      camera={cameraState}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity * 0.72}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      atmosphereWash={atmosphereWash}
      redAtmosphere={lerp(0.18, 0.52, timeProg)}
      particleSeed={5492}
      filterPrefix="tp25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Editorial Time Counter & Short Jump Headline — ZERO paragraphs, ZERO boxes */}
          <div style={{ position: 'absolute', ...textPos }}>
            <EditorialMicroLabel
              text={props.microLabel}
              enterFrame={4}
              align={textAlign}
              accentColor={props.accentColor}
              pacing={props.pacing}
              style={{ marginBottom: px(16) }}
            />

            {/* Crisp Rolling Mono Time Readout */}
            <div
              style={{
                fontFamily: EDITORIAL_V3.fonts.mono,
                fontSize: px(isCentered ? 88 : 112),
                fontWeight: 500,
                letterSpacing: '-0.03em',
                lineHeight: 0.96,
                fontVariantNumeric: 'tabular-nums',
                color: EDITORIAL_V3.colors.inkPrimary,
                textShadow: `0 ${px(10)}px ${px(38)}px rgba(0, 0, 0, 0.9), 0 0 ${px(28)}px ${mixRgb(mood.startTop, mood.endTop, timeProg, 0.36)}`,
                transform: `scale(${(1 + (1 - lockSpring) * (frame >= TIME_BEATS.lockFrame ? 0.035 : 0)).toFixed(4)})`,
                marginBottom: px(18),
              }}
            >
              {liveClockLabel}
            </div>

            <EditorialHeadline
              text={props.elapsedHeadline}
              enterFrame={TIME_BEATS.sweepStart + 18}
              size={isCentered ? 68 : 74}
              align={textAlign}
              accentColor={props.accentColor}
              pacing={props.pacing}
              maxWidth={820}
            />

            {props.microDatum && (
              <EditorialMicroDatum
                text={props.microDatum}
                enterFrame={TIME_BEATS.lockFrame}
                align={textAlign}
                accentColor={EDITORIAL_V3.colors.inkSecondary}
                pacing={props.pacing}
                style={{ marginTop: px(18) }}
              />
            )}
          </div>

          {/* Minimal 1px Precision Chronometer Ruler along bottom */}
          <div
            style={{
              position: 'absolute',
              left: px(160),
              right: px(160),
              bottom: px(68),
              height: px(40),
              overflow: 'hidden',
              maskImage:
                'linear-gradient(90deg, transparent 0%, black 14%, black 86%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, black 14%, black 86%, transparent 100%)',
            }}
          >
            {/* Base 1px axis */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: px(14),
                height: Math.max(1, px(1)),
                backgroundColor: EDITORIAL_V3.colors.hairlineFaint,
              }}
            />

            {/* Scrolling precision tick marks */}
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: px(14),
                display: 'flex',
                alignItems: 'flex-end',
                gap: px(32),
                transform: `translate3d(${px(rulerShiftPx)}px, 0, 0)`,
              }}
            >
              {Array.from({ length: tickCount }, (_, i) => {
                const isMajor = i % 4 === 0;
                return (
                  <div
                    key={i}
                    style={{
                      width: Math.max(1, px(1)),
                      height: px(isMajor ? 18 : 9),
                      backgroundColor: isMajor
                        ? EDITORIAL_V3.colors.hairline
                        : EDITORIAL_V3.colors.hairlineFaint,
                      flexShrink: 0,
                    }}
                  />
                );
              })}
            </div>

            {/* Center Crimson Playhead Needle */}
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: px(8),
                width: Math.max(1.5, px(1.5)),
                height: px(28),
                backgroundColor: props.accentColor,
                boxShadow: `0 0 ${px(12)}px ${hexToRgba(props.accentColor, 0.7)}`,
                transform: 'translateX(-50%)',
              }}
            />
          </div>
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER: Kinetic Volumetric Light Sweep + Hero PNG */}
      <AbsoluteFill>
        {/* Dynamic Kinetic Light Beam Sweeping Across the Object */}
        <div
          style={{
            position: 'absolute',
            top: px(-240),
            left: `${sweepXPercent}%`,
            width: px(780),
            height: px(1480),
            transformOrigin: '50% 0%',
            transform: `translateX(-50%) rotate(${sweepAngle.toFixed(2)}deg)`,
            background: `linear-gradient(90deg, transparent 0%, ${mixRgb(mood.startTop, mood.endTop, timeProg, 0.14)} 38%, rgba(255, 248, 236, 0.24) 50%, ${mixRgb(mood.startTop, mood.endTop, timeProg, 0.14)} 62%, transparent 100%)`,
            filter: `blur(${px(28)}px)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />

        {/* Atmospheric Halo Behind Hero Object shifting Color Temperature */}
        <div
          style={{
            position: 'absolute',
            left: px(heroPos.x - 360),
            top: px(heroPos.y - 310),
            width: px(720),
            height: px(620),
            borderRadius: '50%',
            background: `radial-gradient(ellipse at 50% 50%, ${mixRgb(mood.startTop, mood.endTop, timeProg, 0.26)} 0%, ${mixRgb(mood.startBottom, mood.endBottom, timeProg, 0.08)} 46%, transparent 74%)`,
            filter: `blur(${px(42)}px)`,
            mixBlendMode: 'screen',
            opacity: heroEnter,
          }}
        />

        {/* Ground Shadow shifting direction opposite the moving light source */}
        <div
          style={{
            position: 'absolute',
            left: px(heroPos.x - 210 + lerp(55, -55, timeProg) * (isReversed ? -1 : 1)),
            top: px(heroPos.y + heroPos.h * 0.48),
            width: px(420),
            height: px(62),
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.72) 0%, transparent 74%)',
            opacity: heroEnter * 0.85,
            filter: `blur(${px(18)}px)`,
          }}
        />

        {/* Hero Transparent PNG Rotating Subtly with the Passing Light */}
        <div
          style={{
            position: 'absolute',
            left: px(heroPos.x - heroPos.w / 2),
            top: px(heroPos.y - heroPos.h / 2 + Math.sin(t * 1.4) * 9),
            width: px(heroPos.w),
            height: px(heroPos.h),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: heroEnter,
            transform: `scale(${(0.92 + heroEnter * 0.08).toFixed(4)}) rotateY(${lerp(-14, 14, timeProg).toFixed(2)}deg) rotateZ(${lerp(-3, 3, timeProg).toFixed(2)}deg)`,
            filter: `drop-shadow(${px(lerp(22, -22, timeProg)).toFixed(1)}px ${px(28)}px ${px(44)}px rgba(0,0,0,0.82))`,
          }}
        >
          <Img
            src={resolveAssetUrl(props.assetUrl)}
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        </div>
      </AbsoluteFill>
    </Stage25D>
  );
};
