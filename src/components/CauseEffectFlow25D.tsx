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

export const CAUSE_EFFECT_FLOW_DURATION = 240; // 8.0s @ 30fps

export const CauseEffectFlow25DSchema = z.object({
  ...parametricStageFields,
  /** Invert flow direction (Right -> Left instead of Left -> Right) */
  mirror: z.boolean().default(false),
  /** Transparent PNG URL for the Cause / Problem object */
  sourceAssetUrl: z.string().min(1),
  /** Transparent PNG URL for the Effect / Resolution object */
  targetAssetUrl: z.string().min(1),
  /** Narrative pivot connector (e.g. "POR LO TANTO", "PERO", "ASÍ QUE") */
  connectorWord: z.string().default('POR LO TANTO'),
  /** Act 1 micro-label */
  causeTag: z.string().default('01 // FALLA REAL'),
  /** Act 1 short impact headline (*word* renders in Italic Serif accent) */
  causeHeadline: z.string().default('RODAMIENTO *CON HOLGURA*'),
  /** Optional single micro technical datum (Apple Keynote rule: NO 2-line paragraphs) */
  causeMetric: z.string().max(40).optional(),
  /** Act 2 micro-label */
  effectTag: z.string().default('02 // CALIBRACIÓN'),
  /** Act 2 short impact headline highlighting the turn in Italic Serif accent */
  effectHeadline: z.string().default('AJUSTE A *CENTÉSIMA*'),
  /** Optional single micro technical datum */
  effectMetric: z.string().max(40).optional(),
  /** Subtle corner telemetry string */
  telemetryLabel: z.string().default('SEQ 02 // CAUSE → EFFECT'),
  /** Volumetric overhead light intensity */
  beamIntensity: z.number().min(0.2).max(1.5).default(1.08),
});

export type CauseEffectFlow25DProps = z.infer<typeof CauseEffectFlow25DSchema>;

export const defaultCauseEffectFlow25DProps: CauseEffectFlow25DProps = {
  layout: 'diagonal',
  cameraStyle: 'whip-pan',
  lightOrigin: 'top-left',
  accentColor: '#FF2E2E',
  pacing: 'snappy',
  mirror: false,
  sourceAssetUrl: './demo/mechanical-bearing.png',
  targetAssetUrl: './demo/precision-tool.png',
  connectorWord: 'POR LO TANTO',
  causeTag: '01 // FALLA REAL',
  causeHeadline: 'RODAMIENTO *CON HOLGURA*',
  causeMetric: 'JUEGO · 0.40MM',
  effectTag: '02 // CALIBRACIÓN',
  effectHeadline: 'AJUSTE A *CENTÉSIMA*',
  effectMetric: 'TOLERANCIA · ±0.01MM',
  telemetryLabel: 'SEQ 02 // PERO / POR LO TANTO',
  beamIntensity: 1.08,
};

const FLOW_BEATS = {
  causeEnter: 6,
  turnStart: 86,
  particleLaunch: 90,
  cameraWhip: 94,
  rackFocusStart: 96,
  impactHit: 126,
  effectTextIn: 132,
} as const;

export function getCauseEffectFlowSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ce-intro-focus', 4, fps, 'rack_focus', 0.62, 'Enfoque inicial en causa'),
    createSfxCue('ce-connector-tick', FLOW_BEATS.turnStart, fps, 'callout_tick', 0.68, 'Conector narrativo'),
    createSfxCue('ce-particle-rise', FLOW_BEATS.particleLaunch, fps, 'particle_rise', 0.78, 'Estela luminosa causa → efecto'),
    createSfxCue('ce-camera-whip', FLOW_BEATS.cameraWhip, fps, 'whoosh_whip', 0.92, 'Desplazamiento con rack focus'),
    createSfxCue('ce-target-impact', FLOW_BEATS.impactHit, fps, 'impact_sub', 0.95, 'Impacto en objeto efecto'),
  ];
}

