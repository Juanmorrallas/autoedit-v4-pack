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
  clamp,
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
  EditorialMicroLabel,
  Stage25D,
} from './Stage25D';

export const ROUTE_MAP_DURATION = 240; // 8.0s @ 30fps

export const RouteWaypointSchema = z.object({
  /** Normalized map X coordinate (0.08..0.92) */
  x: z.number().min(0.05).max(0.95),
  /** Normalized map Y coordinate (0.08..0.92) */
  y: z.number().min(0.05).max(0.95),
  /** Optional short waypoint label */
  label: z.string().max(22).optional(),
});

export type RouteWaypoint = z.infer<typeof RouteWaypointSchema>;

export const RouteMap25DSchema = z.object({
  ...parametricStageFields,
  moodPreset: parametricStageFields.moodPreset.default('outdoor-field'),
  layout: parametricStageFields.layout.default('diagonal'),
  cameraStyle: parametricStageFields.cameraStyle.default('push-in'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-left'),
  accentColor: parametricStageFields.accentColor.default('#F59E0B'),
  pacing: parametricStageFields.pacing.default('editorial'),
  /** Top-left micro header */
  microLabel: z.string().default('RUTA DE EXPEDICIÓN // TOPO 2.5D'),
  /** Origin pin label */
  originLabel: z.string().default('BASE NORTE'),
  /** Destination pin label */
  destinationLabel: z.string().default('PRESA EL SALTO'),
  /** 2 to 6 normalized waypoints tracing the route across the topographic terrain */
  waypoints: z.array(RouteWaypointSchema).min(2).max(6),
  /** Short distance figure */
  distanceDatum: z.string().default('14.8 KM'),
  /** Short duration figure */
  durationDatum: z.string().default('2H 40M'),
  /** Short elevation figure */
  elevationDatum: z.string().default('+420 M'),
  telemetryLabel: z.string().default('SEQ 11 // TOPO ROUTE 2.5D'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.06),
});

export type RouteMap25DProps = z.infer<typeof RouteMap25DSchema>;

export const defaultRouteMap25DProps: RouteMap25DProps = {
  moodPreset: 'outdoor-field',
  layout: 'diagonal',
  cameraStyle: 'push-in',
  lightOrigin: 'top-left',
  accentColor: '#F59E0B',
  pacing: 'editorial',
  microLabel: 'RUTA DE CAMPO // TOPO 2.5D',
  originLabel: 'BASE NORTE',
  destinationLabel: 'PRESA EL SALTO',
  distanceDatum: '14.8 KM',
  durationDatum: '2H 40M',
  elevationDatum: '+420 M',
  telemetryLabel: 'SEQ 11 // TOPO ROUTE 2.5D',
  beamIntensity: 1.08,
  waypoints: [
    { x: 0.16, y: 0.72, label: 'BASE NORTE' },
    { x: 0.36, y: 0.62 },
    { x: 0.56, y: 0.48, label: 'MIRADOR 1,640M' },
    { x: 0.72, y: 0.54 },
    { x: 0.84, y: 0.32, label: 'PRESA EL SALTO' },
  ],
};

const RM_BEATS = {
  originLock: 10,
  routeStart: 24,
  routeEnd: 162,
  destLock: 166,
  telemetryIn: 176,
} as const;

export function getRouteMapSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('rm-origin', RM_BEATS.originLock, fps, 'route_ping', 0.72, 'Pin origen en mapa 2.5D'),
    createSfxCue('rm-fly', RM_BEATS.routeStart, fps, 'whoosh_soft', 0.78, 'Inicio vuelo paralelo sobre terreno'),
    createSfxCue('rm-mid-wp', 96, fps, 'callout_tick', 0.64, 'Paso por punto de altura intermedio'),
    createSfxCue('rm-dest-lock', RM_BEATS.destLock, fps, 'impact_sub', 0.9, 'Llegada y elevación de pin destino'),
  ];
}

