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
  getSafeZoneInsets,
  getSpringsForPacing,
  hexToRgba,
  lerp,
  resolveAssetUrl,
  resolveStageEnvironment,
  resolveThemeAccent,
  useEditorialScale,
} from '../theme/editorialV3';

export const FACE_TRACK_HUD_DURATION = 150; // 5.0s @ 30fps

export const FaceTrackPointSchema = z.object({
  frame: z.number().min(0),
  /** Normalized horizontal face center (0-1), directly compatible with MediaPipe output */
  x: z.number().min(0).max(1),
  /** Normalized vertical face center (0-1), directly compatible with MediaPipe output */
  y: z.number().min(0).max(1),
  /** Optional MediaPipe detection confidence (0-1) */
  confidence: z.number().min(0).max(1).optional(),
});

export type FaceTrackPoint = z.infer<typeof FaceTrackPointSchema>;

export const FaceTrackHudOverlaySchema = z.object({
  themeProfile: ThemeProfileSchema.default('base-studio'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('snappy'),
  aspectMode: AspectModeSchema.default('16:9'),
  /** Optional background camera layer (undefined = transparent alpha HUD overlay) */
  backgroundUrl: z.string().optional().default('./demo/subject/demo_subject_bg.png'),
  /** Optional RVM alpha subject cutout so the giant impact figure sits BEHIND the head */
  subjectCutoutUrl: z.string().optional().default('./demo/subject/demo_subject_cutout.png'),
  /** Keyframes exported from MediaPipe Face Detection on PC */
  trackPoints: z
    .array(FaceTrackPointSchema)
    .min(1)
    .default([
      { frame: 0, x: 0.494, y: 0.422, confidence: 0.97 },
      { frame: 38, x: 0.506, y: 0.417, confidence: 0.99 },
      { frame: 78, x: 0.511, y: 0.426, confidence: 0.99 },
      { frame: 116, x: 0.499, y: 0.421, confidence: 0.98 },
      { frame: 150, x: 0.503, y: 0.419, confidence: 0.99 },
    ]),
  /** Open reticle box size in 1080p reference px (keeps center & eyes 100% clear) */
  reticleSize: z.number().min(150).max(420).default(285),
  /** Monumental impact datum/word placed BEHIND the subject in brand accent */
  behindValue: z.string().max(18).default('98.4%'),
  /** Micro uppercase label above the behindValue */
  behindMicroLabel: z.string().max(26).default('PRECISIÓN REAL'),
  /** Prefix tag for minimal telemetry readout */
  trackTag: z.string().max(20).default('TRACK'),
  /**
   * When true (demo stills), subtly pans the still layers in lockstep with `trackPoints`
   * so real tracking motion is visible. Set false in PC pipeline when feeding moving video!
   */
  syncDemoCameraMotion: z.boolean().default(true),
});

export type FaceTrackHudOverlayProps = z.infer<typeof FaceTrackHudOverlaySchema>;

export const defaultFaceTrackHudOverlayProps: FaceTrackHudOverlayProps = {
  themeProfile: 'base-studio',
  pacing: 'snappy',
  aspectMode: '16:9',
  backgroundUrl: './demo/subject/demo_subject_bg.png',
  subjectCutoutUrl: './demo/subject/demo_subject_cutout.png',
  trackPoints: [
    { frame: 0, x: 0.494, y: 0.422, confidence: 0.97 },
    { frame: 38, x: 0.506, y: 0.417, confidence: 0.99 },
    { frame: 78, x: 0.511, y: 0.426, confidence: 0.99 },
    { frame: 116, x: 0.499, y: 0.421, confidence: 0.98 },
    { frame: 150, x: 0.503, y: 0.419, confidence: 0.99 },
  ],
  reticleSize: 285,
  behindValue: '98.4%',
  behindMicroLabel: 'PRECISIÓN REAL',
  trackTag: 'TRACK',
  syncDemoCameraMotion: true,
};

export function getFaceTrackHudSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('sfx-ft-acquire', 10, fps, 'callout_tick', 0.72, 'Adquisición de mira facial'),
    createSfxCue('sfx-ft-stat', 20, fps, 'impact_sub', 0.78, 'Revelado de cifra trasera'),
    createSfxCue('sfx-ft-lock', 46, fps, 'shutter_click', 0.55, 'Confirmación de tracking'),
  ];
}