interface FlowParticle {
  id: number;
  offsetT: number;
  lateralAmp: number;
  lateralFreq: number;
  phase: number;
  size: number;
  isAccent: boolean;
  speed: number;
}

function getWorldAnchors(props: CauseEffectFlow25DProps) {
  const reversed = props.mirror || props.layout === 'right';
  const diagonal = props.layout === 'diagonal';

  if (reversed) {
    return {
      reversed: true,
      source: { x: 1340, y: diagonal ? 610 : 550, w: 610, h: 610, depth: 0 },
      target: { x: 60, y: diagonal ? 470 : 535, w: 690, h: 560, depth: 1 },
      camXStart: 0,
      camXEnd: -560,
      camYStart: diagonal ? 45 : 10,
      camYEnd: diagonal ? -45 : -8,
    };
  }

  return {
    reversed: false,
    source: { x: 580, y: diagonal ? 610 : 550, w: 610, h: 610, depth: 0 },
    target: { x: 1860, y: diagonal ? 470 : 535, w: 690, h: 560, depth: 1 },
    camXStart: 0,
    camXEnd: 560,
    camYStart: diagonal ? 45 : 10,
    camYEnd: diagonal ? -45 : -8,
  };
}

function evalFlowCamera(
  f: number,
  fps: number,
  props: CauseEffectFlow25DProps
): { x: number; y: number; zoom: number; rotateZ: number; focusDepth: number } {
  const springs = getSpringsForPacing(props.pacing);
  const anchors = getWorldAnchors(props);
  const travelSpring =
    props.cameraStyle === 'push-in' ? springs.cameraGlide : springs.whipPan;

  const whipP = spring({
    frame: Math.max(0, f - FLOW_BEATS.cameraWhip),
    fps,
    config: travelSpring,
  });

  const act1Push = interpolate(f, [0, FLOW_BEATS.cameraWhip], [1.0, 1.11], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const midTravelDip = Math.sin(clamp(whipP, 0, 1) * Math.PI) * -0.14;
  const act2Push = interpolate(
    f,
    [FLOW_BEATS.impactHit, CAUSE_EFFECT_FLOW_DURATION],
    [0, 0.09],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const dirSign = anchors.reversed ? -1 : 1;
  const x = lerp(anchors.camXStart, anchors.camXEnd, whipP);
  const y = lerp(anchors.camYStart, anchors.camYEnd, whipP);
  const zoom = lerp(act1Push, 1.08 + act2Push, whipP) + midTravelDip;
  const rotateZ =
    lerp(-0.85 * dirSign, 0.75 * dirSign, whipP) +
    Math.sin(clamp(whipP, 0, 1) * Math.PI) * -1.1 * dirSign;

  const introPull = interpolate(f, [0, 22], [-0.85, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rackP = spring({
    frame: Math.max(0, f - FLOW_BEATS.rackFocusStart),
    fps,
    config: springs.cameraGlide,
  });

  return { x, y, zoom, rotateZ, focusDepth: introPull + rackP };
}

function cubicBezier(t: number, p0: number, p1: number, p2: number, p3: number): number {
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
  const springs = getSpringsForPacing(props.pacing);
  const anchors = getWorldAnchors(props);

  const camNow = evalFlowCamera(frame, fps, props);
  const camPrev = evalFlowCamera(Math.max(0, frame - 1), fps, props);

  const cameraState: CameraState25D = {
    x: camNow.x,
    y: camNow.y,
    zoom: camNow.zoom,
    rotateZ: camNow.rotateZ,
    velocityX: camNow.x - camPrev.x,
    velocityY: camNow.y - camPrev.y,
    focusDepth: camNow.focusDepth,
  };

  const t = frame / fps;

  const streamParticles = useMemo<FlowParticle[]>(() => {
    const rand = createSeededRandom(9081);
    return Array.from({ length: 44 }, (_, i) => ({
      id: i,
      offsetT: rand() * 0.42,
      lateralAmp: (rand() - 0.5) * 95,
      lateralFreq: 1.5 + rand() * 2.5,
      phase: rand() * Math.PI * 2,
      size: 2.5 + rand() * 5.2,
      isAccent: rand() < 0.58,
      speed: 0.85 + rand() * 0.35,
    }));
  }, []);

  const sourceEnter = spring({ frame, fps, config: springs.cameraGlide });
  const sourceFloatY = Math.sin(t * 1.5) * 9;
  const targetFloatY = Math.cos(t * 1.35 + 1.1) * 10;

  const sourceBlur = clamp(Math.abs(camNow.focusDepth - anchors.source.depth) * 15, 0, 18);
  const targetBlur = clamp(Math.abs(camNow.focusDepth - anchors.target.depth) * 15, 0, 18);

  const sourceOpacity =
    sourceEnter *
    interpolate(camNow.focusDepth, [0, 0.75, 1], [1, 0.62, 0.34], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  const targetOpacity = interpolate(camNow.focusDepth, [0, 0.35, 0.92], [0.28, 0.68, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const impactSpring = spring({
    frame: Math.max(0, frame - FLOW_BEATS.impactHit),
    fps,
    config: springs.microLock,
  });
  const impactRingProg = interpolate(
    frame,
    [FLOW_BEATS.impactHit, FLOW_BEATS.impactHit + 34],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const causeTextOut = interpolate(
    frame,
    [FLOW_BEATS.turnStart - 6, FLOW_BEATS.turnStart + 10],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const connectorIn = spring({
    frame: Math.max(0, frame - FLOW_BEATS.turnStart),
    fps,
    config: springs.textReveal,
  });
  const connectorOut = interpolate(
    frame,
    [FLOW_BEATS.effectTextIn - 4, FLOW_BEATS.effectTextIn + 12],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const connectorVis = connectorIn * connectorOut;

  const dir = anchors.reversed ? -1 : 1;
  const streamP0 = { x: anchors.source.x + 170 * dir, y: anchors.source.y + sourceFloatY - 10 };
  const streamP1 = { x: lerp(anchors.source.x, anchors.target.x, 0.36), y: 310 };
  const streamP2 = { x: lerp(anchors.source.x, anchors.target.x, 0.66), y: 740 };
  const streamP3 = { x: anchors.target.x - 190 * dir, y: anchors.target.y + targetFloatY - 10 };

  const streamProgress = interpolate(
    frame,
    [FLOW_BEATS.particleLaunch, FLOW_BEATS.impactHit + 18],
    [0, 1.35],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const arcDraw = spring({
    frame: Math.max(0, frame - FLOW_BEATS.particleLaunch),
    fps,
    config: springs.lineDraw,
  });
  const arcFadeOut = interpolate(
    frame,
    [FLOW_BEATS.impactHit + 22, FLOW_BEATS.impactHit + 65],
    [1, 0.22],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const causeMetricP = spring({
    frame: Math.max(0, frame - (FLOW_BEATS.causeEnter + 10)),
    fps,
    config: springs.textReveal,
  });
  const effectMetricP = spring({
    frame: Math.max(0, frame - (FLOW_BEATS.effectTextIn + 10)),
    fps,
    config: springs.textReveal,
  });

  // Parametric text alignment opposite the active object
  const act1TextBox: React.CSSProperties = anchors.reversed
    ? { left: px(118), top: px(365), width: px(780), textAlign: 'left' }
    : { left: px(1010), top: px(365), width: px(780), textAlign: 'left' };

  const act2TextBox: React.CSSProperties = anchors.reversed
    ? { left: px(1010), top: px(350), width: px(800), textAlign: 'left' }
    : { left: px(118), top: px(350), width: px(800), textAlign: 'left' };

  return (
    <Stage25D
      camera={cameraState}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={lerp(0.28, 0.58, clamp(camNow.focusDepth, 0, 1))}
      particleSeed={7742}
      filterPrefix="ce25d"
      hudOverlay={
        <AbsoluteFill>
          {/* ACT 1: Cause Editorial Headline + Single Micro Datum (ZERO paragraph, ZERO box) */}
          {causeTextOut > 0.01 && (
            <div
              style={{
                position: 'absolute',
                ...act1TextBox,
                opacity: causeTextOut,
                transform: `translate3d(${px((1 - causeTextOut) * -45 * dir)}px, 0, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.causeTag}
                enterFrame={FLOW_BEATS.causeEnter}
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(20) }}
              />
              <EditorialHeadline
                text={props.causeHeadline}
                enterFrame={FLOW_BEATS.causeEnter + 4}
                size={84}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={780}
              />
              {props.causeMetric && (
                <>
                  <div
                    style={{
                      marginTop: px(26),
                      marginBottom: px(18),
                      width: px(130 * causeMetricP),
                      height: Math.max(1, px(1)),
                      backgroundColor: EDITORIAL_V3.colors.hairline,
                    }}
                  />
                  <EditorialMicroDatum
                    text={props.causeMetric}
                    enterFrame={FLOW_BEATS.causeEnter + 10}
                    accentColor={props.accentColor}
                    pacing={props.pacing}
                  />
                </>
              )}
            </div>
          )}

          {/* PIVOT BEAT: "PERO" / "POR LO TANTO" Floating cleanly in upper negative space */}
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
                transform: `translate3d(${px((0.5 - connectorIn) * 60 * dir)}px, 0, 0) scale(${(0.94 + connectorIn * 0.06).toFixed(4)})`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: px(26) }}>
                <span
                  style={{
                    width: px(96 * connectorIn),
                    height: Math.max(1, px(1)),
                    background: `linear-gradient(90deg, transparent, ${props.accentColor})`,
                  }}
                />
                <span
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.serifItalic,
                    fontStyle: 'italic',
                    fontWeight: 400,
                    fontSize: px(92),
                    letterSpacing: '0.02em',
                    color: props.accentColor,
                    textShadow: `0 0 ${px(38)}px ${hexToRgba(props.accentColor, 0.45)}, 0 ${px(10)}px ${px(34)}px rgba(0,0,0,0.95)`,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {props.connectorWord}
                </span>
                <span
                  style={{
                    width: px(96 * connectorIn),
                    height: Math.max(1, px(1)),
                    background: `linear-gradient(90deg, ${props.accentColor}, transparent)`,
                  }}
                />
              </div>
            </div>
          )}

          {/* ACT 2: Effect / Resolution Editorial Headline + Single Micro Datum */}
          {frame >= FLOW_BEATS.effectTextIn - 2 && (
            <div style={{ position: 'absolute', ...act2TextBox }}>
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
                    color: props.accentColor,
                    opacity: effectMetricP,
                    textShadow: `0 0 ${px(18)}px ${hexToRgba(props.accentColor, 0.44)}`,
                  }}
                >
                  {props.connectorWord}
                </span>
                <EditorialMicroLabel
                  text={props.effectTag}
                  enterFrame={FLOW_BEATS.effectTextIn}
                  accentDot={false}
                  accentColor={props.accentColor}
                  pacing={props.pacing}
                />
              </div>

              <EditorialHeadline
                text={props.effectHeadline}
                enterFrame={FLOW_BEATS.effectTextIn + 3}
                size={86}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={800}
              />

              {props.effectMetric && (
                <>
                  <div
                    style={{
                      marginTop: px(26),
                      marginBottom: px(18),
                      width: px(155 * effectMetricP),
                      height: Math.max(1, px(1)),
                      background: `linear-gradient(90deg, ${props.accentColor}, ${EDITORIAL_V3.colors.hairline})`,
                    }}
                  />
                  <EditorialMicroDatum
                    text={props.effectMetric}
                    enterFrame={FLOW_BEATS.effectTextIn + 10}
                    accentColor={props.accentColor}
                    pacing={props.pacing}
                  />
                </>
              )}
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER */}
      <AbsoluteFill>
        {frame >= FLOW_BEATS.particleLaunch - 2 && (
          <svg
            viewBox="-800 0 3400 1080"
            style={{
              position: 'absolute',
              left: px(-800),
              top: 0,
              width: px(3400),
              height: px(1080),
              overflow: 'visible',
              pointerEvents: 'none',
            }}
          >
            <defs>
              <linearGradient id="ce-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(245, 247, 250, 0.16)" />
                <stop offset="48%" stopColor={hexToRgba(props.accentColor, 0.85)} />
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

            <path
              d={`M ${streamP0.x} ${streamP0.y} C ${streamP1.x} ${streamP1.y}, ${streamP2.x} ${streamP2.y}, ${streamP3.x} ${streamP3.y}`}
              fill="none"
              stroke="url(#ce-arc-grad)"
              strokeWidth={1.35}
              strokeDasharray={1600}
              strokeDashoffset={1600 * (1 - clamp(arcDraw, 0, 1))}
              opacity={arcFadeOut}
            />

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

                const cx = cubicBezier(clampedT, streamP0.x, streamP1.x, streamP2.x, streamP3.x);
                const cy =
                  cubicBezier(clampedT, streamP0.y, streamP1.y, streamP2.y, streamP3.y) + wobble;

                const tx = cubicBezier(tailT, streamP0.x, streamP1.x, streamP2.x, streamP3.x);
                const ty =
                  cubicBezier(tailT, streamP0.y, streamP1.y, streamP2.y, streamP3.y) + tailWobble;

                const color = p.isAccent ? props.accentColor : EDITORIAL_V3.colors.inkPrimary;

                return (
                  <g key={p.id} opacity={envelope * 0.92}>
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
                    <circle cx={cx} cy={cy} r={p.size * 0.65} fill={color} />
                  </g>
                );
              })}
            </g>

            {impactRingProg > 0 && impactRingProg < 1 && (
              <g opacity={(1 - impactRingProg) * 0.68}>
                <circle
                  cx={anchors.target.x}
                  cy={anchors.target.y + targetFloatY}
                  r={80 + impactRingProg * 360}
                  fill="none"
                  stroke={props.accentColor}
                  strokeWidth={1.2}
                />
                <circle
                  cx={anchors.target.x}
                  cy={anchors.target.y + targetFloatY}
                  r={45 + impactRingProg * 240}
                  fill="none"
                  stroke={EDITORIAL_V3.colors.hairline}
                  strokeWidth={1}
                />
              </g>
            )}
          </svg>
        )}

        {/* SOURCE OBJECT */}
        <div
          style={{
            position: 'absolute',
            left: px(anchors.source.x - anchors.source.w / 2),
            top: px(anchors.source.y - anchors.source.h / 2 + sourceFloatY),
            width: px(anchors.source.w),
            height: px(anchors.source.h),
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
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        </div>

        <div
          style={{
            position: 'absolute',
            left: px(anchors.source.x - 210),
            top: px(anchors.source.y + 280),
            width: px(420),
            height: px(64),
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.68) 0%, transparent 74%)',
            opacity: sourceOpacity * 0.85,
            filter: `blur(${px(18 + sourceBlur)}px)`,
          }}
        />

        {/* TARGET OBJECT */}
        <div
          style={{
            position: 'absolute',
            left: px(anchors.target.x - 360),
            top: px(anchors.target.y - 290 + targetFloatY),
            width: px(720),
            height: px(580),
            borderRadius: '50%',
            background: `radial-gradient(ellipse at 50% 48%, ${hexToRgba(props.accentColor, 0.14)} 0%, rgba(190, 218, 250, 0.08) 40%, transparent 72%)`,
            opacity: clamp(camNow.focusDepth, 0, 1) * 0.9,
            filter: `blur(${px(38)}px)`,
            mixBlendMode: 'screen',
          }}
        />

        <div
          style={{
            position: 'absolute',
            left: px(anchors.target.x - anchors.target.w / 2),
            top: px(anchors.target.y - anchors.target.h / 2 + targetFloatY),
            width: px(anchors.target.w),
            height: px(anchors.target.h),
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
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        </div>

        <div
          style={{
            position: 'absolute',
            left: px(anchors.target.x - 240),
            top: px(anchors.target.y + 265),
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
