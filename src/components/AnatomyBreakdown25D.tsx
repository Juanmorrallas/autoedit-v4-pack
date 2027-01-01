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
  zoom: z.number().min(1.15).max(2.1).default(1.52),
  /** Micro uppercase label above the callout headline */
  microLabel: z.string(),
  /** Editorial callout title (wrap impact words in *asterisks* for red italic serif) */
  title: z.string(),
  /** Concise technical or storytelling note (no card background) */
  detail: z.string(),
  /** Optional short telemetry value (e.g. "T1.5", "0.01mm", "300°") */
  metric: z.string().optional(),
});

export type AnatomyZone = z.infer<typeof AnatomyZoneSchema>;

export const AnatomyBreakdown25DSchema = z.object({
  /** Transparent PNG asset URL (Nano Banana 3 + rembg or local demo PNG) */
  assetUrl: z.string().min(1),
  /** Uppercase thin micro-label for establishing title */
  categoryLabel: z.string().default('DISECCIÓN EN DETALLE'),
  /** Main editorial headline (*word* renders in Italic Serif Infrared Red) */
  headline: z.string().default('LO QUE NADIE *VE A SIMPLE VISTA*'),
  /** Optional subtle corner telemetry label */
  telemetryLabel: z.string().default('AUTOEDIT // ANATOMY 2.5D'),
  /** Exactly 3 inspection zones for the dynamic camera choreography */
  zones: z.tuple([AnatomyZoneSchema, AnatomyZoneSchema, AnatomyZoneSchema]),
  /** Hero object scale multiplier (default 1.0) */
  objectScale: z.number().min(0.6).max(1.4).default(1.0),
  /** Subtle volumetric beam intensity */
  beamIntensity: z.number().min(0.2).max(1.5).default(1.05),
});

export type AnatomyBreakdown25DProps = z.infer<typeof AnatomyBreakdown25DSchema>;

export const defaultAnatomyBreakdown25DProps: AnatomyBreakdown25DProps = {
  assetUrl: './demo/camera-lens.png',
  categoryLabel: 'ANATOMÍA DEL DETALLE',
  headline: 'LO QUE NADIE *VE A SIMPLE VISTA*',
  telemetryLabel: 'SEQ 01 // ANATOMY 2.5D',
  objectScale: 1.0,
  beamIntensity: 1.08,
  zones: [
    {
      id: 'front-optics',
      x: 0.36,
      y: 0.50,
      calloutSide: 'left',
      zoom: 1.56,
      microLabel: '01 // CRISTAL FRONTAL',
      title: 'LUZ REAL EN *OSCURIDAD*',
      detail:
        'Un elemento frontal amplio recoge detalle limpio sin forzar el sensor ni ensuciar las sombras.',
      metric: 'T1.5',
    },
    {
      id: 'focus-gears',
      x: 0.61,
      y: 0.44,
      calloutSide: 'right',
      zoom: 1.58,
      microLabel: '02 // ANILLO MECÁNICO',
      title: 'PRECISIÓN SIN *ADIVINAR*',
      detail:
        'Recorrido mecánico largo y engranajes fresados para clavar el enfoque milímetro a milímetro.',
      metric: '300°',
    },
    {
      id: 'rear-mount',
      x: 0.78,
      y: 0.49,
      calloutSide: 'right',
      zoom: 1.62,
      microLabel: '03 // ANCLAJE DE ACERO',
      title: 'CERO HOLGURA EN *ACCIÓN*',
      detail:
        'Montura mecanizada con tolerancias cerradas que resiste golpes, frío y rodajes reales en campo.',
      metric: '±0.01mm',
    },
  ],
};

// Beat timing keyframes (30fps, total 300 frames)
const BEATS = {
  introEnd: 48,
  z1Start: 48,
  z1Lock: 60,
  z2Start: 120,
  z2Lock: 132,
  z3Start: 192,
  z3Lock: 204,
  outroStart: 256,
} as const;

/**
 * Returns exact SFX cue timestamps so AutoEdit V3 can automatically place
 * whooshes, rack-focus textures, and hairline ticks in the audio timeline.
 */