// Logical 2D terrain canvas dimensions rendered inside 3D tilted plane
const MAP_W = 2400;
const MAP_H = 1400;

/**
 * Generates smooth Catmull-Rom-like quadratic SVG path + fast point sampling along waypoints.
 */
function buildRouteSampler(waypoints: RouteWaypoint[]) {
  const pts = waypoints.map((w) => ({ x: w.x * MAP_W, y: w.y * MAP_H }));
  // Dense linear polyline subdivision with gentle smoothing for accurate progress sampling
  const dense: { x: number; y: number }[] = [];
  const samplesPerSeg = 24;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      // Catmull-Rom spline interpolation
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      dense.push({ x, y });
    }
  }
  dense.push(pts[pts.length - 1]);

  // Precompute cumulative arc lengths
  const cumLen = [0];
  for (let i = 1; i < dense.length; i++) {
    cumLen.push(
      cumLen[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y)
    );
  }
  const totalLen = Math.max(1, cumLen[cumLen.length - 1]);
  const pathD = dense
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const sampleAt = (u: number) => {
    const target = clamp(u, 0, 1) * totalLen;
    let idx = 0;
    while (idx < cumLen.length - 2 && cumLen[idx + 1] < target) idx++;
    const segLen = Math.max(0.001, cumLen[idx + 1] - cumLen[idx]);
    const localT = (target - cumLen[idx]) / segLen;
    return {
      x: lerp(dense[idx].x, dense[idx + 1].x, localT),
      y: lerp(dense[idx].y, dense[idx + 1].y, localT),
    };
  };

  return { pts, pathD, totalLen, sampleAt };
}

/**
 * Generates organic multi-ridge architectural topographic contour loops (pure SVG, crisp 1px lines).
 */
function generateTopographicContours() {
  const hills = [
    { cx: 520, cy: 840, rx: 420, ry: 270, rot: -14, rings: 7, elev: '1,340M' },
    { cx: 1280, cy: 620, rx: 520, ry: 330, rot: 12, rings: 8, elev: '1,680M' },
    { cx: 1940, cy: 480, rx: 460, ry: 290, rot: -18, rings: 7, elev: '1,820M' },
    { cx: 1620, cy: 1080, rx: 380, ry: 220, rot: 22, rings: 5, elev: '1,490M' },
  ];

  const paths: { d: string; major: boolean; key: string }[] = [];
  hills.forEach((h, hi) => {
    for (let r = 1; r <= h.rings; r++) {
      const k = r / h.rings;
      const pts: string[] = [];
      const steps = 48;
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        // Organic geological contour perturbation
        const wobble =
          1 +
          0.11 * Math.sin(a * 3 + hi * 1.4 + r * 0.4) +
          0.07 * Math.cos(a * 5 - hi * 0.9);
        const lx = Math.cos(a) * h.rx * k * wobble;
        const ly = Math.sin(a) * h.ry * k * wobble;
        const rad = (h.rot * Math.PI) / 180;
        const gx = h.cx + lx * Math.cos(rad) - ly * Math.sin(rad);
        const gy = h.cy + lx * Math.sin(rad) + ly * Math.cos(rad);
        pts.push(`${s === 0 ? 'M' : 'L'} ${gx.toFixed(1)} ${gy.toFixed(1)}`);
      }
      paths.push({ d: `${pts.join(' ')} Z`, major: r % 3 === 0, key: `${hi}-${r}` });
    }
  });
  return { hills, paths };
}

