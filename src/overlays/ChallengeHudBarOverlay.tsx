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
  clamp,
  createSfxCue,
  getSpringsForPacing,
  hexToRgba,
  resolveAssetUrl,
  resolveThemeAccent,
  useEditorialScale,
} from '../theme/editorialV3';

export const CHALLENGE_HUD_BAR_DURATION = 180; // 6.0s @ 30fps

export const ChallengeHudBarOverlaySchema = z.object({
  themeProfile: ThemeProfileSchema.default('fishing-outdoor'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('editorial'),
  /** Edge placement leaving center of camera shot 100% unobstructed */
  edge: z.enum(['top', 'bottom']).default('top'),
  /** Short category prefix (e.g. "RETO", "MISIÓN", "FASE") */
  label: z.string().max(18).default('RETO'),
  /** Total steps/milestones (2..6) */
  totalSteps: z.number().int().min(2).max(6).default(3),
  /** Starting completed count before animated advance */
  fromStep: z.number().int().min(0).max(5).default(1),
  /** Target completed count reached during animation */
  toStep: z.number().int().min(1).max(6).default(2),
  /** Short suffix (e.g. "COMPLETADOS", "LOGRADOS") */
  statusSuffix: z.string().max(20).default('COMPLETADOS'),
  /** Optional demo-only backdrop (undefined = 100% transparent alpha) */
  previewBackdropUrl: z.string().optional(),
});

export type ChallengeHudBarOverlayProps = z.infer<typeof ChallengeHudBarOverlaySchema>;

export const defaultChallengeHudBarOverlayProps: ChallengeHudBarOverlayProps = {
  themeProfile: 'fishing-outdoor',
  pacing: 'editorial',
  edge: 'top',
  label: 'RETO',
  totalSteps: 3,
  fromStep: 1,
  toStep: 2,
  statusSuffix: 'COMPLETADOS',
};

const HUD_BEATS = {
  enter: 6,
  advance: 58,
  exitStart: 156,
} as const;

export function getChallengeHudBarSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ov-hud-in', HUD_BEATS.enter, fps, 'callout_tick', 0.6, 'Entrada barra HUD'),
    createSfxCue('ov-hud-advance', HUD_BEATS.advance, fps, 'success_chime', 0.88, 'Avance y pulso de hito completado'),
    createSfxCue('ov-hud-out', HUD_BEATS.exitStart, fps, 'whoosh_soft', 0.45, 'Retiro discreto HUD'),
  ];
}

export const ChallengeHudBarOverlay: React.FC<ChallengeHudBarOverlayProps> = (rawProps) => {
  const props = useMemo(
    () => ChallengeHudBarOverlaySchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);

  const enterP = spring({
    frame: Math.max(0, frame - HUD_BEATS.enter),
    fps,
    config: springs.textReveal,
  });
  const advanceP = spring({
    frame: Math.max(0, frame - HUD_BEATS.advance),
    fps,
    config: springs.whipPan,
  });
  const exitP = interpolate(frame, [HUD_BEATS.exitStart, durationInFrames - 4], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const pulseProg = interpolate(frame, [HUD_BEATS.advance, HUD_BEATS.advance + 28], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const safeFrom = clamp(props.fromStep, 0, props.totalSteps);
  const safeTo = clamp(props.toStep, 1, props.totalSteps);
  const displayedCount = frame >= HUD_BEATS.advance + 4 ? safeTo : safeFrom;
  const fillRatio =
    (safeFrom + (safeTo - safeFrom) * clamp(advanceP, 0, 1)) / props.totalSteps;

  const isTop = props.edge === 'top';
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

      {/* Ultra-Subtle Edge Progress HUD leaving center frame 100% unobstructed */}
      <div
        style={{
          position: 'absolute',
          left: px(96),
          right: px(96),
          ...(isTop ? { top: px(54) } : { bottom: px(54) }),
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: px(12),
          opacity: enterP * exitP,
          transform: `translate3d(0, ${px((1 - enterP) * (isTop ? -18 : 18))}px, 0)`,
        }}
      >
        {/* Crisp editorial readout */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: px(14),
            textShadow: `0 ${px(2)}px ${px(14)}px rgba(0, 0, 0, 0.92), 0 ${px(6)}px ${px(28)}px rgba(0, 0, 0, 0.72)`,
          }}
        >
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontSize: px(16),
              letterSpacing: '0.26em',
              color: 'rgba(255, 255, 255, 0.84)',
            }}
          >
            {props.label}
          </span>
          <span style={{ color: accent, fontSize: px(16) }}>·</span>
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.sans,
              fontWeight: 800,
              fontSize: px(24),
              letterSpacing: '0.04em',
              color: '#FFFFFF',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span style={{ color: accent }}>{displayedCount}</span> / {props.totalSteps}{' '}
            <span style={{ fontWeight: 400, fontSize: px(16), letterSpacing: '0.22em' }}>
              {props.statusSuffix}
            </span>
          </span>
        </div>

        {/* Fine 1.5px progress rail with precision step nodes */}
        <div
          style={{
            position: 'relative',
            width: px(520),
            height: px(20),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* Base dim track */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '50%',
              height: Math.max(1.2, px(1.4)),
              transform: 'translateY(-50%)',
              backgroundColor: 'rgba(255, 255, 255, 0.28)',
              boxShadow: `0 ${px(2)}px ${px(10)}px rgba(0, 0, 0, 0.85)`,
            }}
          />

          {/* Animated illuminated fill */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              width: `${clamp(fillRatio * 100, 0, 100).toFixed(2)}%`,
              top: '50%',
              height: px(2.4),
              transform: 'translateY(-50%)',
              backgroundColor: accent,
              boxShadow: `0 0 ${px(16)}px ${hexToRgba(accent, 0.85)}`,
            }}
          />

          {/* Fine step nodes */}
          {Array.from({ length: props.totalSteps }, (_, idx) => {
            const stepNum = idx + 1;
            const isCompleted = stepNum <= displayedCount;
            const isNewlyCompleted = stepNum === safeTo && frame >= HUD_BEATS.advance;
            return (
              <div
                key={stepNum}
                style={{
                  position: 'relative',
                  width: px(12),
                  height: px(12),
                  borderRadius: '50%',
                  backgroundColor: isCompleted ? accent : 'rgba(12, 16, 22, 0.85)',
                  border: `${Math.max(1.4, px(1.6))}px solid ${isCompleted ? '#FFFFFF' : 'rgba(255,255,255,0.55)'}`,
                  boxShadow: isCompleted
                    ? `0 0 ${px(16)}px ${hexToRgba(accent, 0.9)}`
                    : `0 ${px(2)}px ${px(8)}px rgba(0,0,0,0.8)`,
                  zIndex: 2,
                }}
              >
                {isNewlyCompleted && pulseProg > 0 && pulseProg < 1 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: px(12 + pulseProg * 46),
                      height: px(12 + pulseProg * 46),
                      borderRadius: '50%',
                      border: `${Math.max(1.2, px(1.4))}px solid ${accent}`,
                      transform: 'translate(-50%, -50%)',
                      opacity: (1 - pulseProg) * 0.9,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