function sampleRawTrack(points: FaceTrackPoint[], f: number): { x: number; y: number; conf: number } {
  const sorted = [...points].sort((a, b) => a.frame - b.frame);
  if (sorted.length === 1 || f <= sorted[0].frame) {
    return { x: sorted[0].x, y: sorted[0].y, conf: sorted[0].confidence ?? 0.99 };
  }
  const last = sorted[sorted.length - 1];
  if (f >= last.frame) {
    return { x: last.x, y: last.y, conf: last.confidence ?? 0.99 };
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (f >= a.frame && f <= b.frame) {
      const span = Math.max(1e-6, b.frame - a.frame);
      const t = (f - a.frame) / span;
      // Smoothstep easing for silky optical tracking
      const s = t * t * (3 - 2 * t);
      return {
        x: lerp(a.x, b.x, s),
        y: lerp(a.y, b.y, s),
        conf: lerp(a.confidence ?? 0.99, b.confidence ?? 0.99, s),
      };
    }
  }
  return { x: last.x, y: last.y, conf: last.confidence ?? 0.99 };
}

/**
 * Exponentially damped smoothing window around current frame to simulate spring-damped
 * optical face tracking on raw MediaPipe keyframes without frame-to-frame jitter.
 */
function sampleDampedTrack(points: FaceTrackPoint[], frame: number) {
  const weights = [0.1, 0.16, 0.24, 0.26, 0.24];
  const offsets = [-6, -4, -2, -1, 0];
  let sx = 0;
  let sy = 0;
  let sc = 0;
  for (let i = 0; i < weights.length; i++) {
    const p = sampleRawTrack(points, Math.max(0, frame + offsets[i]));
    sx += p.x * weights[i];
    sy += p.y * weights[i];
    sc += p.conf * weights[i];
  }
  return { x: sx, y: sy, conf: sc };
}