export const RouteMap25D: React.FC<RouteMap25DProps> = (rawProps) => {
  const props = useMemo(() => RouteMap25DSchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, props.moodPreset);

  const route = useMemo(() => buildRouteSampler(props.waypoints), [props.waypoints]);
  const topo = useMemo(() => generateTopographicContours(), []);

  // Smooth animated route draw progression (0 -> 1)
  const routeProg = interpolate(frame, [RM_BEATS.routeStart, RM_BEATS.routeEnd], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  const head = route.sampleAt(routeProg);
  const destP = spring({
    frame: Math.max(0, frame - RM_BEATS.destLock),
    fps,
    config: springs.microLock,
  });
  const telemetryP = spring({
    frame: Math.max(0, frame - RM_BEATS.telemetryIn),
    fps,
    config: springs.textReveal,
  });

  // Camera flies smoothly in parallel tracking the illuminated route head across the 3D terrain
  const followCamX = (head.x - MAP_W / 2) * 0.52;
  const followCamY = (head.y - MAP_H / 2) * 0.36;
  const finalZoom = interpolate(frame, [RM_BEATS.destLock, ROUTE_MAP_DURATION], [1.14, 1.02], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const camZoom =
    frame < RM_BEATS.destLock
      ? interpolate(frame, [0, RM_BEATS.routeEnd], [1.06, 1.18], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : finalZoom;

  const cameraState: CameraState25D = {
    x: lerp(followCamX, (head.x - MAP_W / 2) * 0.25, telemetryP * 0.65),
    y: lerp(followCamY, (head.y - MAP_H / 2) * 0.2, telemetryP * 0.65),
    zoom: camZoom,
    rotateZ: lerp(-1.2, 0.4, routeProg),
    focusDepth: 0,
  };

  // Terrain 3D tilt angle subtly levels slightly on destination reveal for dramatic scope
  const mapTiltX = lerp(52, 42, telemetryP);
  const mapTiltZ = lerp(-10, -4, routeProg);

  const originPt = route.pts[0];
  const destPt = route.pts[route.pts.length - 1];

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
      particleSeed={6091}
      filterPrefix="rm25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Top-Left Editorial Destination Title & Route Breadcrumb (ZERO boxes) */}
          <div
            style={{
              position: 'absolute',
              top: px(74),
              left: px(96),
              maxWidth: px(980),
            }}
          >
            <EditorialMicroLabel
              text={props.microLabel}
              enterFrame={6}
              accentColor={props.accentColor}
              pacing={props.pacing}
              style={{ marginBottom: px(12) }}
            />
            <EditorialHeadline
              text={`${props.originLabel} → *${props.destinationLabel}*`}
              enterFrame={12}
              size={58}
              accentColor={props.accentColor}
              pacing={props.pacing}
              maxWidth={1120}
            />
          </div>

          {/* Bottom Clean Horizontal Telemetry Trio (Distance · Duration · Elevation — ZERO boxes) */}
          {frame >= RM_BEATS.telemetryIn - 2 && (
            <div
              style={{
                position: 'absolute',
                left: px(96),
                right: px(96),
                bottom: px(74),
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                opacity: telemetryP,
                transform: `translate3d(0, ${px((1 - telemetryP) * 20)}px, 0)`,
              }}
            >
              {[
                { label: 'DISTANCIA', val: props.distanceDatum },
                { label: 'TIEMPO', val: props.durationDatum },
                { label: 'DESNIVEL', val: props.elevationDatum },
              ].map((m, idx) => (
                <div key={m.label} style={{ display: 'flex', flexDirection: 'column', gap: px(6) }}>
                  <span
                    style={{
                      fontFamily: EDITORIAL_V3.fonts.mono,
                      fontSize: px(13),
                      letterSpacing: '0.22em',
                      color: EDITORIAL_V3.colors.inkMuted,
                    }}
                  >
                    {m.label}
                  </span>
                  <span
                    style={{
                      fontFamily: EDITORIAL_V3.fonts.sans,
                      fontWeight: 800,
                      fontSize: px(46),
                      letterSpacing: '-0.03em',
                      color: idx === 0 ? props.accentColor : EDITORIAL_V3.colors.inkPrimary,
                      textShadow:
                        idx === 0
                          ? `0 0 ${px(24)}px ${hexToRgba(props.accentColor, 0.45)}`
                          : `0 ${px(6)}px ${px(24)}px rgba(0,0,0,0.9)`,
                    }}
                  >
                    {m.val}
                  </span>
                </div>
              ))}
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D TILTED ARCHITECTURAL TOPOGRAPHIC TERRAIN */}
      <AbsoluteFill
        style={{
          perspective: `${px(1500)}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: px(MAP_W),
            height: px(MAP_H),
            transformOrigin: '50% 50%',
            transform: `translate3d(0, ${px(55)}px, 0) rotateX(${mapTiltX.toFixed(2)}deg) rotateZ(${mapTiltZ.toFixed(2)}deg)`,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Shaded Relief Terrain Depth Blobs + Fine Topographic Contour SVG */}
          <svg
            viewBox={`0 0 ${MAP_W} ${MAP_H}`}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              overflow: 'visible',
            }}
          >
            <defs>
              <radialGradient id="rm-head-light" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={hexToRgba(props.accentColor, 0.34)} />
                <stop offset="45%" stopColor={hexToRgba(props.accentColor, 0.12)} />
                <stop offset="100%" stopColor={hexToRgba(props.accentColor, 0)} />
              </radialGradient>
              <filter id="rm-route-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Subtle architectural coordinate grid over terrain */}
            {Array.from({ length: 13 }, (_, i) => (
              <line
                key={`gx-${i}`}
                x1={i * 200}
                y1={0}
                x2={i * 200}
                y2={MAP_H}
                stroke="rgba(220, 240, 238, 0.05)"
                strokeWidth={1}
              />
            ))}
            {Array.from({ length: 8 }, (_, i) => (
              <line
                key={`gy-${i}`}
                x1={0}
                y1={i * 200}
                x2={MAP_W}
                y2={i * 200}
                stroke="rgba(220, 240, 238, 0.05)"
                strokeWidth={1}
              />
            ))}

            {/* Soft topographic hill-relief shading */}
            {topo.hills.map((h, i) => (
              <ellipse
                key={`hill-${i}`}
                cx={h.cx}
                cy={h.cy}
                rx={h.rx}
                ry={h.ry}
                transform={`rotate(${h.rot} ${h.cx} ${h.cy})`}
                fill="rgba(26, 56, 58, 0.24)"
              />
            ))}

            {/* Fine Topographic Elevation Contours */}
            {topo.paths.map((c) => (
              <path
                key={c.key}
                d={c.d}
                fill="none"
                stroke={
                  c.major
                    ? 'rgba(228, 244, 240, 0.22)'
                    : 'rgba(186, 220, 216, 0.095)'
                }
                strokeWidth={c.major ? 1.5 : 0.9}
              />
            ))}

            {/* Discreet Elevation Callout Ticks */}
            {topo.hills.map((h, i) => (
              <text
                key={`elev-${i}`}
                x={h.cx}
                y={h.cy + 5}
                textAnchor="middle"
                fill="rgba(225, 242, 238, 0.28)"
                fontSize="16"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="3"
              >
                {h.elev}
              </text>
            ))}

            {/* Moving Warm Volumetric Light Pool Illuminating the Terrain Around the Route Tip */}
            <circle cx={head.x} cy={head.y} r={340} fill="url(#rm-head-light)" />

            {/* Ghost route preview track */}
            <path
              d={route.pathD}
              fill="none"
              stroke="rgba(245, 247, 250, 0.14)"
              strokeWidth={2}
              strokeDasharray="8 10"
            />

            {/* Animated Glowing Route Spline */}
            <path
              d={route.pathD}
              fill="none"
              stroke={props.accentColor}
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeDasharray={route.totalLen}
              strokeDashoffset={route.totalLen * (1 - routeProg)}
              filter="url(#rm-route-glow)"
            />
            <path
              d={route.pathD}
              fill="none"
              stroke="#FFF8EB"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeDasharray={route.totalLen}
              strokeDashoffset={route.totalLen * (1 - routeProg)}
            />

            {/* Leading Route Comet Beacon */}
            <circle
              cx={head.x}
              cy={head.y}
              r={10}
              fill="#FFFFFF"
              filter="url(#rm-route-glow)"
            />
            <circle
              cx={head.x}
              cy={head.y}
              r={26}
              fill="none"
              stroke={props.accentColor}
              strokeWidth={1.5}
              opacity={0.75}
            />

            {/* Origin Pin Base */}
            <g opacity={clamp((frame - 4) / 14, 0, 1)}>
              <circle cx={originPt.x} cy={originPt.y} r={16} fill="none" stroke="#F5F7FA" strokeWidth={1.5} />
              <circle cx={originPt.x} cy={originPt.y} r={5} fill="#F5F7FA" />
            </g>

            {/* Destination Pin Base + Arrival Shockwave */}
            <g opacity={destP}>
              <circle
                cx={destPt.x}
                cy={destPt.y}
                r={18 + (1 - destP) * 40}
                fill="none"
                stroke={props.accentColor}
                strokeWidth={2}
              />
              <circle cx={destPt.x} cy={destPt.y} r={7} fill={props.accentColor} />
            </g>
          </svg>

          {/* 3D Vertical Rising Pin Stems (counter-rotated upright dead-center off the tilted terrain!) */}
          {/* Origin Vertical Pin */}
          <div
            style={{
              position: 'absolute',
              left: `${(originPt.x / MAP_W) * 100}%`,
              top: `${(originPt.y / MAP_H) * 100}%`,
              transformOrigin: '50% 100%',
              transform: `translate(-50%, -100%) rotateX(${(-mapTiltX).toFixed(2)}deg)`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              opacity: clamp((frame - 6) / 14, 0, 1),
            }}
          >
            <span
              style={{
                fontFamily: EDITORIAL_V3.fonts.mono,
                fontSize: px(20),
                letterSpacing: '0.18em',
                color: EDITORIAL_V3.colors.inkSecondary,
                marginBottom: px(10),
                whiteSpace: 'nowrap',
                textShadow: `0 ${px(4)}px ${px(16)}px rgba(0,0,0,0.95)`,
              }}
            >
              {props.originLabel}
            </span>
            <div
              style={{
                width: Math.max(1.5, px(1.5)),
                height: px(78),
                background: 'linear-gradient(180deg, #F5F7FA, transparent)',
              }}
            />
          </div>

          {/* Destination Rising 3D Hero Pin */}
          <div
            style={{
              position: 'absolute',
              left: `${(destPt.x / MAP_W) * 100}%`,
              top: `${(destPt.y / MAP_H) * 100}%`,
              transformOrigin: '50% 100%',
              transform: `translate(-50%, -100%) rotateX(${(-mapTiltX).toFixed(2)}deg) scale(${(0.75 + destP * 0.25).toFixed(4)})`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              opacity: destP,
            }}
          >
            <span
              style={{
                fontFamily: EDITORIAL_V3.fonts.sans,
                fontWeight: 800,
                fontSize: px(32),
                letterSpacing: '-0.02em',
                color: '#FFFFFF',
                marginBottom: px(8),
                whiteSpace: 'nowrap',
                textShadow: `0 0 ${px(24)}px ${hexToRgba(props.accentColor, 0.7)}, 0 ${px(6)}px ${px(22)}px rgba(0,0,0,0.95)`,
              }}
            >
              {props.destinationLabel}
            </span>
            <div
              style={{
                width: px(10),
                height: px(10),
                borderRadius: '50%',
                backgroundColor: props.accentColor,
                boxShadow: `0 0 ${px(20)}px ${props.accentColor}`,
              }}
            />
            <div
              style={{
                width: Math.max(2, px(2)),
                height: px(112 * destP),
                background: `linear-gradient(180deg, ${props.accentColor}, transparent)`,
              }}
            />
          </div>
        </div>
      </AbsoluteFill>
    </Stage25D>
  );
};
