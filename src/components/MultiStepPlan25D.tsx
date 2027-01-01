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

export const MULTI_STEP_PLAN_DURATION = 270; // 9.0s @ 30fps

export const PlanStepSchema = z.object({
  id: z.string(),
  /** Station number display ("01", "02", "03") */
  number: z.string().default('01'),
  /** Transparent PNG real object for this step */
  assetUrl: z.string().min(1),
  /** Punchy 2-3 word title (*word* in italic serif accent, ZERO paragraphs) */
  title: z.string().max(34),
  /** Optional single micro technical datum (e.g. "±0.01MM", "3.5 NM", "PASO 01") */
  microDatum: z.string().max(28).optional(),
});

export type PlanStep = z.infer<typeof PlanStepSchema>;

export const MultiStepPlan25DSchema = z.object({
  ...parametricStageFields,
  layout: parametricStageFields.layout.default('diagonal'),
  cameraStyle: parametricStageFields.cameraStyle.default('vertical-glide'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-right'),
  /** Flip horizontal direction of the diagonal journey */
  mirror: z.boolean().default(false),
  /** Micro header for opening pulse */
  categoryLabel: z.string().default('ESTRATEGIA // 03 PASOS'),
  /** Opening title (*word* in italic serif accent) */
  headline: z.string().default('EL PLAN *EXACTO*'),
  /** Exactly 3 spatial stations along the 2.5D camera path */
  steps: z.tuple([PlanStepSchema, PlanStepSchema, PlanStepSchema]),
  telemetryLabel: z.string().default('SEQ 06 // MULTI-STEP 2.5D'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.02),
});

export type MultiStepPlan25DProps = z.infer<typeof MultiStepPlan25DSchema>;

export const defaultMultiStepPlan25DProps: MultiStepPlan25DProps = {
  moodPreset: 'industrial-tech',
  layout: 'diagonal',
  cameraStyle: 'vertical-glide',
  lightOrigin: 'top-right',
  accentColor: '#FF2E2E',
  pacing: 'editorial',
  mirror: false,
  categoryLabel: 'ESTRATEGIA // 03 PASOS',
  headline: 'EL PLAN *EXACTO*',
  telemetryLabel: 'SEQ 06 // MULTI-STEP 2.5D',
  beamIntensity: 1.02,
  steps: [
    {
      id: 'step-1',
      number: '01',
      assetUrl: './demo/mechanical-bearing.png',
      title: 'DETECTAR *FALLA*',
      microDatum: 'PASO 01 · REVISIÓN',
    },
    {
      id: 'step-2',
      number: '02',
      assetUrl: './demo/precision-tool.png',
      title: 'MEDIR *MARGEN*',
      microDatum: 'PASO 02 · ±0.01MM',
    },
    {
      id: 'step-3',
      number: '03',
      assetUrl: './demo/torque-driver.png',
      title: 'FIJAR *TORQUE*',
      microDatum: 'PASO 03 · 3.5 NM',
    },
  ],
};

const PLAN_BEATS = {
  s1Enter: 16,
  travel12: 96,
  s2Lock: 108,
  travel23: 176,
  s3Lock: 188,
} as const;

export function getMultiStepPlanSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ms-s1-lock', PLAN_BEATS.s1Enter, fps, 'step_lock', 0.78, 'Estación 01 revelada'),
    createSfxCue('ms-glide-12', PLAN_BEATS.travel12, fps, 'whoosh_whip', 0.86, 'Viaje 2.5D a Estación 02'),
    createSfxCue('ms-s2-lock', PLAN_BEATS.s2Lock, fps, 'step_lock', 0.82, 'Estación 02 revelada'),
    createSfxCue('ms-glide-23', PLAN_BEATS.travel23, fps, 'whoosh_whip', 0.88, 'Viaje 2.5D a Estación 03'),
    createSfxCue('ms-s3-lock', PLAN_BEATS.s3Lock, fps, 'impact_sub', 0.92, 'Estación 03 cierre final'),
  ];
}

interface StationCoord {
  x: number;
  y: number;
  textSide: 'left' | 'right';
}

