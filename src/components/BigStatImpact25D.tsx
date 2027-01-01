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
  clamp,
  createSfxCue,
  getSpringsForPacing,
  hexToRgba,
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

export const BIG_STAT_IMPACT_DURATION = 180; // 6.0s @ 30fps

export const BigStatImpact25DSchema = z.object({
  ...parametricStageFields,
  layout: parametricStageFields.layout.default('center'),
  cameraStyle: parametricStageFields.cameraStyle.default('push-in'),
  lightOrigin: parametricStageFields.lightOrigin.default('rim-back'),
  /** Technical uppercase micro-label above the hero stat */
  microLabel: z.string().default('COSTO REAL DE REPARACIÓN'),
  /** Optional prefix before numeric value (e.g. "$", "+", "±") */
  prefix: z.string().default('$'),
  /** Numeric target value for fast odometer roll (e.g. 150, 7, 4.5, 98) */
  value: z.number().default(150),
  /** Decimal digits to render during roll and lock */
  decimals: z.number().int().min(0).max(2).default(0),
  /** Optional suffix after number (e.g. " MXN", "%", " HORAS", " INTENTOS") */
  suffix: z.string().default(' MXN'),
  /** Short italic serif accent kicker below the giant figure (wrap in *asterisks* or leave plain for full italic accent) */
  kicker: z.string().default('vs. reemplazo completo'),
  /** Optional single micro technical datum (e.g. "AHORRO · 84%") */
  microDatum: z.string().max(36).optional(),
  /** Optional transparent PNG floating in parallax depth behind/beside the stat */
  assetUrl: z.string().optional(),
  /** Animate fast numeric roll from 0 -> value (true) or slam straight in (false) */
  rollNumber: z.boolean().default(true),
  telemetryLabel: z.string().default('SEQ 04 // BIG STAT 2.5D'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.1),
});

export type BigStatImpact25DProps = z.infer<typeof BigStatImpact25DSchema>;

export const defaultBigStatImpact25DProps: BigStatImpact25DProps = {
  moodPreset: 'industrial-tech',
  layout: 'center',
  cameraStyle: 'push-in',
  lightOrigin: 'rim-back',
  accentColor: '#FF2E2E',
  pacing: 'snappy',
  microLabel: 'COSTO REAL DE REPARACIÓN',
  prefix: '$',
  value: 150,
  decimals: 0,
  suffix: ' MXN',
  kicker: 'vs. pieza completa',
  microDatum: 'AHORRO · 84%',
  assetUrl: './demo/torque-driver.png',
  rollNumber: true,
  telemetryLabel: 'SEQ 04 // BIG STAT 2.5D',
  beamIntensity: 1.12,
};

const STAT_BEATS = {
  labelIn: 4,
  rollStart: 8,
  impactLock: 34,
  kickerIn: 38,
  datumIn: 52,
} as const;

export function getBigStatImpactSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('bs-roll-start', STAT_BEATS.rollStart, fps, 'stat_roll', 0.72, 'Rodillo numérico rápido'),
    createSfxCue('bs-impact-lock', STAT_BEATS.impactLock, fps, 'impact_sub', 0.96, 'Golpe de cifra protagonista'),
    createSfxCue('bs-kicker-tick', STAT_BEATS.kickerIn, fps, 'callout_tick', 0.68, 'Remate editorial cursiva'),
  ];
}