export function getAnatomyBreakdownSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ab-intro-focus', 4, fps, 'rack_focus', 0.65, 'Entrada con rack focus inicial'),
    createSfxCue('ab-pan-z1', BEATS.z1Start, fps, 'whoosh_whip', 0.82, 'Acercamiento a Zona 01'),
    createSfxCue('ab-tick-z1', BEATS.z1Lock, fps, 'callout_tick', 0.72, 'Despliegue guía Zona 01'),
    createSfxCue('ab-pan-z2', BEATS.z2Start, fps, 'whoosh_whip', 0.88, 'Paneo elástico a Zona 02'),
    createSfxCue('ab-tick-z2', BEATS.z2Lock, fps, 'callout_tick', 0.75, 'Despliegue guía Zona 02'),
    createSfxCue('ab-pan-z3', BEATS.z3Start, fps, 'whoosh_whip', 0.88, 'Paneo macro a Zona 03'),
    createSfxCue('ab-tick-z3', BEATS.z3Lock, fps, 'callout_tick', 0.78, 'Despliegue guía Zona 03'),
    createSfxCue('ab-outro-pull', BEATS.outroStart, fps, 'whoosh_soft', 0.70, 'Retiro panorámico final'),
  ];
}

// Base 1920x1080 hero stage bounding box for the floating PNG object
const HERO_BOX = {
  centerX: 960,
  centerY: 565,
  width: 780,
  height: 620,
} as const;

function computeZoneTargetPose(
  zone: AnatomyZone,
  objectScale: number
): { camX: number; camY: number; zoom: number; worldX: number; worldY: number } {
  const heroW = HERO_BOX.width * objectScale;
  const heroH = HERO_BOX.height * objectScale;
  const worldX = HERO_BOX.centerX + (zone.x - 0.5) * heroW;
  const worldY = HERO_BOX.centerY + (zone.y - 0.5) * heroH;

  // Frame the inspected anchor point cleanly opposite the callout text side
  // so the 1px leader line clears the object silhouette into pure dark negative space
  const desiredScreenX = zone.calloutSide === 'right' ? 580 : 1310;
  const desiredScreenY = 545;

  const zoom = zone.zoom;
  const camX = 960 + (worldX - 960) * zoom - desiredScreenX;
  const camY = 540 + (worldY - 540) * zoom - desiredScreenY;

  return { camX, camY, zoom, worldX, worldY };
}

