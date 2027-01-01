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
  EDITORIAL_V3,
  SfxCue,
  ThemeProfile,
  createSfxCue,
  getThemeProfile,
  hexToRgba,
  resolveAssetUrl,
  useEditorialScale,
} from '../theme/editorialV3';
import {
  CameraState25D,
  EditorialHeadline,
  EditorialMicroDatum,
  EditorialMicroLabel,
  Stage25D,
} from './Stage25D';

export const THEME_SHOWCASE_DURATION = 300; // 10.0s @ 30fps (4 themes x 2.5s = 75f each)

export const ThemeShowcase25DSchema = z.object({
  /** Same hero transparent PNG displayed across all 4 thematic environments */
  assetUrl: z.string().default('./demo/chronograph.png'),
  /** Optional blurred real backdrop for fishing-outdoor segment */
  outdoorBackdropUrl: z.string().default('./demo/backdrops/lake-dawn.jpg'),
  /** Optional blurred real backdrop for workshop-tech segment */
  workshopBackdropUrl: z.string().default('./demo/backdrops/workshop-bench.jpg'),
});

export type ThemeShowcase25DProps = z.infer<typeof ThemeShowcase25DSchema>;

export const defaultThemeShowcase25DProps: ThemeShowcase25DProps = {
  assetUrl: './demo/chronograph.png',
  outdoorBackdropUrl: './demo/backdrops/lake-dawn.jpg',
  workshopBackdropUrl: './demo/backdrops/workshop-bench.jpg',
};

interface ThemeSegment {
  id: ThemeProfile;
  index: string;
  label: string;
  headline: string;
  datum: string;
  lightOrigin: 'top-center' | 'top-left' | 'top-right' | 'rim-back';
  useBackdrop?: 'outdoor' | 'workshop';
}

const SEGMENTS: ThemeSegment[] = [
  {
    id: 'base-studio',
    index: '01',
    label: 'BASE / NORMAL',
    headline: 'ARQUITECTURA *BASE*',
    datum: '#07090C · #FF2E2E · CENITAL NEUTRA',
    lightOrigin: 'top-center',
  },
  {
    id: 'fishing-outdoor',
    index: '02',
    label: 'PESCA / CAMPO',
    headline: 'LUZ DE *CAMPO*',
    datum: '#061317 · CÁUSTICAS · #E8A838',
    lightOrigin: 'top-left',
    useBackdrop: 'outdoor',
  },
  {
    id: 'workshop-tech',
    index: '03',
    label: 'TALLER / 3D',
    headline: 'MODO *TALLER*',
    datum: '#0B0D10 · RETÍCULA CAD · #FF5526',
    lightOrigin: 'top-right',
    useBackdrop: 'workshop',
  },
  {
    id: 'kinetic-sport',
    index: '04',
    label: 'GYM / RETO',
    headline: 'IMPACTO *PURO*',
    datum: '#050507 · HAZ DURO · #FF2E2E',
    lightOrigin: 'top-center',
  },
];

export function getThemeShowcaseSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ts-seg-1', 4, fps, 'callout_tick', 0.65, 'Ambiente 01: Base / Normal'),
    createSfxCue('ts-seg-2', 75, fps, 'light_sweep', 0.85, 'Cambio a Pesca / Campo'),
    createSfxCue('ts-seg-3', 150, fps, 'light_sweep', 0.85, 'Cambio a Taller / 3D'),
    createSfxCue('ts-seg-4', 225, fps, 'impact_sub', 0.92, 'Cambio a Gym / Reto'),
  ];
}

