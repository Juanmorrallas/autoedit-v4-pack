import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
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

export const HAND_DRAWN_CALLOUT_DURATION = 150; // 5.0s @ 30fps

export const HandDrawnShapeSchema = z.enum(['circle', 'arrow-curve', 'underline']);
export type HandDrawnShape = z.infer<typeof HandDrawnShapeSchema>;

export const HandDrawnCalloutOverlaySchema = z.object({
  themeProfile: ThemeProfileSchema.default('workshop-tech'),
  accentColor: AccentColorSchema.optional(),
  pacing: PacingSchema.default('snappy'),
  /** Organic hand-drawn annotation type */
  shape: HandDrawnShapeSchema.default('circle'),
  /** Normalized target horizontal coordinate (0.1..0.9) */
  x: z.number().min(0.1).max(0.9).default(0.47),
  /** Normalized target vertical coordinate (0.1..0.9) */
  y: z.number().min(0.1).max(0.9).default(0.68),
  /** Annotation scale multiplier */
  scale: z.number().min(0.6).max(1.6).default(1.0),
  /** Short 1-3 word callout label */
  label: z.string().max(26).default('PIEZA CLAVE'),
  /** Optional demo-only backdrop (undefined = 100% transparent alpha) */
  previewBackdropUrl: z.string().optional(),
});

export type HandDrawnCalloutOverlayProps = z.infer<typeof HandDrawnCalloutOverlaySchema>;

export const defaultHandDrawnCalloutOverlayProps: HandDrawnCalloutOverlayProps = {
  themeProfile: 'workshop-tech',
  pacing: 'snappy',
  shape: 'circle',
  x: 0.46,
  y: 0.67,
  scale: 1.0,
  label: 'PIEZA CLAVE',
};

export function getHandDrawnCalloutSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ov-hd-draw', 8, fps, 'marker_stroke', 0.85, 'Trazo orgánico tipo tinta/tiza'),
    createSfxCue('ov-hd-label', 24, fps, 'callout_tick', 0.68, 'Etiqueta corta de anotación'),
  ];
}

export const HandDrawnCalloutOverlay: React.FC<HandDrawnCalloutOverlayProps> = (rawProps) => {
  const props = useMemo(
    () => HandDrawnCalloutOverlaySchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, 'industrial-tech', props.themeProfile);
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);

  const drawP = interpolate(frame, [8, 36], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const labelP = spring({
    frame: Math.max(0, frame - 22),
    fps,
    config: springs.textReveal,
  });
  const exitP = interpolate(frame, [durationInFrames - 20, durationInFrames - 4], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Subtle organic chalk/ink jitter every 6 frames for authentic hand-drawn cinema texture
  const boilStep = Math.floor(frame / 6) % 3;
  const boilRot = (boilStep - 1) * 0.45;

  const cx = props.x * 1920;
  const cy = props.y * 1080;
  const s = props.scale;

  // Hand-crafted organic asymmetric ink paths around local origin (0,0)
  const pathData = useMemo(() => {
    if (props.shape === 'arrow-curve') {
      return {
        main: 'M -180 -120 C -110 -140, -45 -70, -12 -14',
        tip: 'M -36 -28 L -10 -10 L -34 10',
        len: 320,
        labelOffsetX: -200,
        labelOffsetY: -162,
      };
    }
    if (props.shape === 'underline') {
      return {
        main: 'M -165 22 C -60 8, 55 30, 170 12 M -140 34 C -40 24, 65 40, 148 26',
        tip: '',
        len: 760,
        labelOffsetX: 0,
        labelOffsetY: -44,
      };
    }
    // Default 'circle': slightly imperfect double-sweep hand-drawn ink oval loop
    return {
      main: 'M -138 -24 C -148 -98, -32 -128, 72 -106 C 162 -86, 174 14, 118 76 C 58 136, -98 124, -142 44 C -164 4, -138 -52, -74 -84',
      tip: '',
      len: 1080,
      labelOffsetX: 162,
      labelOffsetY: -102,
    };
  }, [props.shape]);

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

      {/* Organic Hand-Drawn SVG Stroke with Optical Halation */}
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          overflow: 'visible',
          opacity: exitP,
        }}
      >
        <defs>
          <filter id="hd-halation" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${s}) rotate(${boilRot})`}>
          {/* Soft dark shadow pass underneath for contrast on bright video areas */}
          <path
            d={pathData.main}
            fill="none"
            stroke="rgba(0, 0, 0, 0.55)"
            strokeWidth={7}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={pathData.len}
            strokeDashoffset={pathData.len * (1 - drawP)}
            transform="translate(2 4)"
          />
          {/* Accent halation stroke */}
          <path
            d={pathData.main}
            fill="none"
            stroke={accent}
            strokeWidth={4.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={pathData.len}
            strokeDashoffset={pathData.len * (1 - drawP)}
            filter="url(#hd-halation)"
          />
          {/* Fine bright chalk core */}
          <path
            d={pathData.main}
            fill="none"
            stroke="#FFF7EE"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={pathData.len}
            strokeDashoffset={pathData.len * (1 - drawP)}
            opacity={0.92}
          />
          {pathData.tip && (
            <path
              d={pathData.tip}
              fill="none"
              stroke={accent}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={120}
              strokeDashoffset={120 * (1 - Math.max(0, (drawP - 0.72) / 0.28))}
              filter="url(#hd-halation)"
            />
          )}
        </g>
      </svg>

      {/* Crisp Short Editorial Callout Label (1-3 words, zero background box) */}
      <div
        style={{
          position: 'absolute',
          left: px(cx + pathData.labelOffsetX * s),
          top: px(cy + pathData.labelOffsetY * s),
          transform: `translate(${props.shape === 'underline' ? '-50%' : '0'}, ${px((1 - labelP) * 12)}px)`,
          opacity: labelP * exitP,
        }}
      >
        <div
          style={{
            fontFamily: EDITORIAL_V3.fonts.serifItalic,
            fontStyle: 'italic',
            fontWeight: 400,
            fontSize: px(46),
            lineHeight: 1.05,
            color: '#FFFFFF',
            textShadow: `0 0 ${px(22)}px ${hexToRgba(accent, 0.75)}, 0 ${px(3)}px ${px(16)}px rgba(0, 0, 0, 0.95)`,
            whiteSpace: 'nowrap',
          }}
        >
          {props.label}
        </div>
      </div>
    </AbsoluteFill>
  );
};
