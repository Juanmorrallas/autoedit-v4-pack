import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { z } from 'zod';
import {
  AccentColorSchema,
  SfxCue,
  ThemeProfileSchema,
  clamp,
  createSfxCue,
  hexToRgba,
  lerp,
  resolveAssetUrl,
  resolveThemeAccent,
  useEditorialScale,
} from '../theme/editorialV3';

export const CINEMATIC_FLASH_CUT_DURATION = 90; // 3.0s @ 30fps

export const CinematicFlashCutOverlaySchema = z.object({
  themeProfile: ThemeProfileSchema.default('workshop-tech'),
  accentColor: AccentColorSchema.optional(),
  /** Exact frame where the real video clip cut occurs underneath this transparent overlay */
  cutFrame: z.number().int().min(18).max(72).default(45),
  /** Direction of the warm anamorphic light-leak sweep */
  direction: z.enum(['left-to-right', 'right-to-left']).default('left-to-right'),
  /** Peak optical flash intensity (0.5..1.2) */
  intensity: z.number().min(0.5).max(1.2).default(1.0),
  /** Optional demo-only Clip A backdrop (shown before cutFrame in MP4 previews; undefined = 100% transparent) */
  previewBackdropUrl: z.string().optional(),
  /** Optional demo-only Clip B backdrop (shown at/after cutFrame in MP4 previews) */
  previewBackdropAfterUrl: z.string().optional(),
});

export type CinematicFlashCutOverlayProps = z.infer<typeof CinematicFlashCutOverlaySchema>;

export const defaultCinematicFlashCutOverlayProps: CinematicFlashCutOverlayProps = {
  themeProfile: 'workshop-tech',
  cutFrame: 45,
  direction: 'left-to-right',
  intensity: 1.0,
};

export function getCinematicFlashCutSfxCues(
  cutFrame = 45,
  fps = 30
): SfxCue[] {
  return [
    createSfxCue('ov-fc-rise', Math.max(0, cutFrame - 14), fps, 'light_sweep', 0.78, 'Entrada light-leak cálido'),
    createSfxCue('ov-fc-cut', cutFrame, fps, 'flash_cut', 0.96, 'Destello óptico exacto en corte'),
  ];
}

export const CinematicFlashCutOverlay: React.FC<CinematicFlashCutOverlayProps> = (rawProps) => {
  const props = useMemo(
    () => CinematicFlashCutOverlaySchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);

  const cut = props.cutFrame;
  const startF = Math.max(0, cut - 20);
  const endF = Math.min(durationInFrames - 1, cut + 24);

  // Asymmetric light-leak envelope peaking sharply right on `cutFrame`
  const envelope =
    frame < cut
      ? interpolate(frame, [startF, cut], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.in(Easing.cubic),
        })
      : interpolate(frame, [cut, endF], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        });

  // Fast peak white-warm core flash centered tightly on the 6 frames around `cutFrame`
  const coreFlash = interpolate(frame, [cut - 5, cut, cut + 6], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const sweepProg = interpolate(frame, [startF, endF], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.quad),
  });
  const isLtr = props.direction === 'left-to-right';
  const beamX = isLtr ? lerp(-25, 125, sweepProg) : lerp(125, -25, sweepProg);
  const skew = isLtr ? -16 : 16;

  // Demo-only real clip cut between backdrop A and backdrop B right at `cutFrame`
  const activeBackdrop =
    frame < cut
      ? props.previewBackdropUrl
      : props.previewBackdropAfterUrl ?? props.previewBackdropUrl;
  const kenBurns =
    frame < cut
      ? interpolate(frame, [0, cut], [1.0, 1.05])
      : interpolate(frame, [cut, durationInFrames], [1.03, 1.0]);

  const alpha = clamp(envelope * props.intensity, 0, 1);

  return (
    <AbsoluteFill style={{ backgroundColor: 'transparent', overflow: 'hidden' }}>
      {/* Preview-only real clip-A -> clip-B hard cut (NEVER rendered when undefined!) */}
      {activeBackdrop && (
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <Img
            src={resolveAssetUrl(activeBackdrop)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${kenBurns.toFixed(4)})`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* 1. Organic Warm Anamorphic Light-Leak Bloom Sweeping Across Frame */}
      {alpha > 0.005 && (
        <>
          <div
            style={{
              position: 'absolute',
              top: px(-160),
              bottom: px(-160),
              left: `${beamX}%`,
              width: px(920),
              transform: `translateX(-50%) skewX(${skew}deg)`,
              background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(accent, alpha * 0.42)} 24%, rgba(255, 226, 178, ${(alpha * 0.72).toFixed(3)}) 48%, rgba(255, 250, 242, ${(alpha * 0.88).toFixed(3)}) 52%, ${hexToRgba(accent, alpha * 0.36)} 74%, transparent 100%)`,
              filter: `blur(${px(32)}px)`,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />

          {/* 2. Organic Corner Film-Burn Halation Glow */}
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse 68% 62% at ${clamp(beamX, 15, 85)}% 48%, rgba(255, 232, 190, ${(alpha * 0.56).toFixed(3)}) 0%, ${hexToRgba(accent, alpha * 0.32)} 42%, transparent 78%)`,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />

          {/* 3. Razor Horizontal Anamorphic Optical Flare Streak */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '50%',
              height: px(8 + coreFlash * 24),
              transform: 'translateY(-50%)',
              background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(accent, alpha * 0.65)} 25%, rgba(255, 252, 246, ${(alpha * 0.96).toFixed(3)}) 50%, ${hexToRgba(accent, alpha * 0.65)} 75%, transparent 100%)`,
              filter: `blur(${px(6)}px)`,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />
        </>
      )}

      {/* 4. Peak Cut-Frame Fullscreen Optical Flash */}
      {coreFlash > 0.01 && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 100% 100% at 50% 50%, rgba(255, 250, 242, ${(coreFlash * 0.88 * props.intensity).toFixed(3)}) 0%, ${hexToRgba(accent, coreFlash * 0.45 * props.intensity)} 70%, rgba(255, 232, 196, ${(coreFlash * 0.65 * props.intensity).toFixed(3)}) 100%)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}
    </AbsoluteFill>
  );
};
