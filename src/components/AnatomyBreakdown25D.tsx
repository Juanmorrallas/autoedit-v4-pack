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
  getCameraStyleDrift,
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

export const ANATOMY_BREAKDOWN_DURATION = 300; // 10.0s @ 30fps

export const AnatomyZoneSchema = z.object({
  id: z.string().default('z1'),
  /** Normalized horizontal coordinate on the object image (0 = left edge, 1 = right edge) */
  x: z.number().min(0.05).max(0.95),
  /** Normalized vertical coordinate on the object image (0 = top edge, 1 = bottom edge) */
  y: z.number().min(0.05).max(0.95),
  /** Side of screen where the 1px hairline leader & floating copy expand */
  calloutSide: z.enum(['left', 'right']).default('right'),
  /** Camera zoom factor when inspecting this zone */
  zoom: z.number().min(1.15).max(2.1).default(1.54),
  /** Micro uppercase label above the callout headline (max ~3 words) */
  microLabel: z.string(),
  /** Punchy editorial callout title (wrap impact words in *asterisks* for italic serif accent) */
  title: z.string(),
  /** Crisp technical micro-datum (e.g. "T1.5", "300°", "±0.01MM") */
  metric: z.string().optional(),
  /** Optional short 2-4 word technical tag (Apple Keynote rule: NO 2-line paragraphs) */
  microTag: z.string().max(48).optional(),
});

export type AnatomyZone = z.infer<typeof AnatomyZoneSchema>;

export const AnatomyBreakdown25DSchema = z.object({
  ...parametricStageFields,
  /** Flip all callout sides horizontally to avoid visual repetition across episodes */
  mirror: z.boolean().default(false),
  /** Transparent PNG asset URL (Nano Banana 3 + rembg or local demo PNG) */
  assetUrl: z.string().min(1),
  /** Uppercase thin micro-label for establishing title */
  categoryLabel: z.string().default('DISECCIÓN EN DETALLE'),
  /** Main editorial headline (*word* renders in Italic Serif accent) */
  headline: z.string().default('LO QUE NADIE *VE*'),
  /** Optional subtle corner telemetry label */
  telemetryLabel: z.string().default('SEQ 01 // ANATOMY 2.5D'),
  /** Exactly 3 inspection zones for the dynamic camera choreography */
  zones: z.tuple([AnatomyZoneSchema, AnatomyZoneSchema, AnatomyZoneSchema]),
  /** Hero object scale multiplier (default 1.0) */
  objectScale: z.number().min(0.6).max(1.4).default(1.0),
  /** Subtle volumetric beam intensity */
  beamIntensity: z.number().min(0.2).max(1.5).default(1.08),
});

export type AnatomyBreakdown25DProps = z.infer<typeof AnatomyBreakdown25DSchema>;

export const defaultAnatomyBreakdown25DProps: AnatomyBreakdown25DProps = {
  moodPreset: 'industrial-tech',
  layout: 'left',
  cameraStyle: 'whip-pan',
  lightOrigin: 'top-center',
  accentColor: '#FF2E2E',
  pacing: 'editorial',
  mirror: false,
  assetUrl: './demo/camera-lens.png',
  categoryLabel: 'ANATOMÍA · 35MM',
  headline: 'LO QUE NADIE *VE*',
  telemetryLabel: 'SEQ 01 // ANATOMY 2.5D',
  objectScale: 1.0,
  beamIntensity: 1.08,
  zones: [
    {
      id: 'front-optics',
      x: 0.36,
      y: 0.5,
      calloutSide: 'left',
      zoom: 1.56,
      microLabel: '01 // CRISTAL FRONTAL',
      title: 'LUZ EN *OSCURIDAD*',
      metric: 'T1.5',
      microTag: 'APERTURA REAL',
    },
    {
      id: 'focus-gears',
      x: 0.61,
      y: 0.44,
      calloutSide: 'right',
      zoom: 1.58,
      microLabel: '02 // ANILLO MECÁNICO',
      title: 'ENFOQUE *EXACTO*',
      metric: '300°',
      microTag: 'RECORRIDO FRESADO',
    },
    {
      id: 'rear-mount',
      x: 0.78,
      y: 0.49,
      calloutSide: 'right',
      zoom: 1.62,
      microLabel: '03 // MONTURA ACERO',
      title: 'CERO *HOLGURA*',
      metric: '±0.01MM',
      microTag: 'TOLERANCIA CERRADA',
    },
  ],
};