export const FaceTrackHudOverlay: React.FC<FaceTrackHudOverlayProps> = (rawProps) => {
  const props = useMemo(() => FaceTrackHudOverlaySchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const env = resolveStageEnvironment(props.themeProfile);
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);

  const isPortrait = props.aspectMode === '9:16' || height > width;
  const safe = getSafeZoneInsets(isPortrait ? 'reels-9x16' : 'youtube-16x9');
  const tNorm = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;

  const reticleIn = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: springs.microLock,
  });

  const statIn = spring({
    frame: Math.max(0, frame - 16),
    fps,
    config: springs.textReveal,
  });

  const exitP = interpolate(frame, [durationInFrames - 16, durationInFrames - 2], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const rawPos = sampleRawTrack(props.trackPoints, frame);
  const smoothPos = sampleDampedTrack(props.trackPoints, frame);

  // Synchronize gentle handheld camera drift for demo stills so the face genuinely moves
  const demoShiftX = props.syncDemoCameraMotion ? (rawPos.x - 0.503) * width : 0;
  const demoShiftY = props.syncDemoCameraMotion ? (rawPos.y - 0.422) * height : 0;
  const camScale = props.syncDemoCameraMotion ? lerp(1.03, 1.07, tNorm) : 1.0;

  const cx = smoothPos.x * width;
  const cy = smoothPos.y * height;

  const boxSize = isPortrait ? px(props.reticleSize * 1.1) : px(props.reticleSize);
  const half = boxSize * 0.5;
  const cornerLen = boxSize * 0.14;
  const strokeW = Math.max(1.2, px(1.5));

  // Scale-in settle on reticle acquisition (contracts cleanly from 1.24 -> 1.0)
  const acquireScale = lerp(1.26, 1.0, reticleIn);
  const pulseDot = 0.6 + 0.4 * Math.sin((frame / fps) * 6.0);

  // Pixel coordinate telemetry readout (1920x1080 or 1080x1920 reference)
  const refW = isPortrait ? 1080 : 1920;
  const refH = isPortrait ? 1920 : 1080;
  const coordX = String(Math.round(smoothPos.x * refW)).padStart(4, '0');
  const coordY = String(Math.round(smoothPos.y * refH)).padStart(4, '0');
  const confText = smoothPos.conf.toFixed(2);

  // Clamp telemetry block inside safe zone, anchored cleanly to bottom-right corner of open reticle
  // (keeps mono readout over dark background bokeh, completely clear of giant behindValue above)
  const telemetryLeft = clamp(
    cx + half + px(18),
    width * (safe.leftPct / 100),
    width * (1 - safe.rightPct / 100) - px(270)
  );
  const telemetryTop = clamp(
    cy + half - px(36),
    height * (safe.topPct / 100),
    height * (1 - safe.bottomPct / 100) - px(70)
  );

  const behindFontSize = isPortrait ? px(210) : px(268);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: props.backgroundUrl ? env.bgDeep : 'transparent',
        overflow: 'hidden',
      }}
    >
      {/* LAYER 0: Optional real background footage */}
      {props.backgroundUrl && (
        <AbsoluteFill style={{ zIndex: 1, overflow: 'hidden' }}>
          <Img
            src={resolveAssetUrl(props.backgroundUrl)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center bottom',
              transform: `translate3d(${demoShiftX.toFixed(2)}px, ${demoShiftY.toFixed(2)}px, 0) scale(${camScale.toFixed(4)})`,
            }}
          />
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse 86% 80% at 50% 45%, transparent 45%, rgba(5, 7, 10, 0.72) 100%)`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* LAYER 1: MONUMENTAL IMPACT FIGURE BEHIND THE SUBJECT'S HEAD */}
      <AbsoluteFill
        style={{
          zIndex: 2,
          pointerEvents: 'none',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start',
          paddingTop: isPortrait ? `${safe.topPct + 5}%` : '9.5%',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            opacity: statIn * exitP,
            transform: `translate3d(${(demoShiftX * 0.35).toFixed(2)}px, ${(demoShiftY * 0.35 + (1 - statIn) * px(34)).toFixed(2)}px, 0) scale(${(0.95 + statIn * 0.05).toFixed(4)})`,
          }}
        >
          {props.behindMicroLabel && (
            <span
              style={{
                fontFamily: EDITORIAL_V3.fonts.mono,
                fontWeight: 600,
                fontSize: px(16),
                letterSpacing: '0.32em',
                textTransform: 'uppercase',
                color: 'rgba(245, 247, 250, 0.78)',
                textShadow: `0 ${px(2)}px ${px(16)}px rgba(0, 0, 0, 0.9)`,
                marginBottom: px(4),
              }}
            >
              {props.behindMicroLabel}
            </span>
          )}
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.sans,
              fontWeight: 900,
              fontSize: behindFontSize,
              lineHeight: 0.88,
              letterSpacing: '-0.05em',
              fontVariantNumeric: 'tabular-nums',
              color: accent,
              textShadow: `0 0 ${px(56)}px ${hexToRgba(accent, 0.42)}, 0 ${px(12)}px ${px(44)}px rgba(0, 0, 0, 0.78)`,
              whiteSpace: 'nowrap',
            }}
          >
            {props.behindValue}
          </span>
        </div>
      </AbsoluteFill>

      {/* LAYER 2: OPTIONAL RVM ALPHA SUBJECT CUTOUT (OCCLUDES GIANT FIGURE BEHIND HEAD) */}
      {props.subjectCutoutUrl && (
        <AbsoluteFill style={{ zIndex: 3, pointerEvents: 'none', overflow: 'hidden' }}>
          <Img
            src={resolveAssetUrl(props.subjectCutoutUrl)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center bottom',
              transform: `translate3d(${demoShiftX.toFixed(2)}px, ${demoShiftY.toFixed(2)}px, 0) scale(${camScale.toFixed(4)})`,
              filter: `drop-shadow(0 ${px(14)}px ${px(32)}px rgba(0, 0, 0, 0.52))`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* LAYER 3: MINIMAL 1PX OPEN-CORNER FACE RETICLE + JETBRAINS MONO TELEMETRY */}
      <AbsoluteFill style={{ zIndex: 4, pointerEvents: 'none' }}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: 'absolute', inset: 0, opacity: reticleIn * exitP }}
        >
          <g
            transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) scale(${acquireScale.toFixed(4)})`}
          >
            {/* Open L-corners ONLY — center remains 100% open so eyes are never covered */}
            {/* Top-Left */}
            <path
              d={`M ${-half} ${-half + cornerLen} L ${-half} ${-half} L ${-half + cornerLen} ${-half}`}
              fill="none"
              stroke={EDITORIAL_V3.colors.inkPrimary}
              strokeWidth={strokeW}
            />
            {/* Top-Right */}
            <path
              d={`M ${half - cornerLen} ${-half} L ${half} ${-half} L ${half} ${-half + cornerLen}`}
              fill="none"
              stroke={EDITORIAL_V3.colors.inkPrimary}
              strokeWidth={strokeW}
            />
            {/* Bottom-Left */}
            <path
              d={`M ${-half} ${half - cornerLen} L ${-half} ${half} L ${-half + cornerLen} ${half}`}
              fill="none"
              stroke={EDITORIAL_V3.colors.inkPrimary}
              strokeWidth={strokeW}
            />
            {/* Bottom-Right (accent highlight connecting to telemetry) */}
            <path
              d={`M ${half - cornerLen} ${half} L ${half} ${half} L ${half} ${half - cornerLen}`}
              fill="none"
              stroke={accent}
              strokeWidth={strokeW * 1.15}
            />

            {/* Discreet 1px outer mid-ticks (never inside face) */}
            <line
              x1={-half - px(10)}
              y1={0}
              x2={-half - px(2)}
              y2={0}
              stroke="rgba(245,247,250,0.45)"
              strokeWidth={Math.max(1, px(1))}
            />
            <line
              x1={half + px(2)}
              y1={0}
              x2={half + px(10)}
              y2={0}
              stroke="rgba(245,247,250,0.45)"
              strokeWidth={Math.max(1, px(1))}
            />
            <line
              x1={0}
              y1={-half - px(10)}
              x2={0}
              y2={-half - px(2)}
              stroke="rgba(245,247,250,0.45)"
              strokeWidth={Math.max(1, px(1))}
            />
            <line
              x1={0}
              y1={half + px(2)}
              x2={0}
              y2={half + px(10)}
              stroke="rgba(245,247,250,0.45)"
              strokeWidth={Math.max(1, px(1))}
            />

            {/* Delicate hairline leader from bottom-right corner to telemetry */}
            <line
              x1={half + px(2)}
              y1={half - px(26)}
              x2={half + px(16)}
              y2={half - px(26)}
              stroke={hexToRgba(accent, 0.85)}
              strokeWidth={Math.max(1, px(1))}
            />
          </g>
        </svg>

        {/* Discreet JetBrains Mono Telemetry — ZERO opaque box */}
        <div
          style={{
            position: 'absolute',
            left: telemetryLeft,
            top: telemetryTop,
            display: 'flex',
            flexDirection: 'column',
            gap: px(4),
            opacity: reticleIn * exitP,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: px(8) }}>
            <span
              style={{
                width: px(6),
                height: px(6),
                borderRadius: '50%',
                backgroundColor: accent,
                opacity: pulseDot,
                boxShadow: `0 0 ${px(10)}px ${accent}`,
                display: 'inline-block',
              }}
            />
            <span
              style={{
                fontFamily: EDITORIAL_V3.fonts.mono,
                fontWeight: 600,
                fontSize: px(14),
                letterSpacing: '0.16em',
                fontVariantNumeric: 'tabular-nums',
                color: EDITORIAL_V3.colors.inkPrimary,
                textShadow: `0 ${px(2)}px ${px(12)}px rgba(0, 0, 0, 0.96)`,
                whiteSpace: 'nowrap',
              }}
            >
              {props.trackTag} · X {coordX} · Y {coordY}
            </span>
          </div>

          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontWeight: 400,
              fontSize: px(12),
              letterSpacing: '0.2em',
              fontVariantNumeric: 'tabular-nums',
              color: 'rgba(245, 247, 250, 0.72)',
              paddingLeft: px(14),
              textShadow: `0 ${px(2)}px ${px(10)}px rgba(0, 0, 0, 0.95)`,
              whiteSpace: 'nowrap',
            }}
          >
            LOCK · CONF {confText}
          </span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
