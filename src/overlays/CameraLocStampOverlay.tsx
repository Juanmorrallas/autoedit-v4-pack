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
  EDITORIAL_V3,
  PacingSchema,
  SfxCue,
  ThemeProfileSchema,
  createSfxCue,
  getSpringsForPacing,
  hexToRgba,
  resolveAssetUrl,
  resolveThemeAccent,
  useEditorialScale,
} from '../theme/editorialV3';

export const CAMERA_LOC_STAMP_DURATION = 150; // 5.0s @ 30fps

export const CameraLocStampOverlaySchema = z.object({
  themeProfile: ThemeProfileSchema.default('fishing-outdoor'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('editorial'),
  corner: z.enum(['top-left', 'bottom-left', 'top-right']).default('top-left'),
  /** Primary cinema stamp line (e.g. "06:14 AM · PRESA SAN PANCHO") */
  primaryText: z.string().default('06:14 AM · PRESA SAN PANCHO'),
  /** Secondary micro telemetry datum (e.g. "12°C · 2,140M") */
  secondaryText: z.string().default('12°C · 2,140M'),
  /** Optional demo-only background image (undefined = 100% transparent alpha for DaVinci Resolve) */
  previewBackdropUrl: z.string().optional(),
});

export type CameraLocStampOverlayProps = z.infer<typeof CameraLocStampOverlaySchema>;

export const defaultCameraLocStampOverlayProps: CameraLocStampOverlayProps = {
  themeProfile: 'fishing-outdoor',
  pacing: 'editorial',
  corner: 'top-left',
  primaryText: '06:14 AM · PRESA SAN PANCHO',
  secondaryText: '12°C · 2,140M',
};

export function getCameraLocStampSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ov-loc-in', 6, fps, 'callout_tick', 0.65, 'Entrada sello de ubicación'),
    createSfxCue('ov-loc-out', 128, fps, 'whoosh_soft', 0.45, 'Salida limpia de sello'),
  ];
}

export const CameraLocStampOverlay: React.FC<CameraLocStampOverlayProps> = (rawProps) => {
  const props = useMemo(
    () => CameraLocStampOverlaySchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);

  const enterP = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: springs.textReveal,
  });
  const subP = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: springs.textReveal,
  });
  const exitP = interpolate(frame, [durationInFrames - 22, durationInFrames - 4], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const vis = enterP * exitP;
  const dotPulse = 0.62 + 0.38 * Math.sin((frame / fps) * 4.2);

  const posStyle: React.CSSProperties =
    props.corner === 'bottom-left'
      ? { left: px(76), bottom: px(74), alignItems: 'flex-start' }
      : props.corner === 'top-right'
        ? { right: px(76), top: px(68), alignItems: 'flex-end', textAlign: 'right' }
        : { left: px(76), top: px(68), alignItems: 'flex-start' };

  const isRight = props.corner === 'top-right';
  const kenBurns = interpolate(frame, [0, durationInFrames], [1.0, 1.045]);

  return (
    <AbsoluteFill style={{ backgroundColor: 'transparent', overflow: 'hidden' }}>
      {/* Optional preview-only realistic camera backdrop (never rendered when undefined) */}
      {props.previewBackdropUrl && (
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <Img
            src={resolveAssetUrl(props.previewBackdropUrl)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${kenBurns.toFixed(4)})`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* Minimal Cinema Location Stamp (ZERO boxes, ZERO cards, crisp optical shadow) */}
      <div
        style={{
          position: 'absolute',
          ...posStyle,
          display: 'flex',
          flexDirection: 'column',
          gap: px(8),
          opacity: vis,
          transform: `translate3d(${px((1 - enterP) * (isRight ? 22 : -22))}px, 0, 0)`,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            flexDirection: isRight ? 'row-reverse' : 'row',
            gap: px(12),
          }}
        >
          {/* Minimal pulsing telemetry dot */}
          <span
            style={{
              width: px(8),
              height: px(8),
              borderRadius: '50%',
              backgroundColor: accent,
              opacity: dotPulse,
              boxShadow: `0 0 ${px(14)}px ${hexToRgba(accent, 0.85)}`,
              flexShrink: 0,
            }}
          />
          {/* Thin 1px vertical cinema stem */}
          <span
            style={{
              width: Math.max(1.2, px(1.2)),
              height: px(20 * enterP),
              backgroundColor: 'rgba(245, 247, 250, 0.55)',
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.sans,
              fontWeight: 700,
              fontSize: px(24),
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: '#FFFFFF',
              textShadow: `0 ${px(2)}px ${px(14)}px rgba(0, 0, 0, 0.85), 0 ${px(6)}px ${px(28)}px rgba(0, 0, 0, 0.72)`,
              whiteSpace: 'nowrap',
            }}
          >
            {props.primaryText}
          </span>
        </div>

        {/* Secondary micro datum */}
        <div
          style={{
            paddingLeft: isRight ? 0 : px(33),
            paddingRight: isRight ? px(33) : 0,
            opacity: subP * exitP,
            transform: `translate3d(0, ${px((1 - subP) * 8)}px, 0)`,
          }}
        >
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontWeight: 500,
              fontSize: px(17),
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: accent,
              textShadow: `0 ${px(2)}px ${px(12)}px rgba(0, 0, 0, 0.92), 0 0 ${px(18)}px ${hexToRgba(accent, 0.35)}`,
              whiteSpace: 'nowrap',
            }}
          >
            {props.secondaryText}
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
