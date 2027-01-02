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
  AccentColorSchema,
  AspectModeSchema,
  EDITORIAL_V3,
  PacingSchema,
  SfxCue,
  ThemeProfileSchema,
  clamp,
  createSfxCue,
  getSpringsForPacing,
  hexToRgba,
  lerp,
  parseMixedHeadline,
  resolveAssetUrl,
  resolveStageEnvironment,
  resolveThemeAccent,
  useEditorialScale,
} from '../theme/editorialV3';

export const ORBIT_HEAD_WORDS_DURATION = 180; // 6.0s @ 30fps

export const OrbitHeadWords25DSchema = z.object({
  themeProfile: ThemeProfileSchema.default('base-studio'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('editorial'),
  aspectMode: AspectModeSchema.default('16:9'),
  /** Full-frame background footage/image behind the subject */
  backgroundUrl: z.string().default('./demo/subject/demo_subject_bg.png'),
  /** Full-frame alpha subject cutout (RVM GPU rotoscopy output in PC pipeline) */
  subjectCutoutUrl: z.string().default('./demo/subject/demo_subject_cutout.png'),
  /** 3 to 6 short words/phrases orbiting the head; wrap key word in *asterisks* for italic brand accent */
  words: z
    .array(z.string().min(1).max(26))
    .min(3)
    .max(6)
    .default(['PRECISIÓN', '*ENFOQUE*', 'RITMO REAL', 'CERO RUIDO', 'CRITERIO']),
  /** Horizontal orbit radius in 1080p reference px (auto-scaled in 9:16) */
  orbitRadius: z.number().min(180).max(680).default(430),
  /** Orbital ring tilt angle in degrees */
  tiltDeg: z.number().min(-28).max(28).default(-11),
  /** Normalized head center anchor (0-1) matching full-frame subject position (crown/forehead halo keeps eyes unobstructed) */
  headAnchor: z
    .object({
      x: z.number().min(0.1).max(0.9).default(0.503),
      y: z.number().min(0.1).max(0.85).default(0.315),
    })
    .default({ x: 0.503, y: 0.315 }),
  /** Revolutions across the composition duration (calm & readable, never frantic) */
  orbitTurns: z.number().min(0.25).max(1.25).default(0.56),
  /** Optional subtle architectural 1px orbital guide arc */
  showOrbitGuide: z.boolean().default(true),
});

export type OrbitHeadWords25DProps = z.infer<typeof OrbitHeadWords25DSchema>;

export const defaultOrbitHeadWords25DProps: OrbitHeadWords25DProps = {
  themeProfile: 'base-studio',
  pacing: 'editorial',
  aspectMode: '16:9',
  backgroundUrl: './demo/subject/demo_subject_bg.png',
  subjectCutoutUrl: './demo/subject/demo_subject_cutout.png',
  words: ['PRECISIÓN', '*ENFOQUE*', 'RITMO REAL', 'CERO RUIDO', 'CRITERIO'],
  orbitRadius: 430,
  tiltDeg: -11,
  headAnchor: { x: 0.503, y: 0.315 },
  orbitTurns: 0.56,
  showOrbitGuide: true,
};

export function getOrbitHeadWordsSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('sfx-orbit-in', 6, fps, 'whoosh_soft', 0.65, 'Apertura de órbita 3D'),
    createSfxCue('sfx-orbit-front-pass', 78, fps, 'rack_focus', 0.72, 'Cruce frontal de palabra clave'),
    createSfxCue('sfx-orbit-tail', 152, fps, 'whoosh_soft', 0.48, 'Cierre suave de órbita'),
  ];
}

interface OrbitWordInstance {
  index: number;
  raw: string;
  x: number;
  y: number;
  zNorm: number; // -1 (far back) to +1 (front)
  scale: number;
  blurPx: number;
  opacity: number;
  isFront: boolean;
  hasAccent: boolean;
}

