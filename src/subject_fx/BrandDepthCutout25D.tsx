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
import { Stage25D } from '../components/Stage25D';
import {
  AccentColorSchema,
  AspectModeSchema,
  EDITORIAL_V3,
  PacingSchema,
  SfxCue,
  ThemeProfileSchema,
  createSfxCue,
  getSafeZoneInsets,
  getSpringsForPacing,
  hexToRgba,
  lerp,
  parseMixedHeadline,
  resolveAssetUrl,
  resolveThemeAccent,
  useEditorialScale,
} from '../theme/editorialV3';

export const BRAND_DEPTH_CUTOUT_DURATION = 150; // 5.0s @ 30fps

export const BrandDepthCutout25DSchema = z.object({
  /** Strictly dark architectural brand themeProfile (ZERO cream/beige) */
  themeProfile: ThemeProfileSchema.default('base-studio'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('dramatic'),
  aspectMode: AspectModeSchema.default('16:9'),
  /** Full-frame alpha subject cutout (RVM GPU rotoscopy layer) */
  subjectCutoutUrl: z.string().default('./demo/subject/demo_subject_cutout.png'),
  /** Optional heavily blurred real location backdrop under Stage25D (~14% opacity) */
  backgroundUrl: z.string().optional(),
  /** Uppercase mono micro-label at top */
  microLabel: z.string().max(30).default('PRINCIPIO · 01'),
  /** Monumental top headline line rendered BEHIND the subject's head */
  headlineLine1: z.string().max(18).default('PRECISIÓN'),
  /** Second monumental line rendered BEHIND the head/shoulders (wrap in *...* for serif italic accent) */
  headlineLine2: z.string().max(18).default('*absoluta*'),
  /** Discreet mono text gliding along the front architectural accent ribbon across the chest */
  ribbonLabel: z.string().max(40).default('SIN ATAJOS · PROCESO REAL'),
  /** Cinematic contrast treatment on the subject cutout */
  subjectTreatment: z
    .enum(['monochrome-cinema', 'desaturated-contrast', 'natural'])
    .default('monochrome-cinema'),
  /** Normalized Y position of back ribbon passing behind the neck (0-1) */
  ribbonNeckY: z.number().min(0.35).max(0.72).default(0.555),
  /** Normalized Y position of front ribbon crossing cleanly across the chest (0-1) */
  ribbonChestY: z.number().min(0.55).max(0.88).default(0.73),
});

export type BrandDepthCutout25DProps = z.infer<typeof BrandDepthCutout25DSchema>;

export const defaultBrandDepthCutout25DProps: BrandDepthCutout25DProps = {
  themeProfile: 'base-studio',
  pacing: 'dramatic',
  aspectMode: '16:9',
  subjectCutoutUrl: './demo/subject/demo_subject_cutout.png',
  microLabel: 'PRINCIPIO · 01',
  headlineLine1: 'PRECISIÓN',
  headlineLine2: '*absoluta*',
  ribbonLabel: 'SIN ATAJOS · PROCESO REAL',
  subjectTreatment: 'monochrome-cinema',
  ribbonNeckY: 0.555,
  ribbonChestY: 0.73,
};

export function getBrandDepthCutoutSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('sfx-bdc-impact', 4, fps, 'impact_sub', 0.85, 'Entrada editorial del sujeto'),
    createSfxCue('sfx-bdc-ribbon', 24, fps, 'light_sweep', 0.76, 'Barrido de cinta arquitectónica'),
    createSfxCue('sfx-bdc-lock', 46, fps, 'rack_focus', 0.58, 'Asentamiento tipográfico trasero'),
  ];
}

