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
  SafeZoneModeSchema,
  SfxCue,
  ThemeProfileSchema,
  clamp,
  createSfxCue,
  getSafeZoneInsets,
  getSpringsForPacing,
  hexToRgba,
  resolveAssetUrl,
  resolveThemeAccent,
  useEditorialScale,
} from '../theme/editorialV3';

export const SPATIAL_TILT_CAPTIONS_DURATION = 180; // 6.0s @ 30fps

const SpatialPhraseSchema = z.object({
  /** Short 2-4 word phrase; wrap hero emphasis word in *asterisks* */
  text: z.string().min(1).max(38),
  startFrame: z.number().int().min(0),
  endFrame: z.number().int().min(8),
});

export const SpatialTiltCaptionsOverlaySchema = z.object({
  themeProfile: ThemeProfileSchema.default('base-studio'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('editorial'),
  aspectMode: AspectModeSchema.default('16:9'),
  safeZoneMode: SafeZoneModeSchema.default('youtube-16x9'),
  /** Negative-space anchor beside or above the subject */
  placement: z.enum(['right', 'left', 'top-right', 'top-left']).default('right'),
  /** Subtle 3D horizontal perspective angle (degrees) */
  tiltYDeg: z.number().min(-24).max(24).default(-15),
  /** Subtle editorial roll angle (degrees) */
  tiltZDeg: z.number().min(-8).max(8).default(-2.2),
  /** Tiny uppercase mono context tag (empty string hides it) */
  microTag: z.string().max(26).default('CLAVE DEL PROCESO'),
  /** Sequential short blocks of 2-4 words */
  phrases: z
    .array(SpatialPhraseSchema)
    .min(1)
    .max(6)
    .default([
      { text: 'NO ES *SUERTE*', startFrame: 6, endFrame: 62 },
      { text: 'ES *SISTEMA* REAL', startFrame: 64, endFrame: 120 },
      { text: 'CADA DETALLE *CUENTA*', startFrame: 122, endFrame: 176 },
    ]),
  /** Optional demo-only camera background (undefined = 100% transparent alpha for ProRes 4444) */
  previewBackdropUrl: z.string().optional(),
  /** Optional demo-only subject cutout layered over previewBackdropUrl */
  previewSubjectCutoutUrl: z.string().optional(),
});

export type SpatialTiltCaptionsOverlayProps = z.infer<
  typeof SpatialTiltCaptionsOverlaySchema
>;

export const defaultSpatialTiltCaptionsOverlayProps: SpatialTiltCaptionsOverlayProps = {
  themeProfile: 'base-studio',
  pacing: 'editorial',
  aspectMode: '16:9',
  safeZoneMode: 'youtube-16x9',
  placement: 'right',
  tiltYDeg: -15,
  tiltZDeg: -2.2,
  microTag: 'CLAVE DEL PROCESO',
  phrases: [
    { text: 'NO ES *SUERTE*', startFrame: 6, endFrame: 62 },
    { text: 'ES *SISTEMA* REAL', startFrame: 64, endFrame: 120 },
    { text: 'CADA DETALLE *CUENTA*', startFrame: 122, endFrame: 176 },
  ],
};

export function getSpatialTiltCaptionsSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('sfx-cap-01', 6, fps, 'callout_tick', 0.55, 'Entrada frase espacial 01'),
    createSfxCue('sfx-cap-02', 64, fps, 'callout_tick', 0.62, 'Entrada frase espacial 02'),
    createSfxCue('sfx-cap-03', 122, fps, 'rack_focus', 0.72, 'Remate frase espacial 03'),
  ];
}

interface ParsedWord {
  word: string;
  isAccent: boolean;
}

function tokenizePhraseWords(raw: string): ParsedWord[] {
  const tokens: ParsedWord[] = [];
  const regex = /(\*[^*]+\*|\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const part = match[0];
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      const inner = part.slice(1, -1).split(/\s+/).filter(Boolean);
      inner.forEach((w) => tokens.push({ word: w, isAccent: true }));
    } else {
      tokens.push({ word: part, isAccent: false });
    }
  }
  return tokens;
}