export const OrbitHeadWords25D: React.FC<OrbitHeadWords25DProps> = (rawProps) => {
  const props = useMemo(() => OrbitHeadWords25DSchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const env = resolveStageEnvironment(props.themeProfile);
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);

  const isPortrait = props.aspectMode === '9:16' || height > width;
  const tNorm = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;

  const enterP = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: springs.cameraGlide,
  });

  const exitP = interpolate(frame, [durationInFrames - 22, durationInFrames - 3], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Living camera push-in with subtle foreground/background parallax separation
  const bgScale = lerp(1.01, 1.055, tNorm);
  const fgScale = lerp(1.0, 1.072, tNorm);
  const driftX = Math.sin((frame / fps) * 0.55) * px(5);
  const driftY = Math.cos((frame / fps) * 0.42) * px(3.5);

  // Orbit geometry anchored to headAnchor (scaled cleanly for both 16:9 and 9:16)
  const anchorX = width * props.headAnchor.x + driftX * 1.15;
  const anchorY = height * (isPortrait ? clamp(props.headAnchor.y, 0.28, 0.46) : props.headAnchor.y) + driftY * 1.15;

  const rx = isPortrait
    ? Math.min(width * 0.39, px(props.orbitRadius * 0.85))
    : px(props.orbitRadius);
  const ry = rx * 0.16; // tight halo ellipse depth keeping eyes unobstructed
  const tiltRad = (props.tiltDeg * Math.PI) / 180;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);

  // Start phase tuned so index 1 (*ENFOQUE*) sweeps prominently across front-right -> front-center -> front-left
  const baseAngle = -0.16 * Math.PI + tNorm * props.orbitTurns * Math.PI * 2;
  const count = props.words.length;

  const instances: OrbitWordInstance[] = props.words.map((raw, idx) => {
    // Space evenly; index 1 leads into the front arc cleanly
    const slotOffset = ((idx - 1) / count) * Math.PI * 2;
    const theta = baseAngle + slotOffset;

    const x0 = Math.cos(theta) * rx * (0.86 + enterP * 0.14);
    const zNorm = Math.sin(theta); // -1 behind head, +1 in front of head
    const y0 = zNorm * ry;

    const xRot = x0 * cosT - y0 * sinT;
    const yRot = x0 * sinT + y0 * cosT;

    const isFront = zNorm >= 0;
    const depth01 = (zNorm + 1) * 0.5; // 0 (far back) -> 1 (closest front)

    const scaleVal = isFront
      ? lerp(0.96, 1.24, zNorm)
      : lerp(0.7, 0.96, zNorm + 1);

    const blurPx = isFront
      ? lerp(0.45, 0, Math.min(1, zNorm * 2.4))
      : lerp(5.2, 1.1, zNorm + 1);

    const baseOpacity = isFront
      ? lerp(0.86, 1.0, zNorm)
      : lerp(0.32, 0.68, zNorm + 1);

    const hasAccent = raw.includes('*');

    return {
      index: idx,
      raw,
      x: anchorX + xRot,
      y: anchorY + yRot,
      zNorm,
      scale: scaleVal,
      blurPx,
      opacity: baseOpacity * enterP * exitP * (0.9 + depth01 * 0.1),
      isFront,
      hasAccent,
    };
  });

  const backWords = instances
    .filter((w) => !w.isFront)
    .sort((a, b) => a.zNorm - b.zNorm);
  const frontWords = instances
    .filter((w) => w.isFront)
    .sort((a, b) => a.zNorm - b.zNorm);

  // Build SVG back & front elliptical guide arcs
  const buildArcPath = (startDeg: number, endDeg: number, steps = 48): string => {
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const deg = lerp(startDeg, endDeg, i / steps);
      const rad = (deg * Math.PI) / 180;
      const x0 = Math.cos(rad) * rx;
      const y0 = Math.sin(rad) * ry;
      const x = anchorX + (x0 * cosT - y0 * sinT);
      const y = anchorY + (x0 * sinT + y0 * cosT);
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const backArcD = buildArcPath(180, 360);
  const frontArcD = buildArcPath(0, 180);

  const fontSizeBase = isPortrait ? px(50) : px(46);

  const renderWord = (w: OrbitWordInstance) => {
    const segments = parseMixedHeadline(w.raw);
    return (
      <div
        key={w.index}
        style={{
          position: 'absolute',
          left: w.x,
          top: w.y,
          transform: `translate(-50%, -50%) scale(${w.scale.toFixed(4)}) rotate(${(props.tiltDeg * 0.18).toFixed(2)}deg)`,
          opacity: clamp(w.opacity, 0, 1),
          filter: w.blurPx > 0.08 ? `blur(${px(w.blurPx).toFixed(2)}px)` : undefined,
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
          willChange: 'transform, opacity, filter',
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'baseline',
            gap: px(8),
            fontFamily: EDITORIAL_V3.fonts.sans,
            fontWeight: 900,
            fontSize: fontSizeBase,
            letterSpacing: '-0.03em',
            color: w.isFront ? EDITORIAL_V3.colors.inkPrimary : 'rgba(220, 230, 245, 0.85)',
            textShadow: w.isFront
              ? `0 ${px(6)}px ${px(26)}px rgba(0, 0, 0, 0.92), 0 ${px(2)}px ${px(10)}px rgba(0, 0, 0, 0.85)`
              : `0 ${px(4)}px ${px(16)}px rgba(0, 0, 0, 0.65)`,
          }}
        >
          {segments.map((seg, i) =>
            seg.isAccent ? (
              <span
                key={i}
                style={{
                  fontFamily: EDITORIAL_V3.fonts.serifItalic,
                  fontStyle: 'italic',
                  fontWeight: 400,
                  fontSize: fontSizeBase * 1.28,
                  letterSpacing: '-0.015em',
                  color: accent,
                  textShadow: `0 0 ${px(28)}px ${hexToRgba(accent, w.isFront ? 0.62 : 0.28)}, 0 ${px(5)}px ${px(22)}px rgba(0, 0, 0, 0.94)`,
                }}
              >
                {seg.text}
              </span>
            ) : (
              <span key={i}>{seg.text}</span>
            )
          )}
        </span>
      </div>
    );
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: env.bgDeep,
        overflow: 'hidden',
      }}
    >
      {/* LAYER 0: Real camera background with living subtle push-in */}
      <AbsoluteFill style={{ zIndex: 1, overflow: 'hidden' }}>
        <Img
          src={resolveAssetUrl(props.backgroundUrl)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center bottom',
            transform: `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, 0) scale(${bgScale.toFixed(4)})`,
          }}
        />
        {/* Subtle brand overhead light wash & vignette */}
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 68% 62% at 50% 34%, ${env.beamOuter}, transparent 68%), radial-gradient(ellipse 84% 80% at 50% 48%, transparent 50%, rgba(5, 7, 10, 0.72) 100%)`,
          }}
        />
      </AbsoluteFill>

      {/* LAYER 1: STRICTLY BEHIND SUBJECT CUTOUT (z < 0 words + back 1px orbit arc) */}
      <AbsoluteFill style={{ zIndex: 2, pointerEvents: 'none' }}>
        {props.showOrbitGuide && (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ position: 'absolute', inset: 0, opacity: 0.22 * enterP * exitP }}
          >
            <path
              d={backArcD}
              fill="none"
              stroke="rgba(245, 247, 250, 0.55)"
              strokeWidth={Math.max(1, px(1.1))}
              strokeDasharray={`${px(4)} ${px(8)}`}
            />
          </svg>
        )}
        {backWords.map(renderWord)}
      </AbsoluteFill>

      {/* LAYER 2: SUBJECT CUTOUT (RVM Alpha Layer) */}
      <AbsoluteFill style={{ zIndex: 3, pointerEvents: 'none', overflow: 'hidden' }}>
        <Img
          src={resolveAssetUrl(props.subjectCutoutUrl)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center bottom',
            transform: `translate3d(${(driftX * 1.35).toFixed(2)}px, ${(driftY * 1.35).toFixed(2)}px, 0) scale(${fgScale.toFixed(4)})`,
            filter: `drop-shadow(0 ${px(16)}px ${px(34)}px rgba(0, 0, 0, 0.52))`,
          }}
        />
      </AbsoluteFill>

      {/* LAYER 3: STRICTLY IN FRONT OF SUBJECT CUTOUT (z >= 0 words + front 1px orbit arc) */}
      <AbsoluteFill style={{ zIndex: 4, pointerEvents: 'none' }}>
        {props.showOrbitGuide && (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ position: 'absolute', inset: 0, opacity: 0.34 * enterP * exitP }}
          >
            <defs>
              <linearGradient id="orbitFrontArc" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(245,247,250,0.08)" />
                <stop offset="50%" stopColor={hexToRgba(accent, 0.85)} />
                <stop offset="100%" stopColor="rgba(245,247,250,0.08)" />
              </linearGradient>
            </defs>
            <path
              d={frontArcD}
              fill="none"
              stroke="url(#orbitFrontArc)"
              strokeWidth={Math.max(1.1, px(1.4))}
            />
          </svg>
        )}
        {frontWords.map(renderWord)}
      </AbsoluteFill>

      {/* LAYER 4: Subtle editorial halation & optical corner vignette */}
      <AbsoluteFill
        style={{
          zIndex: 5,
          pointerEvents: 'none',
          background: `radial-gradient(ellipse 92% 88% at 50% 48%, transparent 62%, rgba(5, 7, 10, 0.44) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};