function getStationCoords(props: MultiStepPlan25DProps): [StationCoord, StationCoord, StationCoord] {
  const vertical = props.cameraStyle === 'vertical-glide' || props.layout === 'center';
  const rev = props.mirror || props.layout === 'right';

  if (vertical) {
    // True vertical 2.5D elevator journey through 3 alternating stations
    return [
      { x: rev ? 1240 : 680, y: 540, textSide: rev ? 'left' : 'right' },
      { x: rev ? 680 : 1240, y: 1520, textSide: rev ? 'right' : 'left' },
      { x: rev ? 1240 : 680, y: 2500, textSide: rev ? 'left' : 'right' },
    ];
  }

  // Diagonal 2.5D spatial journey across X and Y
  const dir = rev ? -1 : 1;
  return [
    { x: 960 - 260 * dir, y: 540, textSide: rev ? 'left' : 'right' },
    { x: 960 + 980 * dir, y: 1280, textSide: rev ? 'right' : 'left' },
    { x: 960 + 2220 * dir, y: 2020, textSide: rev ? 'left' : 'right' },
  ];
}

function evalPlanCamera(
  f: number,
  fps: number,
  stations: [StationCoord, StationCoord, StationCoord],
  props: MultiStepPlan25DProps
): {
  x: number;
  y: number;
  zoom: number;
  rotateZ: number;
  pathDraw12: number;
  pathDraw23: number;
  activeStation: number;
} {
  const springs = getSpringsForPacing(props.pacing);
  const moveSpring =
    props.cameraStyle === 'whip-pan' ? springs.whipPan : springs.cameraGlide;

  const p12 = spring({
    frame: Math.max(0, f - PLAN_BEATS.travel12),
    fps,
    config: moveSpring,
  });
  const p23 = spring({
    frame: Math.max(0, f - PLAN_BEATS.travel23),
    fps,
    config: moveSpring,
  });

  // Camera center target for each station leaves balanced breathing room for both PNG and short title
  const targetCam = (st: StationCoord) => ({
    x: st.x + (st.textSide === 'right' ? 250 : -250) - 960,
    y: st.y - 540,
  });

  const c1 = targetCam(stations[0]);
  const c2 = targetCam(stations[1]);
  const c3 = targetCam(stations[2]);

  let x = c1.x;
  let y = c1.y;

  x = lerp(x, c2.x, p12);
  y = lerp(y, c2.y, p12);

  x = lerp(x, c3.x, p23);
  y = lerp(y, c3.y, p23);

  // Subtle living push-in within each hold + mid-travel pullback breath for depth parallax
  const travelDip =
    Math.sin(clamp(p12, 0, 1) * Math.PI) * -0.14 +
    Math.sin(clamp(p23, 0, 1) * Math.PI) * -0.14;
  const holdPush =
    interpolate(f, [0, PLAN_BEATS.travel12], [0.98, 1.07], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) *
      (1 - p12) +
    (1.0 + 0.07 * clamp((f - PLAN_BEATS.travel12) / 80, 0, 1)) * (p12 - p23) +
    (1.02 + 0.08 * clamp((f - PLAN_BEATS.travel23) / 94, 0, 1)) * p23;

  const rotateZ =
    lerp(-0.7, 0.7, p12) * (1 - p23) +
    lerp(0.7, -0.5, p23) * p23;

  const activeStation = p23 > 0.5 ? 2 : p12 > 0.5 ? 1 : 0;

  return {
    x,
    y,
    zoom: holdPush + travelDip,
    rotateZ,
    pathDraw12: clamp(p12 * 1.12, 0, 1),
    pathDraw23: clamp(p23 * 1.12, 0, 1),
    activeStation,
  };
}