export const BrandDepthCutout25D: React.FC<BrandDepthCutout25DProps> = (rawProps) => {
  const props = useMemo(() => BrandDepthCutout25DSchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);

  const isPortrait = props.aspectMode === '9:16' || height > width;
  const safe = getSafeZoneInsets(isPortrait ? 'reels-9x16' : 'youtube-16x9');
  const tNorm = durationInFrames > 1 ? frame / (durationInFrames - 1) : 0;

  const subjectIn = spring({
    frame: Math.max(0, frame - 2),
    fps,
    config: springs.cameraGlide,
  });

  const textIn1 = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: springs.textReveal,
  });

  const textIn2 = spring({
    frame: Math.max(0, frame - 16),
    fps,
    config: springs.textReveal,
  });

  const backRibbonP = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: springs.lineDraw,
  });

  const frontRibbonP = spring({
    frame: Math.max(0, frame - 26),
    fps,
    config: springs.whipPan,
  });

  const exitP = interpolate(frame, [durationInFrames - 16, durationInFrames - 2], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Living depth parallax between background headline, subject, and front ribbon
  const bgTextScale = lerp(0.97, 1.03, tNorm);
  const bgTextY = lerp(px(14), px(-12), tNorm);
  const subjectScale = lerp(1.01, 1.075, tNorm);
  const subjectY = lerp(px(28) * (1 - subjectIn), px(-8) * tNorm, subjectIn);
  const ribbonTextShift = lerp(px(64), px(-96), tNorm);

  // Subject photographic contrast grade (strictly dark editorial cinema)
  const subjectFilter =
    props.subjectTreatment === 'monochrome-cinema'
      ? `grayscale(0.92) contrast(1.2) brightness(0.96) drop-shadow(0 ${px(18)}px ${px(42)}px rgba(0, 0, 0, 0.72))`
      : props.subjectTreatment === 'desaturated-contrast'
        ? `saturate(0.42) contrast(1.14) brightness(0.97) drop-shadow(0 ${px(18)}px ${px(42)}px rgba(0, 0, 0, 0.68))`
        : `contrast(1.06) drop-shadow(0 ${px(18)}px ${px(42)}px rgba(0, 0, 0, 0.65))`;

  const line1Segments = parseMixedHeadline(props.headlineLine1);
  const line2Segments = parseMixedHeadline(props.headlineLine2);

  const line1Size = isPortrait ? px(164) : px(208);
  const line2Size = isPortrait ? px(176) : px(228);

  const renderBigLine = (
    segments: ReturnType<typeof parseMixedHeadline>,
    baseSize: number,
    revealP: number,
    yShift: number
  ) => (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'baseline',
        whiteSpace: 'nowrap',
        opacity: revealP * exitP,
        transform: `translate3d(0, ${(yShift + (1 - revealP) * px(36)).toFixed(2)}px, 0)`,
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
              fontSize: baseSize,
              lineHeight: 0.86,
              letterSpacing: '-0.02em',
              color: accent,
              textShadow: `0 0 ${px(56)}px ${hexToRgba(accent, 0.42)}, 0 ${px(10)}px ${px(38)}px rgba(0, 0, 0, 0.78)`,
            }}
          >
            {seg.text}
          </span>
        ) : (
          <span
            key={i}
            style={{
              fontFamily: EDITORIAL_V3.fonts.sans,
              fontWeight: 900,
              fontSize: baseSize,
              lineHeight: 0.88,
              letterSpacing: '-0.045em',
              color: EDITORIAL_V3.colors.inkPrimary,
              textShadow: `0 ${px(10)}px ${px(42)}px rgba(0, 0, 0, 0.72)`,
            }}
          >
            {seg.text}
          </span>
        )
      )}
    </div>
  );

  // Architectural back ribbon (behind neck) and front ribbon (crossing chest)
  const backY = height * props.ribbonNeckY;
  const frontY = height * props.ribbonChestY;
  const ribbonHeightBack = px(28);
  const ribbonHeightFront = px(38);

  return (
    <Stage25D
      themeProfile={props.themeProfile}
      backdropBlurUrl={props.backgroundUrl}
      lightOrigin="top-center"
      accentColor={accent}
      camera={{ x: 0, y: 0, zoom: 1.0, rotateZ: 0 }}
      beamIntensity={1.15}
    >
      {/* LAYER 1: MONUMENTAL HEADLINE + BACK ARCHITECTURAL RIBBON (STRICTLY BEHIND SUBJECT) */}
      <AbsoluteFill style={{ zIndex: 2, pointerEvents: 'none', overflow: 'hidden' }}>
        {/* Monumental mixed editorial headline positioned cleanly behind head & shoulders */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: isPortrait ? `${safe.topPct + 6}%` : '14%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: px(4),
            transform: `translate3d(0, ${bgTextY.toFixed(2)}px, 0) scale(${bgTextScale.toFixed(4)})`,
          }}
        >
          {renderBigLine(line1Segments, line1Size, textIn1, 0)}
          {renderBigLine(line2Segments, line2Size, textIn2, -px(14))}
        </div>

        {/* Back architectural ribbon passing BEHIND the neck/collar */}
        <div
          style={{
            position: 'absolute',
            left: '-12%',
            width: '124%',
            top: backY,
            height: ribbonHeightBack,
            transform: `translateY(-50%) rotate(-5.8deg) scaleX(${backRibbonP.toFixed(4)})`,
            transformOrigin: 'left center',
            opacity: 0.72 * exitP,
            filter: `blur(${px(1.2).toFixed(2)}px)`,
            background: `linear-gradient(90deg, ${hexToRgba(accent, 0.06)} 0%, ${hexToRgba(accent, 0.28)} 48%, ${hexToRgba(accent, 0.08)} 100%)`,
            borderTop: `${Math.max(1, px(1.2))}px solid ${hexToRgba(accent, 0.62)}`,
            borderBottom: `${Math.max(1, px(1))}px solid ${hexToRgba(accent, 0.35)}`,
          }}
        />
      </AbsoluteFill>

      {/* LAYER 2: SUBJECT CUTOUT IN HIGH-CONTRAST EDITORIAL MONOCHROME */}
      <AbsoluteFill style={{ zIndex: 3, pointerEvents: 'none', overflow: 'hidden' }}>
        <Img
          src={resolveAssetUrl(props.subjectCutoutUrl)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center bottom',
            opacity: subjectIn * exitP,
            transform: `translate3d(0, ${subjectY.toFixed(2)}px, 0) scale(${subjectScale.toFixed(4)})`,
            filter: subjectFilter,
          }}
        />
      </AbsoluteFill>

      {/* LAYER 3: FRONT ARCHITECTURAL ACCENT RIBBON CROSSING CHEST + TOP MICRO-LABEL */}
      <AbsoluteFill style={{ zIndex: 4, pointerEvents: 'none', overflow: 'hidden' }}>
        {/* Crisp architectural front ribbon crossing cleanly across chest with razor accent rails */}
        <div
          style={{
            position: 'absolute',
            left: '-10%',
            width: '120%',
            top: frontY,
            height: ribbonHeightFront,
            transform: `translateY(-50%) rotate(4.2deg)`,
            clipPath: `inset(0 ${((1 - frontRibbonP) * 100).toFixed(2)}% 0 0)`,
            opacity: exitP,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: `linear-gradient(90deg, rgba(7, 9, 12, 0.15) 0%, rgba(10, 14, 20, 0.78) 22%, rgba(10, 14, 20, 0.82) 78%, rgba(7, 9, 12, 0.15) 100%)`,
            borderTop: `${Math.max(1.5, px(1.8))}px solid ${accent}`,
            borderBottom: `${Math.max(1, px(1.1))}px solid ${hexToRgba(accent, 0.55)}`,
            boxShadow: `0 0 ${px(28)}px ${hexToRgba(accent, 0.32)}, 0 ${px(12)}px ${px(30)}px rgba(0, 0, 0, 0.65)`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: px(42),
              whiteSpace: 'nowrap',
              transform: `translate3d(${ribbonTextShift.toFixed(2)}px, 0, 0)`,
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontWeight: 600,
              fontSize: px(15),
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
              color: EDITORIAL_V3.colors.inkPrimary,
            }}
          >
            {[0, 1, 2, 3].map((rep) => (
              <span
                key={rep}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: px(28),
                }}
              >
                <span>{props.ribbonLabel}</span>
                <span
                  style={{
                    width: px(6),
                    height: px(6),
                    borderRadius: '50%',
                    backgroundColor: accent,
                    boxShadow: `0 0 ${px(10)}px ${accent}`,
                  }}
                />
              </span>
            ))}
          </div>
        </div>

        {/* Minimal editorial micro-label at top safe edge */}
        {props.microLabel && (
          <div
            style={{
              position: 'absolute',
              top: isPortrait ? `${safe.topPct}%` : px(48),
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: px(14),
              opacity: textIn1 * exitP * 0.88,
            }}
          >
            <span
              style={{
                width: px(28 * textIn1),
                height: Math.max(1, px(1)),
                backgroundColor: hexToRgba(accent, 0.85),
              }}
            />
            <span
              style={{
                fontFamily: EDITORIAL_V3.fonts.mono,
                fontWeight: 500,
                fontSize: px(15),
                letterSpacing: '0.28em',
                textTransform: 'uppercase',
                color: EDITORIAL_V3.colors.inkSecondary,
              }}
            >
              {props.microLabel}
            </span>
            <span
              style={{
                width: px(28 * textIn1),
                height: Math.max(1, px(1)),
                backgroundColor: hexToRgba(accent, 0.85),
              }}
            />
          </div>
        )}
      </AbsoluteFill>
    </Stage25D>
  );
};