export const SpatialTiltCaptionsOverlay: React.FC<SpatialTiltCaptionsOverlayProps> = (
  rawProps
) => {
  const props = useMemo(
    () => SpatialTiltCaptionsOverlaySchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);

  const isPortrait =
    props.aspectMode === '9:16' || props.safeZoneMode === 'reels-9x16' || height > width;
  const safe = getSafeZoneInsets(
    isPortrait ? 'reels-9x16' : props.safeZoneMode
  );

  // Subtle demo Ken Burns ONLY when preview backdrop is injected
  const kenBurns = interpolate(frame, [0, durationInFrames], [1.0, 1.045]);

  // Determine active phrase block
  const activePhrase = props.phrases.find(
    (p) => frame >= p.startFrame && frame <= p.endFrame
  );

  // Gentle editorial floating motion in 3D space
  const tSec = frame / fps;
  const floatY = Math.sin(tSec * 1.45) * px(5.5);
  const floatTiltY = props.tiltYDeg + Math.sin(tSec * 0.9) * 1.6;
  const floatTiltZ = props.tiltZDeg + Math.cos(tSec * 0.85) * 0.45;

  // Position cleanly in negative space respecting YouTube 16:9 or Reels 9:16 safe zones
  const isLeft = props.placement.includes('left');
  const isTop = props.placement.includes('top');

  const containerPos: React.CSSProperties = isPortrait
    ? {
        left: `${safe.leftPct}%`,
        right: `${safe.rightPct}%`,
        top: isTop ? `${safe.topPct + 3}%` : `${safe.topPct + 7}%`,
        alignItems: isLeft ? 'flex-start' : 'flex-end',
        textAlign: isLeft ? 'left' : 'right',
      }
    : {
        ...(isLeft
          ? { left: `${safe.leftPct + 2}%`, right: '56%', alignItems: 'flex-start', textAlign: 'left' }
          : { right: `${safe.rightPct + 2}%`, left: '61%', alignItems: 'flex-start', textAlign: 'left' }),
        top: isTop ? `${safe.topPct + 8}%` : '34%',
      };

  const wordFontSize = isPortrait ? px(74) : px(68);
  const accentFontSize = wordFontSize * 1.24;

  return (
    <AbsoluteFill style={{ backgroundColor: 'transparent', overflow: 'hidden' }}>
      {/* Demo-only camera backdrop (omitted in production ProRes 4444 alpha renders) */}
      {props.previewBackdropUrl && (
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <Img
            src={resolveAssetUrl(props.previewBackdropUrl)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center bottom',
              transform: `scale(${kenBurns.toFixed(4)})`,
            }}
          />
          {props.previewSubjectCutoutUrl && (
            <Img
              src={resolveAssetUrl(props.previewSubjectCutoutUrl)}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center bottom',
                transform: `scale(${(kenBurns * 1.012).toFixed(4)})`,
              }}
            />
          )}
        </AbsoluteFill>
      )}

      {/* 3D Perspective Spatial Captions Container — ZERO opaque boxes */}
      <div
        style={{
          position: 'absolute',
          ...containerPos,
          display: 'flex',
          flexDirection: 'column',
          perspective: `${px(1100)}px`,
          perspectiveOrigin: isLeft ? '20% 50%' : '80% 50%',
          pointerEvents: 'none',
        }}
      >
        {activePhrase && (() => {
          const localFrame = frame - activePhrase.startFrame;
          const remaining = activePhrase.endFrame - frame;
          const phraseFadeOut = interpolate(remaining, [0, 10], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

          const tagP = spring({
            frame: Math.max(0, localFrame),
            fps,
            config: springs.textReveal,
          });

          const words = tokenizePhraseWords(activePhrase.text);
          const hasHeroAccent = words.some((w) => w.isAccent);
          const accentPeakFrame = Math.max(0, words.findIndex((w) => w.isAccent)) * 5 + 4;
          const accentPeakP = spring({
            frame: Math.max(0, localFrame - accentPeakFrame),
            fps,
            config: springs.microLock,
          });

          return (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: px(12),
                opacity: phraseFadeOut,
                transform: `translate3d(0, ${floatY.toFixed(2)}px, 0) rotateY(${floatTiltY.toFixed(2)}deg) rotateZ(${floatTiltZ.toFixed(2)}deg)`,
                transformStyle: 'preserve-3d',
              }}
            >
              {/* Tiny uppercase mono tag with 1px accent indicator */}
              {props.microTag && (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: px(10),
                    opacity: tagP * 0.92,
                    transform: `translate3d(0, ${px((1 - tagP) * 12)}px, 0)`,
                  }}
                >
                  <span
                    style={{
                      width: px(18 * tagP),
                      height: Math.max(1.5, px(1.5)),
                      backgroundColor: accent,
                      boxShadow: `0 0 ${px(12)}px ${hexToRgba(accent, 0.7)}`,
                      display: 'inline-block',
                    }}
                  />
                  <span
                    style={{
                      fontFamily: EDITORIAL_V3.fonts.mono,
                      fontWeight: 600,
                      fontSize: px(15),
                      letterSpacing: '0.24em',
                      textTransform: 'uppercase',
                      color: 'rgba(245, 247, 250, 0.9)',
                      textShadow: `0 ${px(2)}px ${px(14)}px rgba(0, 0, 0, 0.95)`,
                    }}
                  >
                    {props.microTag}
                  </span>
                </div>
              )}

              {/* Spatial tilted word-by-word stack */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'baseline',
                  columnGap: px(16),
                  rowGap: px(4),
                  lineHeight: 0.98,
                }}
              >
                {words.map((item, idx) => {
                  const wordP = spring({
                    frame: Math.max(0, localFrame - idx * 5),
                    fps,
                    config: springs.textReveal,
                  });

                  // Subtle optical focus softness on non-accent words once hero word locks in
                  const secondaryBlur =
                    !item.isAccent && hasHeroAccent ? accentPeakP * 0.65 : 0;
                  const secondaryOpacity =
                    !item.isAccent && hasHeroAccent
                      ? 1 - accentPeakP * 0.14
                      : 1;

                  const slideY = (1 - wordP) * px(26);
                  const depthZ = item.isAccent ? px(26 * wordP) : 0;

                  return (
                    <span
                      key={`${activePhrase.startFrame}-${idx}`}
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        opacity: clamp(wordP * secondaryOpacity, 0, 1),
                        transform: `translate3d(0, ${slideY.toFixed(2)}px, ${depthZ.toFixed(2)}px)`,
                        filter:
                          secondaryBlur > 0.05
                            ? `blur(${px(secondaryBlur).toFixed(2)}px)`
                            : undefined,
                      }}
                    >
                      {item.isAccent ? (
                        <>
                          <span
                            style={{
                              fontFamily: EDITORIAL_V3.fonts.serifItalic,
                              fontStyle: 'italic',
                              fontWeight: 400,
                              fontSize: accentFontSize,
                              letterSpacing: '-0.015em',
                              color: accent,
                              textShadow: `0 0 ${px(28)}px ${hexToRgba(accent, 0.52)}, 0 ${px(6)}px ${px(24)}px rgba(0, 0, 0, 0.96)`,
                            }}
                          >
                            {item.word}
                          </span>
                          {/* Razor 1px accent hairline under hero word */}
                          <span
                            style={{
                              display: 'block',
                              marginTop: px(4),
                              height: Math.max(1.5, px(1.8)),
                              width: `${Math.round(wordP * 100)}%`,
                              background: `linear-gradient(90deg, ${accent}, ${hexToRgba(accent, 0.15)})`,
                              boxShadow: `0 0 ${px(14)}px ${hexToRgba(accent, 0.65)}`,
                            }}
                          />
                        </>
                      ) : (
                        <span
                          style={{
                            fontFamily: EDITORIAL_V3.fonts.sans,
                            fontWeight: 900,
                            fontSize: wordFontSize,
                            letterSpacing: '-0.035em',
                            color: EDITORIAL_V3.colors.inkPrimary,
                            textShadow: `0 ${px(6)}px ${px(26)}px rgba(0, 0, 0, 0.96), 0 ${px(2)}px ${px(10)}px rgba(0, 0, 0, 0.88)`,
                          }}
                        >
                          {item.word}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </div>
    </AbsoluteFill>
  );
};