// Beat timing keyframes (30fps, total 300 frames)
const BEATS = {
  introEnd: 46,
  z1Start: 46,
  z1Lock: 58,
  z2Start: 118,
  z2Lock: 130,
  z3Start: 190,
  z3Lock: 202,
  outroStart: 256,
} as const;

export function getAnatomyBreakdownSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ab-intro-focus', 4, fps, 'rack_focus', 0.65, 'Entrada con rack focus inicial'),
    createSfxCue('ab-pan-z1', BEATS.z1Start, fps, 'whoosh_whip', 0.82, 'Acercamiento a Zona 01'),
    createSfxCue('ab-tick-z1', BEATS.z1Lock, fps, 'callout_tick', 0.72, 'Despliegue guía Zona 01'),
    createSfxCue('ab-pan-z2', BEATS.z2Start, fps, 'whoosh_whip', 0.88, 'Paneo elástico a Zona 02'),
    createSfxCue('ab-tick-z2', BEATS.z2Lock, fps, 'callout_tick', 0.75, 'Despliegue guía Zona 02'),
    createSfxCue('ab-pan-z3', BEATS.z3Start, fps, 'whoosh_whip', 0.88, 'Paneo macro a Zona 03'),
    createSfxCue('ab-tick-z3', BEATS.z3Lock, fps, 'callout_tick', 0.78, 'Despliegue guía Zona 03'),
    createSfxCue('ab-outro-pull', BEATS.outroStart, fps, 'whoosh_soft', 0.7, 'Retiro panorámico final'),
  ];
}

const HERO_BOX = {
  centerX: 960,
  centerY: 560,
  width: 780,
  height: 620,
} as const;

function resolveCalloutSide(zone: AnatomyZone, mirror: boolean): 'left' | 'right' {
  if (!mirror) return zone.calloutSide;
  return zone.calloutSide === 'right' ? 'left' : 'right';
}

function computeZoneTargetPose(
  zone: AnatomyZone,
  objectScale: number,
  mirror: boolean,
  layout: AnatomyBreakdown25DProps['layout']
): { camX: number; camY: number; zoom: number; worldX: number; worldY: number } {
  const heroW = HERO_BOX.width * objectScale;
  const heroH = HERO_BOX.height * objectScale;
  const worldX = HERO_BOX.centerX + (zone.x - 0.5) * heroW;
  const worldY = HERO_BOX.centerY + (zone.y - 0.5) * heroH;

  const side = resolveCalloutSide(zone, mirror);
  const desiredScreenX = side === 'right' ? 580 : 1310;
  const desiredScreenY = layout === 'diagonal' ? (side === 'right' ? 590 : 500) : 545;

  const zoom = zone.zoom;
  const camX = 960 + (worldX - 960) * zoom - desiredScreenX;
  const camY = 540 + (worldY - 540) * zoom - desiredScreenY;

  return { camX, camY, zoom, worldX, worldY };
}

