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
  createSeededRandom,
  createSfxCue,
  lerp,
  resolveAssetUrl,
  useEditorialScale,
} from '../theme/editorialV3';
import {
  CameraState25D,
  EditorialHeadline,
  EditorialMicroLabel,
  Stage25D,
} from './Stage25D';

export const CAUSE_EFFECT_FLOW_DURATION = 240; // 8.0s @ 30fps

export const CauseEffectFlow25DSchema = z.object({
  /** Transparent PNG URL for the Cause / Setup object */
  sourceAssetUrl: z.string().min(1),
  /** Transparent PNG URL for the Effect / Consequence object */
  targetAssetUrl: z.string().min(1),
  /** Narrative pivot connector (e.g. "POR LO TANTO", "PERO", "ASÍ QUE") */
  connectorWord: z.string().default('POR LO TANTO'),
  /** Act 1 micro-label */
  causeTag: z.string().default('01 // EL DETONANTE'),
  /** Act 1 headline (*word* renders in Italic Serif Infrared Red) */
  causeHeadline: z.string().default('CUANDO EL TIEMPO *APRIETA*'),
  /** Act 1 concise editorial line */
  causeDetail: z
    .string()
    .default('Improvisar bajo presión multiplica los errores invisibles en el peor momento.'),
  /** Act 2 micro-label */
  effectTag: z.string().default('02 // LA CONSECUENCIA'),
  /** Act 2 headline highlighting the narrative turn in Italic Serif Infrared Red */
  effectHeadline: z.string().default('CADA MILÍMETRO *DECIDE TODO*'),
  /** Act 2 concise editorial line */
  effectDetail: z
    .string()
    .default('Medir antes de actuar transforma la suerte en precisión repetible.'),
  /** Subtle corner telemetry string */
  telemetryLabel: z.string().default('SEQ 02 // CAUSE → EFFECT'),
  /** Volumetric overhead light intensity */
  beamIntensity: z.number().min(0.2).max(1.5).default(1.05),
});

export type CauseEffectFlow25DProps = z.infer<typeof CauseEffectFlow25DSchema>;

export const defaultCauseEffectFlow25DProps: CauseEffectFlow25DProps = {
  sourceAssetUrl: './demo/chronograph.png',
  targetAssetUrl: './demo/precision-tool.png',
  connectorWord: 'POR LO TANTO',
  causeTag: '01 // EL DETONANTE',
  causeHeadline: 'CUANDO EL TIEMPO *APRIETA*',
  causeDetail:
    'Improvisar bajo presión multiplica los errores invisibles justo cuando menos margen tienes.',
  effectTag: '02 // LA CONSECUENCIA',
  effectHeadline: 'CADA MILÍMETRO *DECIDE TODO*',
  effectDetail:
    'Medir antes de actuar transforma la intuición en precisión repetible.',
  telemetryLabel: 'SEQ 02 // PERO / POR LO TANTO',
  beamIntensity: 1.08,
};

// Narrative beat markers (30fps, 240 frames = 8.0s)
const FLOW_BEATS = {
  causeEnter: 6,
  turnStart: 86,
  particleLaunch: 90,
  cameraWhip: 94,
  rackFocusStart: 96,
  impactHit: 126,
  effectTextIn: 132,
} as const;

/**
 * Returns exact SFX cue timestamps for AutoEdit V3 automated audio layering.
 */
export function getCauseEffectFlowSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ce-intro-focus', 4, fps, 'rack_focus', 0.62, 'Enfoque inicial en objeto causa'),
    createSfxCue('ce-connector-tick', FLOW_BEATS.turnStart, fps, 'callout_tick', 0.68, 'Aparición conector narrativo'),
    createSfxCue('ce-particle-rise', FLOW_BEATS.particleLaunch, fps, 'particle_rise', 0.78, 'Estela luminosa causa → efecto'),
    createSfxCue('ce-camera-whip', FLOW_BEATS.cameraWhip, fps, 'whoosh_whip', 0.92, 'Desplazamiento cinematográfico con rack focus'),
    createSfxCue('ce-target-impact', FLOW_BEATS.impactHit, fps, 'impact_sub', 0.95, 'Impacto y enfoque en objeto efecto'),
  ];
}