function evaluateCameraAtFrame(
  f: number,
  fps: number,
  zones: [AnatomyZone, AnatomyZone, AnatomyZone],
  objectScale: number
): { x: number; y: number; zoom: number; rotateZ: number; focusDepth: number } {
  const z1 = computeZoneTargetPose(zones[0], objectScale);
  const z2 = computeZoneTargetPose(zones[1], objectScale);
  const z3 = computeZoneTargetPose(zones[2], objectScale);

  const pZ1 = spring({
    frame: Math.max(0, f - BEATS.z1Start),
    fps,
    config: EDITORIAL_V3.springs.whipPan,
  });
  const pZ2 = spring({
    frame: Math.max(0, f - BEATS.z2Start),
    fps,
    config: EDITORIAL_V3.springs.whipPan,
  });
  const pZ3 = spring({
    frame: Math.max(0, f - BEATS.z3Start),
    fps,
    config: EDITORIAL_V3.springs.whipPan,
  });
  const pOut = spring({
    frame: Math.max(0, f - BEATS.outroStart),
    fps,
    config: EDITORIAL_V3.springs.cameraGlide,
  });

  // Base continuous push-in drift during holds so camera is NEVER static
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

  // Sequential interpolation chain across the 5 camera states
  let x = 0;
  let y = 16;
  let zoom = introPush;
  let rotateZ = -0.6;

  // Intro -> Zone 1
  x = lerp(x, z1.camX, pZ1);
  y = lerp(y, z1.camY, pZ1);
  zoom = lerp(zoom, z1.zoom + holdDrift1, pZ1);
  rotateZ = lerp(rotateZ, zones[0].calloutSide === 'left' ? 0.9 : -0.9, pZ1);

  // Zone 1 -> Zone 2
  x = lerp(x, z2.camX, pZ2);
  y = lerp(y, z2.camY, pZ2);
  zoom = lerp(zoom, z2.zoom + holdDrift2, pZ2);
  rotateZ = lerp(rotateZ, zones[1].calloutSide === 'left' ? 0.8 : -0.8, pZ2);

  // Zone 2 -> Zone 3
  x = lerp(x, z3.camX, pZ3);
  y = lerp(y, z3.camY, pZ3);
  zoom = lerp(zoom, z3.zoom + holdDrift3, pZ3);
  rotateZ = lerp(rotateZ, zones[2].calloutSide === 'left' ? 0.85 : -0.85, pZ3);

  // Zone 3 -> Wide Pullback Outro
  x = lerp(x, 0, pOut);
  y = lerp(y, -12, pOut);
  zoom = lerp(zoom, 1.0 + outroDrift, pOut);
  rotateZ = lerp(rotateZ, 0.2, pOut);

  // Optical rack focus pull on intro & tiny focus-breathe during rapid whip-pans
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
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();

  // Compute current & previous frame camera state for real velocity-driven motion blur
  const camNow = evaluateCameraAtFrame(frame, fps, props.zones, props.objectScale);
  const camPrev = evaluateCameraAtFrame(
    Math.max(0, frame - 1),
    fps,
    props.zones,
    props.objectScale
  );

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

  // Hero object 2.5D floating motion + intro entrance
  const t = frame / fps;
  const floatY = Math.sin(t * 1.45) * 9;
  const floatRotY = Math.sin(t * 0.72) * 3.8;
  const floatRotX = Math.cos(t * 0.62) * 2.2;

  const heroEnter = spring({
    frame,
    fps,
    config: EDITORIAL_V3.springs.cameraGlide,
  });

  // Rack focus blur applied to the hero object itself during intro pull & pan focus-breath
  const heroDofBlur = clamp(camNow.focusDepth * 11, 0, 14);

  // Establishing headline visibility (present during intro, fades out smoothly before Zone 1, returns subtly on Outro)
  const introHeadlineOut = interpolate(frame, [38, 52], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const outroHeadlineIn = spring({
    frame: Math.max(0, frame - BEATS.outroStart - 8),
    fps,
    config: EDITORIAL_V3.springs.textReveal,
  });

  // Helper to project a zone's exact world point onto crisp 1920x1080 screen coordinates
  const heroW = HERO_BOX.width * props.objectScale;
  const heroH = HERO_BOX.height * props.objectScale;

  const projectAnchorToScreen = (zone: AnatomyZone) => {
    const worldX = HERO_BOX.centerX + (zone.x - 0.5) * heroW;
    const worldY = HERO_BOX.centerY + floatY + (zone.y - 0.5) * heroH;

    // Match Stage25D camera transform (including micro breathing offset? Wait: keep anchor synced to camera!)
    const microX = Math.sin(t * 0.65) * 4.5 + Math.cos(t * 1.15) * 2.0;
    const microY = Math.cos(t * 0.52) * 3.5 + Math.sin(t * 0.92) * 1.5;
    const microZoom = 1 + Math.sin(t * 0.42) * 0.006;
    const microRot = Math.sin(t * 0.38) * 0.22;

    const totalCamX = camNow.x + microX;
    const totalCamY = camNow.y + microY;
    const totalZoom = camNow.zoom * microZoom;
    const rad = ((camNow.rotateZ + microRot) * Math.PI) / 180;

    const dx = (worldX - 960) * totalZoom;
    const dy = (worldY - 540) * totalZoom;
    const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);

    return {
      x: 960 - totalCamX + rx,
      y: 540 - totalCamY + ry,
    };
  };

  // Zone windows for crisp reveal & dismissal
  const zoneWindows = [
    { start: BEATS.z1Lock, end: BEATS.z2Start - 4 },
    { start: BEATS.z2Lock, end: BEATS.z3Start - 4 },
    { start: BEATS.z3Lock, end: BEATS.outroStart - 4 },
  ];

  return (
    <Stage25D
      camera={cameraState}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      redAtmosphere={0.36}
      particleSeed={4108}
      filterPrefix="ab25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Intro Establishing Editorial Title (top-left, floats directly on dark stage — ZERO box) */}
          {introHeadlineOut > 0.01 && (
            <div
              style={{
                position: 'absolute',
                top: px(88),
                left: px(96),
                opacity: introHeadlineOut,
                transform: `translate3d(0, ${px((1 - introHeadlineOut) * -22)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.categoryLabel}
                enterFrame={4}
                style={{ marginBottom: px(18) }}
              />
              <EditorialHeadline
                text={props.headline}
                enterFrame={8}
                size={68}
                maxWidth={820}
              />
            </div>
          )}

          {/* Subtle Outro Summary Title (bottom-left editorial signature) */}
          {frame >= BEATS.outroStart && (
            <div
              style={{
                position: 'absolute',
                bottom: px(78),
                left: px(96),
                opacity: outroHeadlineIn,
                transform: `translate3d(0, ${px((1 - outroHeadlineIn) * 24)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.categoryLabel}
                enterFrame={BEATS.outroStart + 4}
                style={{ marginBottom: px(14) }}
              />
              <EditorialHeadline
                text={props.headline}
                enterFrame={BEATS.outroStart + 8}
                size={56}
                maxWidth={960}
              />
            </div>
          )}

          {/* Precision 1px Hairline Callouts & Minimal Anchor Nodes (Screen-Space Crisp) */}
          {props.zones.map((zone, idx) => {
            const win = zoneWindows[idx];
            const anchor = projectAnchorToScreen(zone);

            const enterP = spring({
              frame: Math.max(0, frame - win.start),
              fps,
              config: EDITORIAL_V3.springs.lineDraw,
            });
            const nodePop = spring({
              frame: Math.max(0, frame - (win.start - 4)),
              fps,
              config: EDITORIAL_V3.springs.microLock,
            });
            const exitP = interpolate(frame, [win.end - 6, win.end + 4], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });

            // On Outro pullback, keep tiny minimal anchor pins faintly illuminated on the hero object
            const isOutroConstellation = frame >= BEATS.outroStart + 6;
            const outroPinOpacity = isOutroConstellation
              ? spring({
                  frame: Math.max(0, frame - (BEATS.outroStart + 6 + idx * 4)),
                  fps,
                  config: EDITORIAL_V3.springs.microLock,
                }) * 0.72
              : 0;

            const activeVisibility = frame >= win.start - 5 ? enterP * exitP : 0;
            const showFullCallout = activeVisibility > 0.01;

            // Compute clean 1px architectural hairline geometry in base 1920x1080 space
            // that clears the hero object silhouette into dedicated dark negative space
            const isRight = zone.calloutSide === 'right';
            const elbowX = isRight
              ? Math.max(anchor.x + 185, 1085)
              : Math.min(anchor.x - 185, 835);
            const elbowY = clamp(anchor.y - 68, 220, 820);
            const endX = isRight ? 1810 : 110;

            const seg1Len = Math.hypot(elbowX - anchor.x, elbowY - anchor.y);
            const seg2Len = Math.abs(endX - elbowX);
            const totalLen = seg1Len + seg2Len;
            const dashOffset = totalLen * (1 - clamp(enterP, 0, 1));

            // Pulse ring around active anchor node
            const pulseCycle = ((frame - win.start) % 45) / 45;
            const pulseRadius = 7 + pulseCycle * 22;
            const pulseOpacity = (1 - pulseCycle) * 0.45 * activeVisibility;

            // Text block strictly inside open dark negative space (zero collision with hero PNG)
            const textAnchorLeft = isRight ? Math.max(1135, elbowX + 36) : 110;
            const textWidth = isRight
              ? Math.max(460, 1810 - textAnchorLeft)
              : Math.max(460, Math.min(670, elbowX - 36 - textAnchorLeft));

            return (
              <React.Fragment key={zone.id}>
                {/* 1px Architectural Hairline SVG Overlay */}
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
                    {/* Minimal precision anchor node on the object */}
                    <g
                      opacity={Math.max(
                        frame >= win.start - 5 ? nodePop * exitP : 0,
                        outroPinOpacity
                      )}
                    >
                      {/* Expanding subtle radar hairline pulse */}
                      {showFullCallout && (
                        <circle
                          cx={anchor.x}
                          cy={anchor.y}
                          r={pulseRadius}
                          fill="none"
                          stroke={EDITORIAL_V3.colors.accentRed}
                          strokeWidth={1}
                          opacity={pulseOpacity}
                        />
                      )}
                      {/* Precision outer ring (1px) */}
                      <circle
                        cx={anchor.x}
                        cy={anchor.y}
                        r={10 * (showFullCallout ? nodePop : 0.85)}
                        fill="none"
                        stroke={EDITORIAL_V3.colors.hairline}
                        strokeWidth={1}
                      />
                      {/* Micro hairline cross ticks */}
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
                      {/* Solid core dot (Infrared Red) */}
                      <circle
                        cx={anchor.x}
                        cy={anchor.y}
                        r={3.5}
                        fill={EDITORIAL_V3.colors.accentRed}
                      />
                    </g>

                    {/* 1px Hairline Leader Path (no fills, no boxes) */}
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
                        {/* Tiny terminal tick at end of hairline */}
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

                {/* Floating Editorial Typography anchored directly above & below the 1px hairline — ZERO boxes */}
                {showFullCallout && (
                  <>
                    {/* Upper block: bottom-anchored strictly ABOVE the 1px hairline */}
                    <div
                      style={{
                        position: 'absolute',
                        left: px(textAnchorLeft),
                        bottom: px(1080 - elbowY + 16),
                        width: px(Math.min(620, textWidth)),
                        textAlign: isRight ? 'left' : 'right',
                        opacity: exitP,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          justifyContent: isRight ? 'space-between' : 'flex-end',
                          flexDirection: isRight ? 'row' : 'row-reverse',
                          gap: px(16),
                          marginBottom: px(10),
                        }}
                      >
                        <EditorialMicroLabel
                          text={zone.microLabel}
                          enterFrame={win.start + 3}
                          align={isRight ? 'left' : 'right'}
                          accentDot={true}
                        />
                        {zone.metric && (
                          <span
                            style={{
                              fontFamily: EDITORIAL_V3.fonts.mono,
                              fontSize: px(16),
                              fontWeight: 400,
                              letterSpacing: '0.12em',
                              color: EDITORIAL_V3.colors.accentRed,
                              opacity: clamp((enterP - 0.2) * 1.4, 0, 1),
                              textShadow: `0 0 ${px(16)}px ${EDITORIAL_V3.colors.accentRedGlow}`,
                            }}
                          >
                            {zone.metric}
                          </span>
                        )}
                      </div>

                      <EditorialHeadline
                        text={zone.title}
                        enterFrame={win.start + 5}
                        size={52}
                        align={isRight ? 'left' : 'right'}
                        maxWidth={620}
                      />
                    </div>

                    {/* Lower block: top-anchored strictly BELOW the 1px hairline */}
                    {(() => {
                      const copyP = spring({
                        frame: Math.max(0, frame - (win.start + 12)),
                        fps,
                        config: EDITORIAL_V3.springs.textReveal,
                      });
                      return (
                        <div
                          style={{
                            position: 'absolute',
                            left: px(textAnchorLeft),
                            top: px(elbowY + 18),
                            width: px(Math.min(580, textWidth)),
                            textAlign: isRight ? 'left' : 'right',
                            opacity: exitP,
                          }}
                        >
                          <p
                            style={{
                              margin: 0,
                              fontFamily: EDITORIAL_V3.fonts.sans,
                              fontWeight: 300,
                              fontSize: px(23),
                              lineHeight: 1.45,
                              letterSpacing: '0.005em',
                              color: EDITORIAL_V3.colors.inkSecondary,
                              opacity: copyP,
                              transform: `translate3d(0, ${px((1 - copyP) * 16)}px, 0)`,
                              textShadow: `0 ${px(4)}px ${px(22)}px rgba(0, 0, 0, 0.92)`,
                            }}
                          >
                            {zone.detail}
                          </p>
                        </div>
                      );
                    })()}
                  </>
                )}
              </React.Fragment>
            );
          })}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER: Ground Shadow + Subtle Studio Rim + Floating Transparent PNG */}
      <AbsoluteFill>
        {/* Soft grounded studio floor shadow beneath floating object */}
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

        {/* Subtle overhead specular halo right behind the hero silhouette */}
        <div
          style={{
            position: 'absolute',
            left: px(HERO_BOX.centerX - 360 * props.objectScale),
            top: px(HERO_BOX.centerY - 300 * props.objectScale + floatY * 0.6),
            width: px(720 * props.objectScale),
            height: px(600 * props.objectScale),
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse at 50% 42%, rgba(205, 224, 248, 0.12) 0%, rgba(255, 46, 46, 0.035) 42%, transparent 70%)',
            opacity: heroEnter,
            filter: `blur(${px(36)}px)`,
            mixBlendMode: 'screen',
          }}
        />

        {/* Hero Transparent PNG Object floating in 2.5D perspective */}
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
