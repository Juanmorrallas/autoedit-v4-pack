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
import { EditorialHeadline } from '../components/Stage25D';

export const CLEAN_LOWER_THIRD_DURATION = 150; // 5.0s @ 30fps

export const CleanLowerThirdOverlaySchema = z.object({
  themeProfile: ThemeProfileSchema.default('workshop-tech'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('snappy'),
  side: z.enum(['left', 'right']).default('left'),
  /** Micro uppercase label above main title */
  microLabel: z.string().default('HERRAMIENTA EN PRUEBA'),
  /** Mixed editorial lower-third headline (*word* in italic serif accent) */
  headline: z.string().default('CALIBRADOR *MITUTOYO*'),
  /** Optional demo-only backdrop (undefined = 100% transparent alpha) */
  previewBackdropUrl: z.string().optional(),
});

export type CleanLowerThirdOverlayProps = z.infer<typeof CleanLowerThirdOverlaySchema>;

export const defaultCleanLowerThirdOverlayProps: CleanLowerThirdOverlayProps = {
  themeProfile: 'workshop-tech',
  pacing: 'snappy',
  side: 'left',
  microLabel: 'HERRAMIENTA EN PRUEBA',
  headline: 'CALIBRADOR *MITUTOYO*',
};

export function getCleanLowerThirdSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ov-lt-line', 4, fps, 'whoosh_soft', 0.65, 'Trazo rápido de línea 1px'),
    createSfxCue('ov-lt-title', 10, fps, 'callout_tick', 0.72, 'Aparición titular lower-third'),
    createSfxCue('ov-lt-exit', 128, fps, 'whoosh_soft', 0.45, 'Retiro suave'),
  ];
}

export const CleanLowerThirdOverlay: React.FC<CleanLowerThirdOverlayProps> = (rawProps) => {
  const props = useMemo(
    () => CleanLowerThirdOverlaySchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);

  const lineP = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: springs.lineDraw,
  });
  const labelP = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: springs.textReveal,
  });
  const exitP = interpolate(frame, [durationInFrames - 22, durationInFrames - 4], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isRight = props.side === 'right';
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

      {/* Editorial Lower-Third with ZERO background box — 1px hairline + mixed typography */}
      <div
        style={{
          position: 'absolute',
          bottom: px(84),
          ...(isRight
            ? { right: px(92), alignItems: 'flex-end', textAlign: 'right' }
            : { left: px(92), alignItems: 'flex-start', textAlign: 'left' }),
          display: 'flex',
          flexDirection: 'column',
          opacity: exitP,
          transform: `translate3d(0, ${px((1 - exitP) * 16)}px, 0)`,
        }}
      >
        {/* Micro uppercase label above */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: px(10),
            marginBottom: px(10),
            opacity: labelP,
            transform: `translate3d(0, ${px((1 - labelP) * 10)}px, 0)`,
          }}
        >
          <span
            style={{
              width: px(6),
              height: px(6),
              borderRadius: '50%',
              backgroundColor: accent,
              boxShadow: `0 0 ${px(12)}px ${hexToRgba(accent, 0.8)}`,
            }}
          />
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontWeight: 500,
              fontSize: px(16),
              letterSpacing: '0.26em',
              textTransform: 'uppercase',
              color: 'rgba(255, 255, 255, 0.88)',
              textShadow: `0 ${px(2)}px ${px(14)}px rgba(0,0,0,0.92)`,
            }}
          >
            {props.microLabel}
          </span>
        </div>

        {/* Fast-drawing razor 1px architectural hairline */}
        <div
          style={{
            width: px(420 * lineP),
            height: Math.max(1.2, px(1.4)),
            marginBottom: px(14),
            background: isRight
              ? `linear-gradient(90deg, transparent, ${accent} 65%, #FFFFFF)`
              : `linear-gradient(90deg, #FFFFFF, ${accent} 35%, transparent)`,
            boxShadow: `0 0 ${px(12)}px ${hexToRgba(accent, 0.55)}`,
          }}
        />

        {/* Mixed Editorial Headline floating cleanly over footage */}
        <EditorialHeadline
          text={props.headline}
          enterFrame={10}
          size={64}
          align={isRight ? 'right' : 'left'}
          accentColor={accent}
          pacing={props.pacing}
          maxWidth={960}
          style={{
            textShadow: `0 ${px(4)}px ${px(20)}px rgba(0,0,0,0.92), 0 ${px(10)}px ${px(40)}px rgba(0,0,0,0.75)`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
