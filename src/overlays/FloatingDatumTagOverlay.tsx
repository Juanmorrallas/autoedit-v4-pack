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

export const FLOATING_DATUM_TAG_DURATION = 120; // 4.0s @ 30fps

export const FloatingDatumTagOverlaySchema = z.object({
  themeProfile: ThemeProfileSchema.default('kinetic-sport'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('snappy'),
  corner: z
    .enum(['top-right', 'top-left', 'bottom-right', 'bottom-left'])
    .default('top-right'),
  /** Short uppercase micro-label (e.g. "COSTO TOTAL", "PESO REAL", "RETO") */
  microLabel: z.string().max(26).default('COSTO REAL'),
  /** Hero figure or crisp punchy datum (e.g. "$180 MXN", "35 GRAMOS", "INTENTO 04") */
  valueText: z.string().max(24).default('$180 MXN'),
  /** Optional demo-only camera backdrop (undefined = 100% transparent alpha) */
  previewBackdropUrl: z.string().optional(),
});

export type FloatingDatumTagOverlayProps = z.infer<typeof FloatingDatumTagOverlaySchema>;

export const defaultFloatingDatumTagOverlayProps: FloatingDatumTagOverlayProps = {
  themeProfile: 'kinetic-sport',
  pacing: 'snappy',
  corner: 'top-right',
  microLabel: 'COSTO REAL',
  valueText: '$180 MXN',
};

export function getFloatingDatumTagSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ov-dt-pop', 6, fps, 'callout_tick', 0.82, 'Golpe de dato flotante'),
    createSfxCue('ov-dt-out', 100, fps, 'whoosh_soft', 0.45, 'Salida limpia'),
  ];
}

export const FloatingDatumTagOverlay: React.FC<FloatingDatumTagOverlayProps> = (rawProps) => {
  const props = useMemo(
    () => FloatingDatumTagOverlaySchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);

  const popP = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: springs.whipPan,
  });
  const lineP = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: springs.lineDraw,
  });
  const exitP = interpolate(frame, [durationInFrames - 18, durationInFrames - 4], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isRight = props.corner.includes('right');
  const isBottom = props.corner.includes('bottom');

  const posStyle: React.CSSProperties = {
    ...(isRight ? { right: px(84), alignItems: 'flex-end', textAlign: 'right' } : { left: px(84), alignItems: 'flex-start', textAlign: 'left' }),
    ...(isBottom ? { bottom: px(82) } : { top: px(76) }),
  };

  const kenBurns = interpolate(frame, [0, durationInFrames], [1.0, 1.04]);

  return (
    <AbsoluteFill style={{ backgroundColor: 'transparent', overflow: 'hidden' }}>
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

      {/* Corner Floating Hero Datum — ZERO closed boxes, razor accent hairline */}
      <div
        style={{
          position: 'absolute',
          ...posStyle,
          display: 'flex',
          flexDirection: 'column',
          opacity: popP * exitP,
          transform: `translate3d(${px((1 - popP) * (isRight ? 36 : -36))}px, 0, 0) scale(${(0.92 + popP * 0.08).toFixed(4)})`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: px(9),
            marginBottom: px(8),
          }}
        >
          {!isRight && (
            <span
              style={{
                width: px(7),
                height: px(7),
                borderRadius: '50%',
                backgroundColor: accent,
                boxShadow: `0 0 ${px(12)}px ${accent}`,
                display: 'inline-block',
              }}
            />
          )}
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontWeight: 600,
              fontSize: px(18),
              letterSpacing: '0.24em',
              textTransform: 'uppercase',
              color: '#F5F7FA',
              textShadow: `0 ${px(2)}px ${px(12)}px rgba(0, 0, 0, 0.96), 0 ${px(4)}px ${px(24)}px rgba(0, 0, 0, 0.82)`,
            }}
          >
            {props.microLabel}
          </span>
          {isRight && (
            <span
              style={{
                width: px(7),
                height: px(7),
                borderRadius: '50%',
                backgroundColor: accent,
                boxShadow: `0 0 ${px(12)}px ${accent}`,
                display: 'inline-block',
              }}
            />
          )}
        </div>

        <span
          style={{
            fontFamily: EDITORIAL_V3.fonts.sans,
            fontWeight: 900,
            fontSize: px(88),
            lineHeight: 0.98,
            letterSpacing: '-0.04em',
            fontVariantNumeric: 'tabular-nums',
            color: '#FFFFFF',
            textShadow: `0 ${px(6)}px ${px(26)}px rgba(0, 0, 0, 0.92), 0 ${px(14)}px ${px(48)}px rgba(0, 0, 0, 0.72)`,
            whiteSpace: 'nowrap',
          }}
        >
          {props.valueText}
        </span>

        {/* Fine dynamic accent hairline */}
        <div
          style={{
            marginTop: px(14),
            width: px(210 * lineP),
            height: Math.max(1.8, px(2)),
            background: isRight
              ? `linear-gradient(90deg, transparent, ${accent})`
              : `linear-gradient(90deg, ${accent}, transparent)`,
            boxShadow: `0 0 ${px(16)}px ${hexToRgba(accent, 0.75)}`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