function evaluateCameraAtFrame(
  f: number,
  fps: number,
  props: AnatomyBreakdown25DProps
): { x: number; y: number; zoom: number; rotateZ: number; focusDepth: number } {
  const springs = getSpringsForPacing(props.pacing);
  const panSpring = props.cameraStyle === 'push-in' ? springs.cameraGlide : springs.whipPan;

  const z1 = computeZoneTargetPose(props.zones[0], props.objectScale, props.mirror, props.layout);
  const z2 = computeZoneTargetPose(props.zones[1], props.objectScale, props.mirror, props.layout);
  const z3 = computeZoneTargetPose(props.zones[2], props.objectScale, props.mirror, props.layout);

  const pZ1 = spring({ frame: Math.max(0, f - BEATS.z1Start), fps, config: panSpring });
  const pZ2 = spring({ frame: Math.max(0, f - BEATS.z2Start), fps, config: panSpring });
  const pZ3 = spring({ frame: Math.max(0, f - BEATS.z3Start), fps, config: panSpring });
  const pOut = spring({
    frame: Math.max(0, f - BEATS.outroStart),
    fps,
    config: springs.cameraGlide,
  });

  const introPush = interpolate(f, [0, BEATS.introEnd], [0.92, 1.04], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const holdDrift1 = interpolate(f, [BEATS.z1Start, BEATS.z2Start], [0, 0.055], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const holdDrift2 = interpolate(f, [BEATS.z2Start, BEATS.z3Start], [0, 0.055], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const holdDrift3 = interpolate(f, [BEATS.z3Start, BEATS.outroStart], [0, 0.05], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const outroDrift = interpolate(f, [BEATS.outroStart, ANATOMY_BREAKDOWN_DURATION], [0, -0.04], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Parametric intro framing offset based on `layout`
  const introOffsetX =
    props.layout === 'right' ? 95 : props.layout === 'left' ? -60 : props.layout === 'split' ? -110 : 0;
  const introOffsetY = props.layout === 'center' ? -45 : 16;

  let x = introOffsetX;
  let y = introOffsetY;
  let zoom = introPush;
  let rotateZ = props.layout === 'diagonal' ? -1.4 : -0.5;

  const s0 = resolveCalloutSide(props.zones[0], props.mirror);
  const s1 = resolveCalloutSide(props.zones[1], props.mirror);
  const s2 = resolveCalloutSide(props.zones[2], props.mirror);

  x = lerp(x, z1.camX, pZ1);
  y = lerp(y, z1.camY, pZ1);
  zoom = lerp(zoom, z1.zoom + holdDrift1, pZ1);
  rotateZ = lerp(rotateZ, s0 === 'left' ? 0.9 : -0.9, pZ1);

  x = lerp(x, z2.camX, pZ2);
  y = lerp(y, z2.camY, pZ2);
  zoom = lerp(zoom, z2.zoom + holdDrift2, pZ2);
  rotateZ = lerp(rotateZ, s1 === 'left' ? 0.8 : -0.8, pZ2);

  x = lerp(x, z3.camX, pZ3);
  y = lerp(y, z3.camY, pZ3);
  zoom = lerp(zoom, z3.zoom + holdDrift3, pZ3);
  rotateZ = lerp(rotateZ, s2 === 'left' ? 0.85 : -0.85, pZ3);

  x = lerp(x, 0, pOut);
  y = lerp(y, -10, pOut);
  zoom = lerp(zoom, 1.0 + outroDrift, pOut);
  rotateZ = lerp(rotateZ, 0.2, pOut);

  const introFocus = interpolate(f, [0, 26], [1.1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const panBreath =
    Math.sin(clamp((f - BEATS.z1Start) / 18, 0, 1) * Math.PI) * 0.25 +
    Math.sin(clamp((f - BEATS.z2Start) / 18, 0, 1) * Math.PI) * 0.35 +
    Math.sin(clamp((f - BEATS.z3Start) / 18, 0, 1) * Math.PI) * 0.35;

  return { x, y, zoom, rotateZ, focusDepth: introFocus + panBreath };
}

export const AnatomyBreakdown25D: React.FC<AnatomyBreakdown25DProps> = (rawProps) => {
  const props = useMemo(
    () => AnatomyBreakdown25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing);

  const camNow = evaluateCameraAtFrame(frame, fps, props);
  const camPrev = evaluateCameraAtFrame(Math.max(0, frame - 1), fps, props);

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
  const durationSec = durationInFrames / fps;
  const floatY = Math.sin(t * 1.45) * 9;
  const floatRotY = Math.sin(t * 0.72) * 3.8;
  const floatRotX = Math.cos(t * 0.62) * 2.2;

  const heroEnter = spring({ frame, fps, config: springs.cameraGlide });
  const heroDofBlur = clamp(camNow.focusDepth * 11, 0, 14);

  const introHeadlineOut = interpolate(frame, [36, 50], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const outroHeadlineIn = spring({
    frame: Math.max(0, frame - BEATS.outroStart - 8),
    fps,
    config: springs.textReveal,
  });

  const heroW = HERO_BOX.width * props.objectScale;
  const heroH = HERO_BOX.height * props.objectScale;

  // Match Stage25D exact camera transform (including cameraStyle drift) so 1px leaders lock pixel-perfectly
  const drift = getCameraStyleDrift(props.cameraStyle, t, durationSec);

  const projectAnchorToScreen = (zone: AnatomyZone) => {
    const worldX = HERO_BOX.centerX + (zone.x - 0.5) * heroW;
    const worldY = HERO_BOX.centerY + floatY + (zone.y - 0.5) * heroH;

    const totalCamX = camNow.x + drift.dx;
    const totalCamY = camNow.y + drift.dy;
    const totalZoom = camNow.zoom * (1 + drift.dZoom);
    const rad = ((camNow.rotateZ + drift.dRot) * Math.PI) / 180;

    const dx = (worldX - 960) * totalZoom;
    const dy = (worldY - 540) * totalZoom;
    const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);

    return {
      x: 960 - totalCamX + rx,
      y: 540 - totalCamY + ry,
    };
  };

  const zoneWindows = [
    { start: BEATS.z1Lock, end: BEATS.z2Start - 4 },
    { start: BEATS.z2Lock, end: BEATS.z3Start - 4 },
    { start: BEATS.z3Lock, end: BEATS.outroStart - 4 },
  ];

  // Parametric establishing title alignment driven by `layout`
  const introTitleStyle: React.CSSProperties =
    props.layout === 'right'
      ? { top: px(88), right: px(96), textAlign: 'right' }
      : props.layout === 'center'
        ? { top: px(78), left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }
        : { top: px(88), left: px(96), textAlign: 'left' };

  const introAlign =
    props.layout === 'right' ? 'right' : props.layout === 'center' ? 'center' : 'left';

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={0.36}
      particleSeed={4108}
      filterPrefix="ab25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Intro Establishing Editorial Title (Apple Keynote punch — ZERO paragraphs, ZERO box) */}
          {introHeadlineOut > 0.01 && (
            <div
              style={{
                position: 'absolute',
                ...introTitleStyle,
                opacity: introHeadlineOut,
                transform: `translate3d(0, ${px((1 - introHeadlineOut) * -22)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.categoryLabel}
                enterFrame={4}
                align={introAlign}
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(16) }}
              />
              <EditorialHeadline
                text={props.headline}
                enterFrame={8}
                size={76}
                align={introAlign}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={860}
              />
            </div>
          )}

          {/* Outro Summary Title */}
          {frame >= BEATS.outroStart && (
            <div
              style={{
                position: 'absolute',
                bottom: px(78),
                ...(props.layout === 'right'
                  ? { right: px(96), textAlign: 'right' }
                  : props.layout === 'center'
                    ? { left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }
                    : { left: px(96), textAlign: 'left' }),
                opacity: outroHeadlineIn,
                transform: `translate3d(0, ${px((1 - outroHeadlineIn) * 24)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.categoryLabel}
                enterFrame={BEATS.outroStart + 4}
                align={introAlign}
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(12) }}
              />
              <EditorialHeadline
                text={props.headline}
                enterFrame={BEATS.outroStart + 8}
                size={60}
                align={introAlign}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={960}
              />
            </div>
          )}

          {/* Precision 1px Hairline Callouts & Minimal Anchor Nodes */}
          {props.zones.map((zone, idx) => {
            const win = zoneWindows[idx];
            const anchor = projectAnchorToScreen(zone);
            const side = resolveCalloutSide(zone, props.mirror);
            const isRight = side === 'right';

            const enterP = spring({
              frame: Math.max(0, frame - win.start),
              fps,
              config: springs.lineDraw,
            });
            const nodePop = spring({
              frame: Math.max(0, frame - (win.start - 4)),
              fps,
              config: springs.microLock,
            });
            const exitP = interpolate(frame, [win.end - 6, win.end + 4], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });

            const isOutroConstellation = frame >= BEATS.outroStart + 6;
            const outroPinOpacity = isOutroConstellation
              ? spring({
                  frame: Math.max(0, frame - (BEATS.outroStart + 6 + idx * 4)),
                  fps,
                  config: springs.microLock,
                }) * 0.72
              : 0;

            const activeVisibility = frame >= win.start - 5 ? enterP * exitP : 0;
            const showFullCallout = activeVisibility > 0.01;

            const elbowX = isRight
              ? Math.max(anchor.x + 185, 1085)
              : Math.min(anchor.x - 185, 835);
            const elbowY = clamp(anchor.y - 68, 220, 820);
            const endX = isRight ? 1810 : 110;

            const seg1Len = Math.hypot(elbowX - anchor.x, elbowY - anchor.y);
            const seg2Len = Math.abs(endX - elbowX);
            const totalLen = seg1Len + seg2Len;
            const dashOffset = totalLen * (1 - clamp(enterP, 0, 1));

            const pulseCycle = ((frame - win.start) % 45) / 45;
            const pulseRadius = 7 + pulseCycle * 22;
            const pulseOpacity = (1 - pulseCycle) * 0.45 * activeVisibility;

            const textAnchorLeft = isRight ? Math.max(1135, elbowX + 36) : 110;
            const textWidth = isRight
              ? Math.max(460, 1810 - textAnchorLeft)
              : Math.max(460, Math.min(670, elbowX - 36 - textAnchorLeft));

            const microDatumLine = [zone.metric, zone.microTag].filter(Boolean).join(' · ');

            return (
              <React.Fragment key={zone.id}>
                {(showFullCallout || outroPinOpacity > 0.02) && (
                  <svg
                    viewBox="0 0 1920 1080"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      overflow: 'visible',
                    }}
                  >
                    <g
                      opacity={Math.max(
                        frame >= win.start - 5 ? nodePop * exitP : 0,
                        outroPinOpacity
                      )}
                    >
                      {showFullCallout && (
                        <circle
                          cx={anchor.x}
                          cy={anchor.y}
                          r={pulseRadius}
                          fill="none"
                          stroke={props.accentColor}
                          strokeWidth={1}
                          opacity={pulseOpacity}
                        />
                      )}
                      <circle
                        cx={anchor.x}
                        cy={anchor.y}
                        r={10 * (showFullCallout ? nodePop : 0.85)}
                        fill="none"
                        stroke={EDITORIAL_V3.colors.hairline}
                        strokeWidth={1}
                      />
                      <line
                        x1={anchor.x - 16}
                        y1={anchor.y}
                        x2={anchor.x - 12}
                        y2={anchor.y}
                        stroke={EDITORIAL_V3.colors.hairline}
                        strokeWidth={1}
                      />
                      <line
                        x1={anchor.x + 12}
                        y1={anchor.y}
                        x2={anchor.x + 16}
                        y2={anchor.y}
                        stroke={EDITORIAL_V3.colors.hairline}
                        strokeWidth={1}
                      />
                      <circle cx={anchor.x} cy={anchor.y} r={3.5} fill={props.accentColor} />
                    </g>

                    {showFullCallout && (
                      <g opacity={exitP}>
                        <path
                          d={`M ${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)} L ${elbowX.toFixed(1)} ${elbowY.toFixed(1)} L ${endX.toFixed(1)} ${elbowY.toFixed(1)}`}
                          fill="none"
                          stroke={EDITORIAL_V3.colors.hairline}
                          strokeWidth={1.15}
                          strokeDasharray={totalLen}
                          strokeDashoffset={dashOffset}
                          strokeLinecap="square"
                        />
                        <circle
                          cx={endX}
                          cy={elbowY}
                          r={2.2}
                          fill={EDITORIAL_V3.colors.inkPrimary}
                          opacity={clamp((enterP - 0.72) * 3.5, 0, 0.85)}
                        />
                      </g>
                    )}
                  </svg>
                )}

                {/* Apple Keynote Callout: Short punchy headline above 1px hairline + max 1 micro technical datum below */}
                {showFullCallout && (
                  <>
                    <div
                      style={{
                        position: 'absolute',
                        left: px(textAnchorLeft),
                        bottom: px(1080 - elbowY + 18),
                        width: px(Math.min(640, textWidth)),
                        textAlign: isRight ? 'left' : 'right',
                        opacity: exitP,
                      }}
                    >
                      <EditorialMicroLabel
                        text={zone.microLabel}
                        enterFrame={win.start + 3}
                        align={isRight ? 'left' : 'right'}
                        accentDot={true}
                        accentColor={props.accentColor}
                        pacing={props.pacing}
                        style={{ marginBottom: px(12) }}
                      />

                      <EditorialHeadline
                        text={zone.title}
                        enterFrame={win.start + 5}
                        size={58}
                        align={isRight ? 'left' : 'right'}
                        accentColor={props.accentColor}
                        pacing={props.pacing}
                        maxWidth={640}
                      />
                    </div>

                    {microDatumLine && (
                      <div
                        style={{
                          position: 'absolute',
                          left: px(textAnchorLeft),
                          top: px(elbowY + 18),
                          width: px(Math.min(640, textWidth)),
                          textAlign: isRight ? 'left' : 'right',
                          opacity: exitP,
                        }}
                      >
                        <EditorialMicroDatum
                          text={microDatumLine}
                          enterFrame={win.start + 10}
                          align={isRight ? 'left' : 'right'}
                          accentColor={props.accentColor}
                          pacing={props.pacing}
                        />
                      </div>
                    )}
                  </>
                )}
              </React.Fragment>
            );
          })}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER */}
      <AbsoluteFill>
        <div
          style={{
            position: 'absolute',
            left: px(HERO_BOX.centerX - 300 * props.objectScale),
            top: px(HERO_BOX.centerY + 285 * props.objectScale),
            width: px(600 * props.objectScale),
            height: px(78 * props.objectScale),
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.25) 48%, transparent 75%)',
            transform: `scale(${(1 - floatY * 0.004).toFixed(3)})`,
            opacity: heroEnter * 0.88,
            filter: `blur(${px(18 + heroDofBlur)}px)`,
          }}
        />

        <div
          style={{
            position: 'absolute',
            left: px(HERO_BOX.centerX - 360 * props.objectScale),
            top: px(HERO_BOX.centerY - 300 * props.objectScale + floatY * 0.6),
            width: px(720 * props.objectScale),
            height: px(600 * props.objectScale),
            borderRadius: '50%',
            background: `radial-gradient(ellipse at 50% 42%, rgba(205, 224, 248, 0.12) 0%, ${hexToRgba(props.accentColor, 0.04)} 42%, transparent 70%)`,
            opacity: heroEnter,
            filter: `blur(${px(36)}px)`,
            mixBlendMode: 'screen',
          }}
        />

        <div
          style={{
            position: 'absolute',
            left: px(HERO_BOX.centerX - heroW / 2),
            top: px(HERO_BOX.centerY - heroH / 2 + floatY),
            width: px(heroW),
            height: px(heroH),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: heroEnter,
            transform: `scale(${(0.92 + heroEnter * 0.08).toFixed(4)}) rotateY(${floatRotY.toFixed(2)}deg) rotateX(${floatRotX.toFixed(2)}deg)`,
            filter:
              heroDofBlur > 0.25
                ? `blur(${px(heroDofBlur).toFixed(2)}px) drop-shadow(0 ${px(28)}px ${px(48)}px rgba(0,0,0,0.75))`
                : `drop-shadow(0 ${px(28)}px ${px(48)}px rgba(0,0,0,0.75))`,
          }}
        >
          <Img
            src={resolveAssetUrl(props.assetUrl)}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </div>
      </AbsoluteFill>
    </Stage25D>
  );
};