export const MultiStepPlan25D: React.FC<MultiStepPlan25DProps> = (rawProps) => {
  const props = useMemo(
    () => MultiStepPlan25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing);

  const stations = useMemo(() => getStationCoords(props), [props]);

  const camNow = evalPlanCamera(frame, fps, stations, props);
  const camPrev = evalPlanCamera(Math.max(0, frame - 1), fps, stations, props);

  const cameraState: CameraState25D = {
    x: camNow.x,
    y: camNow.y,
    zoom: camNow.zoom,
    rotateZ: camNow.rotateZ,
    velocityX: camNow.x - camPrev.x,
    velocityY: camNow.y - camPrev.y,
    focusDepth: 0,
  };

  const t = frame / fps;

  // Compute smooth connecting curve paths between stations in world coordinates
  const path12 = `M ${stations[0].x} ${stations[0].y + 90} C ${stations[0].x} ${(stations[0].y + stations[1].y) / 2}, ${stations[1].x} ${(stations[0].y + stations[1].y) / 2}, ${stations[1].x} ${stations[1].y - 90}`;
  const path23 = `M ${stations[1].x} ${stations[1].y + 90} C ${stations[1].x} ${(stations[1].y + stations[2].y) / 2}, ${stations[2].x} ${(stations[1].y + stations[2].y) / 2}, ${stations[2].x} ${stations[2].y - 90}`;

  const stepRevealFrames = [PLAN_BEATS.s1Enter, PLAN_BEATS.s2Lock, PLAN_BEATS.s3Lock];

  // Subtle top progress indicator (01 — 02 — 03)
  const headerOut = interpolate(frame, [20, 34], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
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
      particleSeed={3319}
      filterPrefix="ms25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Minimal 3-Station Step Progress Rail (top-center, ultra-clean 1px ticks) */}
          <div
            style={{
              position: 'absolute',
              top: px(42),
              left: 0,
              right: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: px(20),
            }}
          >
            {props.steps.map((st, idx) => {
              const isActive = camNow.activeStation === idx;
              const isVisited = camNow.activeStation >= idx;
              return (
                <React.Fragment key={st.id}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: px(8),
                      opacity: isActive ? 1 : isVisited ? 0.55 : 0.28,
                    }}
                  >
                    <span
                      style={{
                        width: px(isActive ? 7 : 5),
                        height: px(isActive ? 7 : 5),
                        borderRadius: '50%',
                        backgroundColor: isActive
                          ? props.accentColor
                          : EDITORIAL_V3.colors.inkPrimary,
                        boxShadow: isActive
                          ? `0 0 ${px(12)}px ${hexToRgba(props.accentColor, 0.7)}`
                          : undefined,
                      }}
                    />
                    <span
                      style={{
                        fontFamily: EDITORIAL_V3.fonts.mono,
                        fontSize: px(13),
                        letterSpacing: '0.16em',
                        color: isActive ? props.accentColor : EDITORIAL_V3.colors.inkSecondary,
                      }}
                    >
                      {st.number}
                    </span>
                  </div>
                  {idx < 2 && (
                    <div
                      style={{
                        width: px(38),
                        height: Math.max(1, px(1)),
                        backgroundColor:
                          camNow.activeStation > idx
                            ? props.accentColor
                            : EDITORIAL_V3.colors.hairlineFaint,
                      }}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Brief Establishing Intro Micro-Title (fades cleanly before Station 01 settles) */}
          {headerOut > 0.01 && (
            <div
              style={{
                position: 'absolute',
                bottom: px(68),
                left: px(96),
                opacity: headerOut,
                transform: `translate3d(0, ${px((1 - headerOut) * 18)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.categoryLabel}
                enterFrame={2}
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(10) }}
              />
              <EditorialHeadline
                text={props.headline}
                enterFrame={4}
                size={48}
                accentColor={props.accentColor}
                pacing={props.pacing}
              />
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER: Barely-Visible Perspective Grid + Luminous Path + 3 Stations */}
      <AbsoluteFill>
        {/* Barely-visible deep technical architectural grid (moves cleanly with 2.5D camera) */}
        <div
          style={{
            position: 'absolute',
            left: px(-2400),
            top: px(-800),
            width: px(7600),
            height: px(4600),
            backgroundImage: `linear-gradient(${EDITORIAL_V3.colors.hairlineFaint} 1px, transparent 1px), linear-gradient(90deg, ${EDITORIAL_V3.colors.hairlineFaint} 1px, transparent 1px)`,
            backgroundSize: `${px(120)}px ${px(120)}px`,
            opacity: 0.24,
            maskImage:
              'radial-gradient(ellipse 65% 65% at 50% 50%, rgba(0,0,0,0.85) 10%, rgba(0,0,0,0) 78%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 65% 65% at 50% 50%, rgba(0,0,0,0.85) 10%, rgba(0,0,0,0) 78%)',
            pointerEvents: 'none',
          }}
        />

        {/* Fine Luminous Connecting Path Drawing Alongside Camera Journey */}
        <svg
          viewBox="-2400 -400 7600 3800"
          style={{
            position: 'absolute',
            left: px(-2400),
            top: px(-400),
            width: px(7600),
            height: px(3800),
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <filter id="ms-line-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Ghost architectural guide track */}
          <path
            d={path12}
            fill="none"
            stroke={EDITORIAL_V3.colors.hairlineFaint}
            strokeWidth={1}
            strokeDasharray="6 8"
          />
          <path
            d={path23}
            fill="none"
            stroke={EDITORIAL_V3.colors.hairlineFaint}
            strokeWidth={1}
            strokeDasharray="6 8"
          />

          {/* Glowing Active Path 01 -> 02 */}
          {camNow.pathDraw12 > 0.01 && (
            <path
              d={path12}
              fill="none"
              stroke={props.accentColor}
              strokeWidth={1.8}
              strokeDasharray={2200}
              strokeDashoffset={2200 * (1 - camNow.pathDraw12)}
              filter="url(#ms-line-glow)"
              opacity={0.92}
            />
          )}

          {/* Glowing Active Path 02 -> 03 */}
          {camNow.pathDraw23 > 0.01 && (
            <path
              d={path23}
              fill="none"
              stroke={props.accentColor}
              strokeWidth={1.8}
              strokeDasharray={2200}
              strokeDashoffset={2200 * (1 - camNow.pathDraw23)}
              filter="url(#ms-line-glow)"
              opacity={0.92}
            />
          )}

          {/* Minimal anchor nodes at each station center */}
          {stations.map((st, idx) => {
            const active = camNow.activeStation === idx;
            return (
              <g key={idx}>
                <circle
                  cx={st.x}
                  cy={st.y}
                  r={active ? 14 : 9}
                  fill="none"
                  stroke={active ? props.accentColor : EDITORIAL_V3.colors.hairlineFaint}
                  strokeWidth={1}
                />
                <circle
                  cx={st.x}
                  cy={st.y}
                  r={3.5}
                  fill={active ? props.accentColor : EDITORIAL_V3.colors.hairline}
                />
              </g>
            );
          })}
        </svg>

        {/* 3 Spatial Stations (PNG Object + Giant Ghost Number + 2-3 Word Title + Micro Datum) */}
        {props.steps.map((step, idx) => {
          const st = stations[idx];
          const revealFrame = stepRevealFrames[idx];
          const enterP = spring({
            frame: Math.max(0, frame - revealFrame),
            fps,
            config: springs.textReveal,
          });
          const objEnter = spring({
            frame: Math.max(0, frame - (revealFrame - 8)),
            fps,
            config: springs.cameraGlide,
          });

          const isCurrent = camNow.activeStation === idx;
          const focusBlur = isCurrent ? 0 : 7;
          const stationOpacity = isCurrent ? 1 : 0.34;
          const floatY = Math.sin(t * 1.4 + idx * 2.1) * 9;

          const objW = 540;
          const objH = 480;
          const isTextRight = st.textSide === 'right';
          const textX = isTextRight ? st.x + 310 : st.x - 310 - 620;

          return (
            <React.Fragment key={step.id}>
              {/* Monumental Ghostly Station Number floating deep behind the object */}
              <div
                style={{
                  position: 'absolute',
                  left: px(st.x - 240),
                  top: px(st.y - 260),
                  width: px(480),
                  textAlign: 'center',
                  fontFamily: EDITORIAL_V3.fonts.sans,
                  fontWeight: 900,
                  fontSize: px(320),
                  lineHeight: 0.9,
                  letterSpacing: '-0.06em',
                  color: 'rgba(245, 247, 250, 0.045)',
                  opacity: objEnter * stationOpacity,
                  pointerEvents: 'none',
                }}
              >
                {step.number}
              </div>

              {/* Subtle Studio Rim Bloom behind active station PNG */}
              <div
                style={{
                  position: 'absolute',
                  left: px(st.x - 310),
                  top: px(st.y - 250),
                  width: px(620),
                  height: px(500),
                  borderRadius: '50%',
                  background: `radial-gradient(ellipse at 50% 50%, rgba(210, 228, 252, 0.12) 0%, ${hexToRgba(props.accentColor, 0.08)} 44%, transparent 72%)`,
                  opacity: objEnter * (isCurrent ? 0.9 : 0.2),
                  filter: `blur(${px(34)}px)`,
                  mixBlendMode: 'screen',
                }}
              />

              {/* Ground Shadow */}
              <div
                style={{
                  position: 'absolute',
                  left: px(st.x - 190),
                  top: px(st.y + 225),
                  width: px(380),
                  height: px(54),
                  borderRadius: '50%',
                  background:
                    'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.72) 0%, transparent 74%)',
                  opacity: objEnter * stationOpacity * 0.85,
                  filter: `blur(${px(16 + focusBlur)}px)`,
                }}
              />

              {/* Real Transparent PNG Object */}
              <div
                style={{
                  position: 'absolute',
                  left: px(st.x - objW / 2),
                  top: px(st.y - objH / 2 + floatY),
                  width: px(objW),
                  height: px(objH),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: objEnter * stationOpacity,
                  transform: `scale(${(0.9 + objEnter * 0.1).toFixed(4)}) rotateY(${(Math.sin(t * 0.7 + idx) * 4).toFixed(2)}deg)`,
                  filter: `${focusBlur > 0 ? `blur(${px(focusBlur)}px) ` : ''}drop-shadow(0 ${px(26)}px ${px(44)}px rgba(0,0,0,0.82))`,
                }}
              >
                <Img
                  src={resolveAssetUrl(step.assetUrl)}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>

              {/* Station Editorial Label + 2-3 Word Headline + Single Micro Datum (ZERO box, ZERO paragraph) */}
              <div
                style={{
                  position: 'absolute',
                  left: px(textX),
                  top: px(st.y - 120),
                  width: px(620),
                  textAlign: isTextRight ? 'left' : 'right',
                  opacity: enterP * stationOpacity,
                  filter: focusBlur > 0 ? `blur(${px(focusBlur * 0.6)}px)` : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: isTextRight ? 'flex-start' : 'flex-end',
                    gap: px(14),
                    marginBottom: px(14),
                  }}
                >
                  <span
                    style={{
                      fontFamily: EDITORIAL_V3.fonts.mono,
                      fontSize: px(24),
                      fontWeight: 500,
                      letterSpacing: '0.1em',
                      color: props.accentColor,
                      textShadow: `0 0 ${px(18)}px ${hexToRgba(props.accentColor, 0.5)}`,
                    }}
                  >
                    {step.number}
                  </span>
                  <span
                    style={{
                      width: px(46 * enterP),
                      height: Math.max(1, px(1)),
                      backgroundColor: EDITORIAL_V3.colors.hairline,
                    }}
                  />
                </div>

                <EditorialHeadline
                  text={step.title}
                  enterFrame={revealFrame + 2}
                  size={74}
                  align={isTextRight ? 'left' : 'right'}
                  accentColor={props.accentColor}
                  pacing={props.pacing}
                  maxWidth={620}
                />

                {step.microDatum && (
                  <EditorialMicroDatum
                    text={step.microDatum}
                    enterFrame={revealFrame + 9}
                    align={isTextRight ? 'left' : 'right'}
                    accentColor={EDITORIAL_V3.colors.inkSecondary}
                    pacing={props.pacing}
                    style={{ marginTop: px(20) }}
                  />
                )}
              </div>
            </React.Fragment>
          );
        })}
      </AbsoluteFill>
    </Stage25D>
  );
};