function formatNumber(val: number, decimals: number): string {
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const BigStatImpact25D: React.FC<BigStatImpact25DProps> = (rawProps) => {
  const props = useMemo(() => BigStatImpact25DSchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing);

  const t = frame / fps;

  // Living camera push-in with subtle impact impulse on lock
  const lockBump = spring({
    frame: Math.max(0, frame - STAT_BEATS.impactLock),
    fps,
    config: { damping: 14, stiffness: 160, mass: 0.75 },
  });
  const baseZoom = interpolate(frame, [0, BIG_STAT_IMPACT_DURATION], [0.94, 1.09], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const punchZoom = Math.sin(clamp((frame - STAT_BEATS.impactLock) / 14, 0, 1) * Math.PI) * 0.032;

  const camX =
    props.layout === 'left'
      ? interpolate(frame, [0, BIG_STAT_IMPACT_DURATION], [-32, 18])
      : props.layout === 'right'
        ? interpolate(frame, [0, BIG_STAT_IMPACT_DURATION], [32, -18])
        : 0;
  const camY =
    props.layout === 'diagonal'
      ? interpolate(frame, [0, BIG_STAT_IMPACT_DURATION], [24, -22])
      : 0;

  const cameraState: CameraState25D = {
    x: camX,
    y: camY,
    zoom: baseZoom + punchZoom,
    rotateZ: props.layout === 'diagonal' ? -1.1 : 0,
    focusDepth: 0,
  };

  // Hero stat slam-in spring & rapid numeric odometer roll
  const numEnter = spring({
    frame: Math.max(0, frame - STAT_BEATS.rollStart),
    fps,
    config: springs.whipPan,
  });

  const rollEnd =
    props.pacing === 'snappy'
      ? STAT_BEATS.impactLock - 2
      : props.pacing === 'dramatic'
        ? STAT_BEATS.impactLock + 12
        : STAT_BEATS.impactLock;

  const rollProgress = props.rollNumber
    ? interpolate(frame, [STAT_BEATS.rollStart, rollEnd], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      })
    : 1;

  const displayVal = props.value * rollProgress;
  const formattedNumber = `${props.prefix}${formatNumber(displayVal, props.decimals)}`;

  // Kinetic shockwave ring & 1px horizontal divider on stat lock
  const ringProg = interpolate(
    frame,
    [STAT_BEATS.impactLock, STAT_BEATS.impactLock + 36],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const lineDraw = spring({
    frame: Math.max(0, frame - STAT_BEATS.impactLock),
    fps,
    config: springs.lineDraw,
  });
  const kickerIn = spring({
    frame: Math.max(0, frame - STAT_BEATS.kickerIn),
    fps,
    config: springs.textReveal,
  });

  // Parametric layout alignment for the giant stat vs optional floating PNG
  const statAlign: 'left' | 'center' | 'right' =
    props.layout === 'left' || props.layout === 'split'
      ? 'left'
      : props.layout === 'right'
        ? 'right'
        : 'center';

  const statContainerStyle: React.CSSProperties =
    statAlign === 'left'
      ? { left: px(124), right: px(680), alignItems: 'flex-start', textAlign: 'left' }
      : statAlign === 'right'
        ? { left: px(680), right: px(124), alignItems: 'flex-end', textAlign: 'right' }
        : { left: px(120), right: px(120), alignItems: 'center', textAlign: 'center' };

  // Dynamic font size slightly adapts if string is long (e.g. "$12,500")
  const totalChars = formattedNumber.length + props.suffix.length;
  const heroFontSize = totalChars > 9 ? 164 : totalChars > 6 ? 196 : 232;

  // Optional PNG world placement with parallax depth
  const assetWorldPos = useMemo(() => {
    if (statAlign === 'left') return { x: 1450, y: 540, w: 660, h: 560, blur: 0, opacity: 0.94 };
    if (statAlign === 'right') return { x: 470, y: 540, w: 660, h: 560, blur: 0, opacity: 0.94 };
    // Center layout: PNG floats majestically behind the giant numeral in deep atmospheric bokeh
    return { x: 960, y: 550, w: 860, h: 680, blur: 6.5, opacity: 0.34 };
  }, [statAlign]);

  const assetEnter = spring({
    frame: Math.max(0, frame - 2),
    fps,
    config: springs.cameraGlide,
  });

  // Format kicker so even plain text renders in signature italic serif accent
  const kickerText = props.kicker.includes('*') ? props.kicker : `*${props.kicker}*`;

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={0.48}
      halftoneOpacity={0.14}
      particleSeed={8812}
      filterPrefix="bs25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Giant Protagonist Stat Composition — ZERO boxes, ZERO cards, ZERO paragraphs */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              ...statContainerStyle,
            }}
          >
            <EditorialMicroLabel
              text={props.microLabel}
              enterFrame={STAT_BEATS.labelIn}
              align={statAlign}
              accentColor={props.accentColor}
              pacing={props.pacing}
              style={{ marginBottom: px(22) }}
            />

            {/* Giant Hero Figure */}
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent:
                  statAlign === 'center'
                    ? 'center'
                    : statAlign === 'right'
                      ? 'flex-end'
                      : 'flex-start',
                gap: px(14),
                opacity: numEnter,
                transform: `scale(${(1.22 - numEnter * 0.22 + (1 - lockBump) * 0.03).toFixed(4)}) translate3d(0, ${px((1 - numEnter) * 32)}px, 0)`,
                filter:
                  numEnter < 0.96
                    ? `blur(${px((1 - numEnter) * 14).toFixed(2)}px)`
                    : undefined,
              }}
            >
              <span
                style={{
                  fontFamily: EDITORIAL_V3.fonts.sans,
                  fontWeight: 900,
                  fontSize: px(heroFontSize),
                  lineHeight: 0.94,
                  letterSpacing: '-0.048em',
                  fontVariantNumeric: 'tabular-nums',
                  color: EDITORIAL_V3.colors.inkPrimary,
                  textShadow: `0 ${px(16)}px ${px(56)}px rgba(0, 0, 0, 0.9), 0 0 ${px(42)}px ${hexToRgba(props.accentColor, 0.16)}`,
                }}
              >
                {formattedNumber}
              </span>

              {props.suffix && (
                <span
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.sans,
                    fontWeight: 700,
                    fontSize: px(heroFontSize * 0.34),
                    letterSpacing: '0.06em',
                    color: EDITORIAL_V3.colors.inkSecondary,
                    textTransform: 'uppercase',
                    textShadow: `0 ${px(8)}px ${px(28)}px rgba(0, 0, 0, 0.9)`,
                  }}
                >
                  {props.suffix.trim()}
                </span>
              )}
            </div>

            {/* 1px Precision Impact Hairline */}
            <div
              style={{
                marginTop: px(24),
                marginBottom: px(22),
                width: px(statAlign === 'center' ? 320 * lineDraw : 240 * lineDraw),
                height: Math.max(1, px(1.2)),
                background:
                  statAlign === 'center'
                    ? `linear-gradient(90deg, transparent, ${props.accentColor}, transparent)`
                    : statAlign === 'right'
                      ? `linear-gradient(90deg, transparent, ${props.accentColor})`
                      : `linear-gradient(90deg, ${props.accentColor}, transparent)`,
              }}
            />

            {/* Italic Serif Accent Kicker */}
            <div
              style={{
                opacity: kickerIn,
                transform: `translate3d(0, ${px((1 - kickerIn) * 18)}px, 0)`,
              }}
            >
              <EditorialHeadline
                text={kickerText}
                enterFrame={STAT_BEATS.kickerIn}
                size={56}
                align={statAlign}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={980}
              />
            </div>

            {/* Optional Single Technical Micro-Datum */}
            {props.microDatum && (
              <EditorialMicroDatum
                text={props.microDatum}
                enterFrame={STAT_BEATS.datumIn}
                align={statAlign}
                accentColor={EDITORIAL_V3.colors.inkSecondary}
                pacing={props.pacing}
                style={{ marginTop: px(20) }}
              />
            )}
          </div>
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER: Kinetic Shockwave Ring + Optional Parallax PNG */}
      <AbsoluteFill>
        {/* Subtle 1px kinetic shockwave expanding behind stat on lock */}
        {ringProg > 0 && ringProg < 1 && (
          <svg
            viewBox="0 0 1920 1080"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            <g opacity={(1 - ringProg) * 0.55}>
              <circle
                cx={statAlign === 'left' ? 540 : statAlign === 'right' ? 1380 : 960}
                cy={530}
                r={120 + ringProg * 480}
                fill="none"
                stroke={props.accentColor}
                strokeWidth={1.2}
              />
              <circle
                cx={statAlign === 'left' ? 540 : statAlign === 'right' ? 1380 : 960}
                cy={530}
                r={60 + ringProg * 320}
                fill="none"
                stroke={EDITORIAL_V3.colors.hairline}
                strokeWidth={1}
              />
            </g>
          </svg>
        )}

        {/* Optional Floating Transparent PNG in Depth Parallax */}
        {props.assetUrl && (
          <div
            style={{
              position: 'absolute',
              left: px(assetWorldPos.x - assetWorldPos.w / 2),
              top: px(assetWorldPos.y - assetWorldPos.h / 2 + Math.sin(t * 1.2) * 11),
              width: px(assetWorldPos.w),
              height: px(assetWorldPos.h),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: assetEnter * assetWorldPos.opacity,
              transform: `scale(${(0.9 + assetEnter * 0.1).toFixed(4)}) rotate(${(Math.sin(t * 0.55) * 3.5).toFixed(2)}deg)`,
              filter: `${assetWorldPos.blur > 0 ? `blur(${px(assetWorldPos.blur).toFixed(1)}px) ` : ''}drop-shadow(0 ${px(28)}px ${px(48)}px rgba(0,0,0,0.8))`,
            }}
          >
            <Img
              src={resolveAssetUrl(props.assetUrl)}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>
        )}
      </AbsoluteFill>
    </Stage25D>
  );
};