// World-space coordinates (base 1920x1080) of the two objects separated in 2.5D depth
const SOURCE_POS = { x: 580, y: 550, w: 610, h: 610, depth: 0 };
const TARGET_POS = { x: 1860, y: 535, w: 690, h: 560, depth: 1 };

interface FlowParticle {
  id: number;
  offsetT: number; // launch stagger along stream
  lateralAmp: number;
  lateralFreq: number;
  phase: number;
  size: number;
  isRed: boolean;
  speed: number;
}

function evalFlowCamera(
  f: number,
  fps: number
): { x: number; y: number; zoom: number; rotateZ: number; focusDepth: number } {
  const whipP = spring({
    frame: Math.max(0, f - FLOW_BEATS.cameraWhip),
    fps,
    config: EDITORIAL_V3.springs.whipPan,
  });

  // Act 1: slow living push-in on Cause object (left side framed cleanly, right side open for typography)
  const act1Push = interpolate(f, [0, FLOW_BEATS.cameraWhip], [1.0, 1.11], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Act 2: subtle mid-travel pullback breath for dramatic parallax sweep, then steady push-in on Effect
  const midTravelDip = Math.sin(clamp(whipP, 0, 1) * Math.PI) * -0.14;
  const act2Push = interpolate(
    f,
    [FLOW_BEATS.impactHit, CAUSE_EFFECT_FLOW_DURATION],
    [0, 0.09],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  // Camera frames Source at left-center during Act 1, then glides across 2.5D space to Target on right-center during Act 2
  const camXStart = 0;
  const camXEnd = 560;
  const x = lerp(camXStart, camXEnd, whipP);
  const y = lerp(10, -8, whipP);
  const zoom = lerp(act1Push, 1.08 + act2Push, whipP) + midTravelDip;
  const rotateZ = lerp(-0.85, 0.75, whipP) + Math.sin(clamp(whipP, 0, 1) * Math.PI) * -1.1;

  // Optical Rack Focus handoff: 0 = locked on Source, 1 = locked on Target
  const introPull = interpolate(f, [0, 22], [-0.85, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rackP = spring({
    frame: Math.max(0, f - FLOW_BEATS.rackFocusStart),
    fps,
    config: { damping: 22, stiffness: 68, mass: 1.1 },
  });
  const focusDepth = introPull + rackP;

  return { x, y, zoom, rotateZ, focusDepth };
}

function cubicBezier(
  t: number,
  p0: number,
  p1: number,
  p2: number,
  p3: number
): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

export const CauseEffectFlow25D: React.FC<CauseEffectFlow25DProps> = (rawProps) => {
  const props = useMemo(
    () => CauseEffectFlow25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();

  const camNow = evalFlowCamera(frame, fps);
  const camPrev = evalFlowCamera(Math.max(0, frame - 1), fps);

  const velocityX = camNow.x - camPrev.x;
  const velocityY = camNow.y - camPrev.y;

  const cameraState: CameraState25D = {
    x: camNow.x,
    y: camNow.y,
    zoom: camNow.zoom,
    rotateZ: camNow.rotateZ,
    velocityX,
    velocityY,
    focusDepth: camNow.focusDepth,
  };

  const t = frame / fps;

  // Deterministic luminous particle stream connecting Source -> Target
  const streamParticles = useMemo<FlowParticle[]>(() => {
    const rand = createSeededRandom(9081);
    return Array.from({ length: 44 }, (_, i) => ({
      id: i,
      offsetT: rand() * 0.42,
      lateralAmp: (rand() - 0.5) * 95,
      lateralFreq: 1.5 + rand() * 2.5,
      phase: rand() * Math.PI * 2,
      size: 2.5 + rand() * 5.2,
      isRed: rand() < 0.58,
      speed: 0.85 + rand() * 0.35,
    }));
  }, []);

  // Object entrance & gentle 2.5D organic float
  const sourceEnter = spring({
    frame,
    fps,
    config: EDITORIAL_V3.springs.cameraGlide,
  });
  const sourceFloatY = Math.sin(t * 1.5) * 9;
  const targetFloatY = Math.cos(t * 1.35 + 1.1) * 10;

  // Real Optical Rack Focus blurs driven by `camNow.focusDepth` (0 = Source sharp, 1 = Target sharp)
  const sourceBlur = clamp(Math.abs(camNow.focusDepth - SOURCE_POS.depth) * 15, 0, 18);
  const targetBlur = clamp(Math.abs(camNow.focusDepth - TARGET_POS.depth) * 15, 0, 18);

  const sourceOpacity =
    sourceEnter *
    interpolate(camNow.focusDepth, [0, 0.75, 1], [1, 0.62, 0.38], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  const targetOpacity = interpolate(camNow.focusDepth, [0, 0.35, 0.92], [0.28, 0.68, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Subtle kinetic scale impulse when the luminous stream arrives at Target
  const impactSpring = spring({
    frame: Math.max(0, frame - FLOW_BEATS.impactHit),
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.8 },
  });
  const impactRingProg = interpolate(
    frame,
    [FLOW_BEATS.impactHit, FLOW_BEATS.impactHit + 34],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  // Act 1 typography out, Connector pivot flash/glide, Act 2 typography in
  const causeTextOut = interpolate(
    frame,
    [FLOW_BEATS.turnStart - 6, FLOW_BEATS.turnStart + 10],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const connectorIn = spring({
    frame: Math.max(0, frame - FLOW_BEATS.turnStart),
    fps,
    config: EDITORIAL_V3.springs.textReveal,
  });
  const connectorOut = interpolate(
    frame,
    [FLOW_BEATS.effectTextIn - 4, FLOW_BEATS.effectTextIn + 12],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const connectorVis = connectorIn * connectorOut;

  // Bezier stream curve in world space connecting Source -> Target
  const streamP0 = { x: SOURCE_POS.x + 170, y: SOURCE_POS.y + sourceFloatY - 10 };
  const streamP1 = { x: 1080, y: 310 };
  const streamP2 = { x: 1420, y: 740 };
  const streamP3 = { x: TARGET_POS.x - 190, y: TARGET_POS.y + targetFloatY - 10 };

  const streamProgress = interpolate(
    frame,
    [FLOW_BEATS.particleLaunch, FLOW_BEATS.impactHit + 18],
    [0, 1.35],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const arcDraw = spring({
    frame: Math.max(0, frame - FLOW_BEATS.particleLaunch),
    fps,
    config: EDITORIAL_V3.springs.lineDraw,
  });
  const arcFadeOut = interpolate(
    frame,
    [FLOW_BEATS.impactHit + 22, FLOW_BEATS.impactHit + 65],
    [1, 0.22],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const effectCopyP = spring({
    frame: Math.max(0, frame - (FLOW_BEATS.effectTextIn + 14)),
    fps,
    config: EDITORIAL_V3.springs.textReveal,
  });

  const causeCopyP = spring({
    frame: Math.max(0, frame - (FLOW_BEATS.causeEnter + 14)),
    fps,
    config: EDITORIAL_V3.springs.textReveal,
  });

  return (
    <Stage25D
      camera={cameraState}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      redAtmosphere={lerp(0.28, 0.58, clamp(camNow.focusDepth, 0, 1))}
      particleSeed={7742}
      filterPrefix="ce25d"
      hudOverlay={
        <AbsoluteFill>
          {/* ACT 1: Cause Editorial Typography (Right open dark space — ZERO box) */}
          {causeTextOut > 0.01 && (
            <div
              style={{
                position: 'absolute',
                left: px(1010),
                top: px(330),
                width: px(780),
                opacity: causeTextOut,
                transform: `translate3d(${px((1 - causeTextOut) * -45)}px, 0, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.causeTag}
                enterFrame={FLOW_BEATS.causeEnter}
                style={{ marginBottom: px(22) }}
              />
              <EditorialHeadline
                text={props.causeHeadline}
                enterFrame={FLOW_BEATS.causeEnter + 4}
                size={76}
                maxWidth={760}
              />
              {/* 1px hairline separator */}
              <div
                style={{
                  marginTop: px(28),
                  marginBottom: px(22),
                  width: px(140 * causeCopyP),
                  height: Math.max(1, px(1)),
                  backgroundColor: EDITORIAL_V3.colors.hairline,
                }}
              />
              <p
                style={{
                  margin: 0,
                  maxWidth: px(600),
                  fontFamily: EDITORIAL_V3.fonts.sans,
                  fontWeight: 300,
                  fontSize: px(25),
                  lineHeight: 1.46,
                  color: EDITORIAL_V3.colors.inkSecondary,
                  opacity: causeCopyP,
                  transform: `translate3d(0, ${px((1 - causeCopyP) * 18)}px, 0)`,
                  textShadow: `0 ${px(4)}px ${px(22)}px rgba(0,0,0,0.92)`,
                }}
              >
                {props.causeDetail}
              </p>
            </div>
          )}

          {/* PIVOT BEAT: "PERO" / "POR LO TANTO" Floating Editorial Turn */}
          {connectorVis > 0.01 && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: px(148),
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: connectorVis,
                transform: `translate3d(${px((0.5 - connectorIn) * 60)}px, 0, 0) scale(${(0.94 + connectorIn * 0.06).toFixed(4)})`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: px(26),
                }}
              >
                <span
                  style={{
                    width: px(96 * connectorIn),
                    height: Math.max(1, px(1)),
                    background: `linear-gradient(90deg, transparent, ${EDITORIAL_V3.colors.accentRed})`,
                  }}
                />
                <span
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.serifItalic,
                    fontStyle: 'italic',
                    fontWeight: 400,
                    fontSize: px(92),
                    letterSpacing: '0.02em',
                    color: EDITORIAL_V3.colors.accentRed,
                    textShadow: `0 0 ${px(38)}px ${EDITORIAL_V3.colors.accentRedGlow}, 0 ${px(10)}px ${px(34)}px rgba(0,0,0,0.95)`,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {props.connectorWord}
                </span>
                <span
                  style={{
                    width: px(96 * connectorIn),
                    height: Math.max(1, px(1)),
                    background: `linear-gradient(90deg, ${EDITORIAL_V3.colors.accentRed}, transparent)`,
                  }}
                />
              </div>
            </div>
          )}

          {/* ACT 2: Effect / Consequence Editorial Typography (Left open dark space — ZERO box) */}
          {frame >= FLOW_BEATS.effectTextIn - 2 && (
            <div
              style={{
                position: 'absolute',
                left: px(118),
                top: px(315),
                width: px(820),
              }}
            >
              {/* Subtle connector breadcrumb in crimson above micro-label */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: px(14),
                  marginBottom: px(20),
                }}
              >
                <span
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.serifItalic,
                    fontStyle: 'italic',
                    fontSize: px(26),
                    color: EDITORIAL_V3.colors.accentRed,
                    opacity: effectCopyP,
                    textShadow: `0 0 ${px(18)}px ${EDITORIAL_V3.colors.accentRedGlow}`,
                  }}
                >
                  {props.connectorWord}
                </span>
                <EditorialMicroLabel
                  text={props.effectTag}
                  enterFrame={FLOW_BEATS.effectTextIn}
                  accentDot={false}
                />
              </div>

              <EditorialHeadline
                text={props.effectHeadline}
                enterFrame={FLOW_BEATS.effectTextIn + 3}
                size={80}
                maxWidth={800}
              />

              {/* 1px hairline accent rule */}
              <div
                style={{
                  marginTop: px(28),
                  marginBottom: px(22),
                  width: px(165 * effectCopyP),
                  height: Math.max(1, px(1)),
                  background: `linear-gradient(90deg, ${EDITORIAL_V3.colors.accentRed}, ${EDITORIAL_V3.colors.hairline})`,
                }}
              />

              <p
                style={{
                  margin: 0,
                  maxWidth: px(610),
                  fontFamily: EDITORIAL_V3.fonts.sans,
                  fontWeight: 300,
                  fontSize: px(25),
                  lineHeight: 1.46,
                  color: EDITORIAL_V3.colors.inkSecondary,
                  opacity: effectCopyP,
                  transform: `translate3d(0, ${px((1 - effectCopyP) * 18)}px, 0)`,
                  textShadow: `0 ${px(4)}px ${px(22)}px rgba(0,0,0,0.92)`,
                }}
              >
                {props.effectDetail}
              </p>
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER: Source Object + Luminous Particle Arc + Target Object */}
      <AbsoluteFill>
        {/* 1. Luminous Energy Trajectory & 1px Architectural Connecting Arc (Source -> Target) */}
        {frame >= FLOW_BEATS.particleLaunch - 2 && (
          <svg
            viewBox="0 0 2600 1080"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: px(2600),
              height: px(1080),
              overflow: 'visible',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <linearGradient id="ce-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(245, 247, 250, 0.15)" />
                <stop offset="48%" stopColor="rgba(255, 46, 46, 0.85)" />
                <stop offset="100%" stopColor="rgba(245, 247, 250, 0.65)" />
              </linearGradient>
              <filter id="ce-particle-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Razor-thin 1px architectural trajectory guide */}
            <path
              d={`M ${streamP0.x} ${streamP0.y} C ${streamP1.x} ${streamP1.y}, ${streamP2.x} ${streamP2.y}, ${streamP3.x} ${streamP3.y}`}
              fill="none"
              stroke="url(#ce-arc-grad)"
              strokeWidth={1.35}
              strokeDasharray={1500}
              strokeDashoffset={1500 * (1 - clamp(arcDraw, 0, 1))}
              opacity={arcFadeOut}
            />

            {/* Fluid Luminous Particle Stream traveling Source -> Target */}
            <g filter="url(#ce-particle-glow)">
              {streamParticles.map((p) => {
                const localT = (streamProgress - p.offsetT) * p.speed;
                if (localT <= 0 || localT >= 1.04) return null;

                const clampedT = clamp(localT, 0, 1);
                const tailT = clamp(localT - 0.055, 0, 1);

                const envelope = Math.sin(clampedT * Math.PI);
                const wobble =
                  Math.sin(clampedT * Math.PI * p.lateralFreq + p.phase) *
                  p.lateralAmp *
                  envelope;
                const tailWobble =
                  Math.sin(tailT * Math.PI * p.lateralFreq + p.phase) *
                  p.lateralAmp *
                  Math.sin(tailT * Math.PI);

                const cx = cubicBezier(
                  clampedT,
                  streamP0.x,
                  streamP1.x,
                  streamP2.x,
                  streamP3.x
                );
                const cy =
                  cubicBezier(
                    clampedT,
                    streamP0.y,
                    streamP1.y,
                    streamP2.y,
                    streamP3.y
                  ) + wobble;

                const tx = cubicBezier(
                  tailT,
                  streamP0.x,
                  streamP1.x,
                  streamP2.x,
                  streamP3.x
                );
                const ty =
                  cubicBezier(
                    tailT,
                    streamP0.y,
                    streamP1.y,
                    streamP2.y,
                    streamP3.y
                  ) + tailWobble;

                const particleAlpha = envelope * 0.92;
                const color = p.isRed
                  ? EDITORIAL_V3.colors.accentRed
                  : EDITORIAL_V3.colors.inkPrimary;

                return (
                  <g key={p.id} opacity={particleAlpha}>
                    {/* Luminous velocity streak */}
                    <line
                      x1={tx}
                      y1={ty}
                      x2={cx}
                      y2={cy}
                      stroke={color}
                      strokeWidth={p.size * 0.55}
                      strokeLinecap="round"
                      opacity={0.55}
                    />
                    {/* Bright luminous core */}
                    <circle cx={cx} cy={cy} r={p.size * 0.65} fill={color} />
                  </g>
                );
              })}
            </g>

            {/* Kinetic 1px Hairline Impact Ring when stream arrives at Target */}
            {impactRingProg > 0 && impactRingProg < 1 && (
              <g opacity={(1 - impactRingProg) * 0.68}>
                <circle
                  cx={TARGET_POS.x}
                  cy={TARGET_POS.y + targetFloatY}
                  r={80 + impactRingProg * 360}
                  fill="none"
                  stroke={EDITORIAL_V3.colors.accentRed}
                  strokeWidth={1.2}
                />
                <circle
                  cx={TARGET_POS.x}
                  cy={TARGET_POS.y + targetFloatY}
                  r={45 + impactRingProg * 240}
                  fill="none"
                  stroke={EDITORIAL_V3.colors.hairline}
                  strokeWidth={1}
                />
              </g>
            )}
          </svg>
        )}

        {/* 2. SOURCE OBJECT (Cause — Depth Plane 0) */}
        <div
          style={{
            position: 'absolute',
            left: px(SOURCE_POS.x - SOURCE_POS.w / 2),
            top: px(SOURCE_POS.y - SOURCE_POS.h / 2 + sourceFloatY),
            width: px(SOURCE_POS.w),
            height: px(SOURCE_POS.h),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: sourceOpacity,
            transform: `scale(${(0.92 + sourceEnter * 0.08).toFixed(4)}) rotateY(${(Math.sin(t * 0.7) * 4).toFixed(2)}deg)`,
            filter: `${sourceBlur > 0.2 ? `blur(${px(sourceBlur).toFixed(2)}px) ` : ''}drop-shadow(0 ${px(28)}px ${px(48)}px rgba(0,0,0,0.75))`,
          }}
        >
          <Img
            src={resolveAssetUrl(props.sourceAssetUrl)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </div>

        {/* Source subtle floor shadow */}
        <div
          style={{
            position: 'absolute',
            left: px(SOURCE_POS.x - 210),
            top: px(SOURCE_POS.y + 280),
            width: px(420),
            height: px(64),
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.68) 0%, transparent 74%)',
            opacity: sourceOpacity * 0.85,
            filter: `blur(${px(18 + sourceBlur)}px)`,
          }}
        />

        {/* 3. TARGET OBJECT (Effect — Depth Plane 1, snaps into focus via Rack Focus) */}
        {/* Subtle infrared-studio rim bloom behind Target on arrival */}
        <div
          style={{
            position: 'absolute',
            left: px(TARGET_POS.x - 360),
            top: px(TARGET_POS.y - 290 + targetFloatY),
            width: px(720),
            height: px(580),
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(255, 46, 46, 0.14) 0%, rgba(190, 218, 250, 0.08) 40%, transparent 72%)',
            opacity: clamp(camNow.focusDepth, 0, 1) * 0.9,
            filter: `blur(${px(38)}px)`,
            mixBlendMode: 'screen',
          }}
        />

        <div
          style={{
            position: 'absolute',
            left: px(TARGET_POS.x - TARGET_POS.w / 2),
            top: px(TARGET_POS.y - TARGET_POS.h / 2 + targetFloatY),
            width: px(TARGET_POS.w),
            height: px(TARGET_POS.h),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: targetOpacity,
            transform: `scale(${(0.95 + impactSpring * 0.07).toFixed(4)}) rotateY(${(Math.cos(t * 0.68) * -4.2).toFixed(2)}deg)`,
            filter: `${targetBlur > 0.2 ? `blur(${px(targetBlur).toFixed(2)}px) ` : ''}drop-shadow(0 ${px(30)}px ${px(52)}px rgba(0,0,0,0.8))`,
          }}
        >
          <Img
            src={resolveAssetUrl(props.targetAssetUrl)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </div>

        {/* Target subtle floor shadow */}
        <div
          style={{
            position: 'absolute',
            left: px(TARGET_POS.x - 240),
            top: px(TARGET_POS.y + 265),
            width: px(480),
            height: px(66),
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.7) 0%, transparent 74%)',
            opacity: targetOpacity * 0.85,
            filter: `blur(${px(18 + targetBlur)}px)`,
          }}
        />
      </AbsoluteFill>
    </Stage25D>
  );
};