export const ThemeShowcase25D: React.FC<ThemeShowcase25DProps> = (rawProps) => {
  const props = useMemo(() => ThemeShowcase25DSchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();

  const segDuration = 75;
  const segIndex = Math.min(3, Math.floor(frame / segDuration));
  const localFrame = frame - segIndex * segDuration;
  const seg = SEGMENTS[segIndex];
  const env = getThemeProfile(seg.id);
  const accent = env.defaultAccent;
  const t = frame / fps;

  // Brief optical wipe flash right on each 2.5s theme cut
  const cutFlash =
    segIndex > 0
      ? interpolate(localFrame, [0, 3, 12], [0.65, 0.4, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  const enterP = spring({
    frame: localFrame,
    fps,
    config: { damping: 20, stiffness: 130, mass: 0.9 },
  });

  const backdropBlurUrl =
    seg.useBackdrop === 'outdoor'
      ? props.outdoorBackdropUrl
      : seg.useBackdrop === 'workshop'
        ? props.workshopBackdropUrl
        : undefined;

  const cameraState: CameraState25D = {
    x: Math.sin(t * 0.6) * 14,
    y: Math.cos(t * 0.5) * 8,
    zoom: interpolate(localFrame, [0, segDuration], [1.01, 1.09]),
    rotateZ: Math.sin(t * 0.45) * 0.45,
    focusDepth: 0,
  };

  return (
    <Stage25D
      camera={cameraState}
      themeProfile={seg.id}
      backdropBlurUrl={backdropBlurUrl}
      lightOrigin={seg.lightOrigin}
      accentColor={accent}
      telemetryLabel={`THEME ${seg.index} / 04 // ${seg.id.toUpperCase()}`}
      beamIntensity={1.15}
      redAtmosphere={0.44}
      particleSeed={3104}
      filterPrefix="ts25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Crisp Top 4-Theme Switcher Strip (clearly identifies active environment) */}
          <div
            style={{
              position: 'absolute',
              top: px(66),
              left: px(96),
              right: px(96),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            {SEGMENTS.map((s, idx) => {
              const active = idx === segIndex;
              const sAccent = getThemeProfile(s.id).defaultAccent;
              return (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: px(8),
                    opacity: active ? 1 : 0.3,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: px(8) }}>
                    <span
                      style={{
                        width: px(7),
                        height: px(7),
                        borderRadius: '50%',
                        backgroundColor: active ? sAccent : EDITORIAL_V3.colors.inkMuted,
                        boxShadow: active ? `0 0 ${px(14)}px ${sAccent}` : undefined,
                      }}
                    />
                    <span
                      style={{
                        fontFamily: EDITORIAL_V3.fonts.mono,
                        fontSize: px(15),
                        fontWeight: active ? 500 : 400,
                        letterSpacing: '0.18em',
                        color: active ? EDITORIAL_V3.colors.inkPrimary : EDITORIAL_V3.colors.inkMuted,
                      }}
                    >
                      {s.label}
                    </span>
                  </div>
                  <div
                    style={{
                      height: Math.max(1.5, px(1.5)),
                      width: px(active ? 190 : 80),
                      backgroundColor: active ? sAccent : EDITORIAL_V3.colors.hairlineFaint,
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Left-Side Editorial Typography Showing How Identical Scene Transforms by Theme */}
          <div
            key={seg.id}
            style={{
              position: 'absolute',
              left: px(108),
              top: px(360),
              width: px(760),
              opacity: enterP,
              transform: `translate3d(${px((1 - enterP) * -28)}px, 0, 0)`,
            }}
          >
            <EditorialMicroLabel
              text={`AMBIENTE ${seg.index} // ${seg.label}`}
              enterFrame={segIndex * segDuration + 2}
              accentColor={accent}
              pacing="snappy"
              style={{ marginBottom: px(18) }}
            />
            <EditorialHeadline
              text={seg.headline}
              enterFrame={segIndex * segDuration + 4}
              size={84}
              accentColor={accent}
              pacing="snappy"
              maxWidth={760}
            />
            <div
              style={{
                marginTop: px(26),
                marginBottom: px(18),
                width: px(160 * enterP),
                height: Math.max(1, px(1.2)),
                background: `linear-gradient(90deg, ${accent}, transparent)`,
              }}
            />
            <EditorialMicroDatum
              text={seg.datum}
              enterFrame={segIndex * segDuration + 9}
              accentColor={accent}
              pacing="snappy"
            />
          </div>

          {/* Brief Optical Transition Flash on Theme Cut */}
          {cutFlash > 0.01 && (
            <AbsoluteFill
              style={{
                background: `radial-gradient(ellipse 80% 70% at 50% 50%, ${hexToRgba(accent, cutFlash * 0.35)} 0%, rgba(255,255,255,${(cutFlash * 0.25).toFixed(3)}) 45%, transparent 80%)`,
                mixBlendMode: 'screen',
                pointerEvents: 'none',
              }}
            />
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D: Identical Hero Chronograph PNG Floating Cleanly on the Right */}
      <AbsoluteFill>
        <div
          style={{
            position: 'absolute',
            left: px(1330 - 310),
            top: px(545 - 310 + Math.sin(t * 1.45) * 9),
            width: px(620),
            height: px(620),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `rotateY(${(Math.sin(t * 0.72) * 5).toFixed(2)}deg)`,
            filter: `drop-shadow(0 ${px(28)}px ${px(50)}px rgba(0,0,0,0.85))`,
          }}
        >
          <Img
            src={resolveAssetUrl(props.assetUrl)}
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        </div>
      </AbsoluteFill>
    </Stage25D>
  );
};
