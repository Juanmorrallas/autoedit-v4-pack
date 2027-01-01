import React, { useMemo } from 'react';
import { AbsoluteFill, Img, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  CameraStyle,
  EDITORIAL_V3,
  LightOrigin,
  MoodPreset,
  Pacing,
  ThemeProfile,
  clamp,
  createSeededRandom,
  getCameraStyleDrift,
  getSpringsForPacing,
  hexToRgba,
  parseMixedHeadline,
  resolveAssetUrl,
  resolveStageEnvironment,
  useEditorialScale,
} from '../theme/editorialV3';

export interface CameraState25D {
  x: number;
  y: number;
  zoom: number;
  rotateZ?: number;
  velocityX?: number;
  velocityY?: number;
  focusDepth?: number;
}

export interface Stage25DProps {
  camera: CameraState25D;
  /** Thematic environment profile (takes precedence over moodPreset when set) */
  themeProfile?: ThemeProfile;
  /** Optional real location frame blurred heavily behind stage (0.15-0.18 opacity) */
  backdropBlurUrl?: string;
  /** Backward-compatible atmosphere preset */
  moodPreset?: MoodPreset;
  /** Optional subtle HUD corner telemetry label */
  telemetryLabel?: string;
  /** Volumetric overhead light beam intensity */
  beamIntensity?: number;
  /** Parametric light source position */
  lightOrigin?: LightOrigin;
  /** Parametric accent hex color */
  accentColor?: string;
  /** Parametric camera motion signature */
  cameraStyle?: CameraStyle;
  /** Accent glow intensity in atmosphere */
  redAtmosphere?: number;
  /** Optional dynamic atmospheric color wash */
  atmosphereWash?: {
    topColor: string;
    bottomColor: string;
    opacity: number;
  };
  /** Optional subtle editorial halftone dot texture opacity */
  halftoneOpacity?: number;
  /** Deterministic seed for particle field */
  particleSeed?: number;
  /** Unique filter ID prefix */
  filterPrefix?: string;
  children: React.ReactNode;
  hudOverlay?: React.ReactNode;
}

interface AmbientParticle {
  id: number;
  x: number;
  y: number;
  size: number;
  depth: number;
  opacity: number;
  driftSpeedY: number;
  driftSpeedX: number;
  phase: number;
  isAccent: boolean;
}

export const Stage25D: React.FC<Stage25DProps> = ({
  camera,
  themeProfile,
  backdropBlurUrl,
  moodPreset = 'industrial-tech',
  telemetryLabel,
  beamIntensity = 1,
  lightOrigin = 'top-center',
  accentColor,
  cameraStyle = 'whip-pan',
  redAtmosphere = 0.32,
  atmosphereWash,
  halftoneOpacity = 0,
  particleSeed = 4021,
  filterPrefix = 'ae4',
  children,
  hudOverlay,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { scale, width, height, px } = useEditorialScale();

  const env = resolveStageEnvironment(themeProfile, moodPreset);
  const resolvedAccent = accentColor ?? env.defaultAccent;
  const t = frame / fps;
  const durationSec = durationInFrames / fps;
  const drift = getCameraStyleDrift(cameraStyle, t, durationSec);

  const camX = camera.x + drift.dx;
  const camY = camera.y + drift.dy;
  const camZoom = camera.zoom * (1 + drift.dZoom);
  const camRot = (camera.rotateZ ?? 0) + drift.dRot;

  const vx = Math.abs(camera.velocityX ?? 0);
  const vy = Math.abs(camera.velocityY ?? 0);
  const blurX = clamp((vx - 10) * 0.14, 0, 14) * scale;
  const blurY = clamp((vy - 10) * 0.14, 0, 10) * scale;
  const hasMotionBlur = blurX > 0.35 || blurY > 0.35;

  const beamSwayX = Math.sin(t * 0.45) * 3.0 - camX * 0.012;
  const beamPulse = (0.9 + Math.sin(t * 0.85) * 0.1) * beamIntensity;

  const lightConfig = useMemo(() => {
    switch (lightOrigin) {
      case 'top-left':
        return { leftPct: '24%', angleDeg: 18, bgSpotX: '26%', bgSpotY: '14%', isRim: false };
      case 'top-right':
        return { leftPct: '76%', angleDeg: -18, bgSpotX: '74%', bgSpotY: '14%', isRim: false };
      case 'rim-back':
        return { leftPct: '50%', angleDeg: 0, bgSpotX: '50%', bgSpotY: '52%', isRim: true };
      case 'top-center':
      default:
        return { leftPct: '50%', angleDeg: 0, bgSpotX: '50%', bgSpotY: '18%', isRim: false };
    }
  }, [lightOrigin]);

  const particles = useMemo<AmbientParticle[]>(() => {
    const rand = createSeededRandom(particleSeed);
    const list: AmbientParticle[] = [];
    for (let i = 0; i < 46; i++) {
      const tier = i < 18 ? 'far' : i < 38 ? 'mid' : 'near';
      const depth =
        tier === 'far'
          ? -0.85 + rand() * 0.35
          : tier === 'mid'
            ? -0.2 + rand() * 0.55
            : 0.55 + rand() * 0.45;
      const size =
        tier === 'far'
          ? 2 + rand() * 2.5
          : tier === 'mid'
            ? 2.2 + rand() * 3.8
            : 6 + rand() * 10;
      list.push({
        id: i,
        x: rand() * 100,
        y: rand() * 100,
        size,
        depth,
        opacity:
          tier === 'far'
            ? 0.12 + rand() * 0.18
            : tier === 'mid'
              ? 0.22 + rand() * 0.28
              : 0.09 + rand() * 0.14,
        driftSpeedY: (0.45 + rand() * 1.1) * (tier === 'near' ? 1.4 : 1),
        driftSpeedX: (rand() - 0.5) * 0.5,
        phase: rand() * Math.PI * 2,
        isAccent: rand() < 0.15,
      });
    }
    return list;
  }, [particleSeed]);

  const grainSeed = Math.floor(frame / 2) % 97;
  const grainOffsetX = ((grainSeed * 37) % 120) - 60;
  const grainOffsetY = ((grainSeed * 53) % 120) - 60;

  const motionFilterId = `${filterPrefix}-motion-blur`;
  const grainFilterId = `${filterPrefix}-sensor-grain`;
  const causticFilterId = `${filterPrefix}-caustics`;

  const formatTimecode = () => {
    const secs = Math.floor(frame / fps);
    const remFrames = frame % fps;
    return `00:${String(secs).padStart(2, '0')}:${String(remFrames).padStart(2, '0')}`;
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: env.bgDeep,
        overflow: 'hidden',
        fontFamily: EDITORIAL_V3.fonts.sans,
        color: EDITORIAL_V3.colors.inkPrimary,
        userSelect: 'none',
      }}
    >
      <svg
        width={0}
        height={0}
        style={{ position: 'absolute', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <defs>
          <filter id={motionFilterId} x="-15%" y="-15%" width="130%" height="130%">
            <feGaussianBlur
              in="SourceGraphic"
              stdDeviation={`${blurX.toFixed(2)} ${blurY.toFixed(2)}`}
            />
          </filter>
          <filter id={grainFilterId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency={env.id === 'editorial-doc' ? '0.88' : '0.78'}
              numOctaves="2"
              seed={grainSeed + 1}
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          {env.caustics && (
            <filter id={causticFilterId}>
              <feTurbulence
                type="turbulence"
                baseFrequency="0.014 0.022"
                numOctaves="2"
                seed={7}
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.45  0 0 0 0 0.85  0 0 0 0 0.82  0 0 0 0.65 -0.18"
              />
            </filter>
          )}
        </defs>
      </svg>

      {/* 1. Theme/Mood Deep Studio Backdrop */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 88% 72% at ${lightConfig.bgSpotX} ${lightConfig.bgSpotY}, ${env.bgSpot} 0%, ${env.bgMid} 44%, ${env.bgDeep} 100%)`,
        }}
      />

      {/* Optional Blurred Real-Location Backdrop (breathes real episode colors at 0.16 opacity) */}
      {backdropBlurUrl && (
        <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
          <Img
            src={resolveAssetUrl(backdropBlurUrl)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(1.16) translate3d(${(-camX * 0.03 * scale).toFixed(1)}px, ${(-camY * 0.03 * scale).toFixed(1)}px, 0)`,
              filter: `blur(${px(36)}px) saturate(1.12)`,
              opacity: 0.165,
            }}
          />
          {/* Keep dark studio grounding over blurred frame so foreground PNGs never get muddy */}
          <AbsoluteFill
            style={{
              background: `radial-gradient(ellipse 75% 70% at 50% 45%, rgba(6, 10, 14, 0.25) 0%, ${hexToRgba(env.bgDeep, 0.72)} 100%)`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* THEME LAYER: Fishing / Outdoor Subtle Animated Underwater Caustics */}
      {env.caustics && (
        <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
          <div
            style={{
              position: 'absolute',
              inset: -120,
              filter: `url(#${causticFilterId}) blur(${px(6)}px)`,
              opacity: 0.12,
              mixBlendMode: 'screen',
              transform: `translate3d(${(Math.sin(t * 0.55) * 48 * scale).toFixed(1)}px, ${(Math.cos(t * 0.42) * 32 * scale).toFixed(1)}px, 0) scale(1.12)`,
            }}
          />
          {/* Subtle dappled sunlit water shafts piercing from top */}
          {[22, 46, 68].map((leftPos, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                top: -height * 0.14,
                left: `${leftPos + Math.sin(t * 0.35 + idx * 1.4) * 2.5}%`,
                width: px(160 + idx * 45),
                height: height * 1.15,
                transformOrigin: '50% 0%',
                transform: `rotate(${(8 - idx * 6 + Math.sin(t * 0.4 + idx) * 1.8).toFixed(2)}deg)`,
                background:
                  'linear-gradient(180deg, rgba(255, 236, 186, 0.13) 0%, rgba(145, 218, 212, 0.05) 55%, transparent 90%)',
                filter: `blur(${px(18)}px)`,
                mixBlendMode: 'screen',
              }}
            />
          ))}
        </AbsoluteFill>
      )}

      {/* THEME LAYER: Workshop / 3D Subtle 1px CAD Blueprint Micro-Grid & Caliper Ticks */}
      {env.cadGrid && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            backgroundImage: `linear-gradient(rgba(255, 224, 196, 0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 224, 196, 0.055) 1px, transparent 1px)`,
            backgroundSize: `${px(72)}px ${px(72)}px`,
            maskImage:
              'radial-gradient(ellipse 76% 72% at 50% 50%, rgba(0,0,0,0.85) 10%, rgba(0,0,0,0) 85%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 76% 72% at 50% 50%, rgba(0,0,0,0.85) 10%, rgba(0,0,0,0) 85%)',
            transform: `translate3d(${(-camX * 0.12 * scale).toFixed(1)}px, ${(-camY * 0.12 * scale).toFixed(1)}px, 0)`,
          }}
        />
      )}

      {/* THEME LAYER: High-Energy / Kinetic Sport Hard Cutting Side Glare */}
      {env.highEnergyGlare && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(112deg, ${hexToRgba(resolvedAccent, 0.09)} 0%, transparent 28%, transparent 74%, rgba(235, 244, 255, 0.09) 100%)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}

      {atmosphereWash && atmosphereWash.opacity > 0.005 && (
        <AbsoluteFill
          style={{
            background: `linear-gradient(180deg, ${atmosphereWash.topColor} 0%, ${atmosphereWash.bottomColor} 100%)`,
            opacity: atmosphereWash.opacity,
            mixBlendMode: 'screen',
          }}
        />
      )}

      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, rgba(0,0,0,0) 58%, ${env.horizonTint} 84%, ${env.bgDeep} 100%)`,
        }}
      />

      {halftoneOpacity > 0.005 && (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            opacity: halftoneOpacity,
            backgroundImage: `radial-gradient(rgba(245, 247, 250, 0.55) ${Math.max(1, px(1.1))}px, transparent ${Math.max(1, px(1.1))}px)`,
            backgroundSize: `${px(18)}px ${px(18)}px`,
            maskImage:
              'radial-gradient(ellipse 72% 68% at 50% 50%, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 86%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 72% 68% at 50% 50%, rgba(0,0,0,1) 20%, rgba(0,0,0,0) 86%)',
          }}
        />
      )}

      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 46% 34% at ${52 - camX * 0.015}% ${54 - camY * 0.015}%, ${hexToRgba(resolvedAccent, 0.072 * redAtmosphere)} 0%, ${hexToRgba(resolvedAccent, 0)} 72%)`,
          mixBlendMode: 'screen',
        }}
      />

      {/* 2. Animated Volumetric Light System */}
      <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
        {env.hardVerticalBeam ? (
          <>
            {/* Kinetic-sport razor-hard vertical light shaft */}
            <div
              style={{
                position: 'absolute',
                top: -height * 0.08,
                left: '50%',
                width: width * 0.34,
                height: height * 1.18,
                transform: `translateX(-50%) translateX(${beamSwayX * 0.5}%)`,
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.08) 26%, rgba(255,255,255,0.26) 50%, rgba(255,255,255,0.08) 74%, transparent 100%)',
                opacity: beamPulse,
                filter: `blur(${px(10)}px)`,
                mixBlendMode: 'screen',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: '50%',
                width: px(3),
                height: height,
                transform: 'translateX(-50%)',
                background: `linear-gradient(180deg, rgba(255,255,255,0.35) 0%, ${hexToRgba(resolvedAccent, 0.25)} 60%, transparent 100%)`,
                filter: `blur(${px(2)}px)`,
                mixBlendMode: 'screen',
              }}
            />
          </>
        ) : lightConfig.isRim ? (
          <>
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                width: width * 0.85,
                height: height * 0.82,
                transform: `translate(-50%, -50%) translateX(${beamSwayX * 0.8}%)`,
                background: `radial-gradient(ellipse 52% 48% at 50% 50%, ${env.innerShaftCore} 0%, ${env.innerShaftMid} 44%, transparent 74%)`,
                opacity: beamPulse,
                filter: `blur(${px(28)}px)`,
                mixBlendMode: 'screen',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                width: width * 1.1,
                height: height * 0.14,
                transform: `translate(-50%, -50%) rotate(${Math.sin(t * 0.35) * 1.2}deg)`,
                background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${env.innerShaftCore} 0%, ${hexToRgba(resolvedAccent, 0.07 * beamPulse)} 45%, transparent 78%)`,
                filter: `blur(${px(20)}px)`,
                mixBlendMode: 'screen',
              }}
            />
          </>
        ) : (
          <>
            <div
              style={{
                position: 'absolute',
                top: -height * 0.18,
                left: lightConfig.leftPct,
                width: width * 1.18,
                height: height * 1.32,
                transformOrigin: '50% 0%',
                transform: `translateX(-50%) translateX(${beamSwayX}%) rotate(${(lightConfig.angleDeg + Math.sin(t * 0.35) * 1.4).toFixed(2)}deg)`,
                background: `conic-gradient(from 180deg at 50% 0%, transparent 152deg, ${env.beamOuter} 166deg, ${env.beamMid} 175deg, ${env.beamCore} 180deg, ${env.beamMid} 185deg, ${env.beamOuter} 194deg, transparent 208deg)`,
                opacity: beamPulse,
                filter: `blur(${px(24)}px)`,
                mixBlendMode: 'screen',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: -height * 0.1,
                left: lightConfig.leftPct,
                width: width * 0.62,
                height: height * 1.08,
                transformOrigin: '50% 0%',
                transform: `translateX(-50%) translateX(${beamSwayX * 1.25}%) rotate(${(lightConfig.angleDeg * 0.85).toFixed(2)}deg)`,
                background: `radial-gradient(ellipse 48% 82% at 50% 0%, ${env.innerShaftCore} 0%, ${env.innerShaftMid} 48%, transparent 78%)`,
                opacity: beamPulse,
                filter: `blur(${px(14)}px)`,
                mixBlendMode: 'screen',
              }}
            />
          </>
        )}

        <div
          style={{
            position: 'absolute',
            bottom: -height * 0.08,
            left: lightConfig.leftPct,
            width: width * 0.72,
            height: height * 0.28,
            transform: `translateX(-50%) translateX(${-camX * 0.06 * scale}px)`,
            background: `radial-gradient(ellipse 50% 50% at 50% 50%, ${env.floorSpill} 0%, transparent 72%)`,
            opacity: beamPulse,
            mixBlendMode: 'screen',
          }}
        />
      </AbsoluteFill>

      {/* 3. Far & Mid Depth Ambient Particles */}
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        {particles
          .filter((p) => p.depth <= 0.4)
          .map((p) => {
            const parallax = 1 + p.depth * 0.55;
            const organicSway =
              env.caustics || env.id === 'outdoor-field'
                ? Math.sin(t * 0.9 + p.phase) * 1.8
                : 0;
            const pxX = (p.x + t * p.driftSpeedX * env.particleDriftMult + organicSway + 100) % 100;
            const pxY = (p.y - t * p.driftSpeedY * env.particleDriftMult + 100) % 100;
            const shiftX = -camX * parallax * 0.28 * scale;
            const shiftY = -camY * parallax * 0.28 * scale;
            const twinkle = 0.65 + 0.35 * Math.sin(t * 1.8 + p.phase);
            const dofBlur =
              (Math.abs(p.depth - (camera.focusDepth ?? 0)) * 3.8 +
                (p.depth < -0.4 ? 1.5 : 0)) *
              scale;

            return (
              <div
                key={p.id}
                style={{
                  position: 'absolute',
                  left: `${pxX}%`,
                  top: `${pxY}%`,
                  width: px(p.size * env.particleScale),
                  height: px(p.size * env.particleScale),
                  borderRadius: '50%',
                  backgroundColor: p.isAccent ? resolvedAccent : env.particleLight,
                  opacity: p.opacity * twinkle,
                  transform: `translate3d(${shiftX}px, ${shiftY}px, 0)`,
                  filter: dofBlur > 0.3 ? `blur(${dofBlur.toFixed(1)}px)` : undefined,
                  boxShadow: p.isAccent
                    ? `0 0 ${px(10)}px ${hexToRgba(resolvedAccent, 0.45)}`
                    : `0 0 ${px(6)}px rgba(255, 245, 230, 0.28)`,
                }}
              />
            );
          })}
      </AbsoluteFill>

      {/* 4. 2.5D Living Camera World Stage */}
      <AbsoluteFill
        style={{
          perspective: `${px(1400)}px`,
          transformStyle: 'preserve-3d',
          filter: hasMotionBlur ? `url(#${motionFilterId})` : undefined,
        }}
      >
        <AbsoluteFill
          style={{
            transformOrigin: '50% 50%',
            transform: `translate3d(${(-camX * scale).toFixed(2)}px, ${(-camY * scale).toFixed(2)}px, 0) scale(${camZoom.toFixed(4)}) rotate(${camRot.toFixed(3)}deg)`,
            willChange: 'transform',
          }}
        >
          {children}
        </AbsoluteFill>
      </AbsoluteFill>

      {/* 5. Near-Camera Foreground Optical Bokeh Particles */}
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        {particles
          .filter((p) => p.depth > 0.4)
          .map((p) => {
            const parallax = 1.6 + p.depth * 0.9;
            const pxX = (p.x + t * p.driftSpeedX * 1.6 * env.particleDriftMult + 100) % 100;
            const pxY = (p.y - t * p.driftSpeedY * 1.5 * env.particleDriftMult + 100) % 100;
            const shiftX = -camX * parallax * 0.45 * scale;
            const shiftY = -camY * parallax * 0.45 * scale;
            const bokehBlur = (4.5 + p.depth * 4.5) * scale;

            return (
              <div
                key={p.id}
                style={{
                  position: 'absolute',
                  left: `${pxX}%`,
                  top: `${pxY}%`,
                  width: px(p.size * env.particleScale),
                  height: px(p.size * env.particleScale),
                  borderRadius: '50%',
                  backgroundColor: p.isAccent ? resolvedAccent : env.particleLight,
                  opacity: p.opacity * 0.85,
                  transform: `translate3d(${shiftX}px, ${shiftY}px, 0)`,
                  filter: `blur(${bokehBlur.toFixed(1)}px)`,
                }}
              />
            );
          })}
      </AbsoluteFill>

      {/* 6. Screen-Space Editorial Typography & Technical HUD Overlay */}
      {hudOverlay && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>{hudOverlay}</AbsoluteFill>
      )}

      {/* THEME LAYER: Workshop Discreet Caliper Edge Ticks */}
      {env.caliperTicks && (
        <AbsoluteFill style={{ pointerEvents: 'none', opacity: 0.28 }}>
          <div
            style={{
              position: 'absolute',
              left: px(22),
              top: px(220),
              bottom: px(220),
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {Array.from({ length: 17 }, (_, i) => (
              <div
                key={i}
                style={{
                  width: px(i % 4 === 0 ? 14 : 6),
                  height: Math.max(1, px(1)),
                  backgroundColor: i % 8 === 0 ? resolvedAccent : EDITORIAL_V3.colors.hairline,
                }}
              />
            ))}
          </div>
          <div
            style={{
              position: 'absolute',
              right: px(22),
              top: px(220),
              bottom: px(220),
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
            }}
          >
            {Array.from({ length: 17 }, (_, i) => (
              <div
                key={i}
                style={{
                  width: px(i % 4 === 0 ? 14 : 6),
                  height: Math.max(1, px(1)),
                  backgroundColor: i % 8 === 0 ? resolvedAccent : EDITORIAL_V3.colors.hairline,
                }}
              />
            ))}
          </div>
        </AbsoluteFill>
      )}

      {/* Subtle Technical Corner Framing Marks */}
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        <div
          style={{
            position: 'absolute',
            top: px(36),
            left: px(44),
            display: 'flex',
            alignItems: 'center',
            gap: px(10),
            opacity: 0.42,
          }}
        >
          <div
            style={{
              width: px(12),
              height: px(12),
              borderTop: `${Math.max(1, px(1))}px solid ${EDITORIAL_V3.colors.hairline}`,
              borderLeft: `${Math.max(1, px(1))}px solid ${EDITORIAL_V3.colors.hairline}`,
            }}
          />
          {telemetryLabel && (
            <span
              style={{
                fontFamily: EDITORIAL_V3.fonts.mono,
                fontSize: px(11),
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: EDITORIAL_V3.colors.inkMuted,
              }}
            >
              {telemetryLabel}
            </span>
          )}
        </div>

        <div
          style={{
            position: 'absolute',
            top: px(36),
            right: px(44),
            display: 'flex',
            alignItems: 'center',
            gap: px(10),
            opacity: 0.36,
          }}
        >
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontSize: px(11),
              letterSpacing: '0.16em',
              color: EDITORIAL_V3.colors.inkMuted,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {formatTimecode()}
          </span>
          <div
            style={{
              width: px(12),
              height: px(12),
              borderTop: `${Math.max(1, px(1))}px solid ${EDITORIAL_V3.colors.hairline}`,
              borderRight: `${Math.max(1, px(1))}px solid ${EDITORIAL_V3.colors.hairline}`,
            }}
          />
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: px(36),
            left: px(44),
            width: px(12),
            height: px(12),
            borderBottom: `${Math.max(1, px(1))}px solid ${EDITORIAL_V3.colors.hairlineFaint}`,
            borderLeft: `${Math.max(1, px(1))}px solid ${EDITORIAL_V3.colors.hairlineFaint}`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: px(36),
            right: px(44),
            width: px(12),
            height: px(12),
            borderBottom: `${Math.max(1, px(1))}px solid ${EDITORIAL_V3.colors.hairlineFaint}`,
            borderRight: `${Math.max(1, px(1))}px solid ${EDITORIAL_V3.colors.hairlineFaint}`,
          }}
        />
      </AbsoluteFill>

      {/* 7. Optical Finishing: Halation + Vignette + Fine Sensor Film Grain */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background: `radial-gradient(ellipse 64% 48% at 50% 42%, ${env.halationWarm} 0%, ${hexToRgba(resolvedAccent, 0.018)} 42%, transparent 74%)`,
          mixBlendMode: 'screen',
        }}
      />

      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background: `radial-gradient(ellipse 76% 74% at 50% 50%, rgba(0, 0, 0, 0) 46%, rgba(3, 5, 8, ${(env.vignetteEdgeAlpha * 0.54).toFixed(2)}) 80%, rgba(2, 3, 5, ${env.vignetteEdgeAlpha.toFixed(2)}) 100%)`,
        }}
      />

      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          opacity: env.grainOpacity,
          mixBlendMode: 'overlay',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: -120,
            filter: `url(#${grainFilterId})`,
            transform: `translate3d(${grainOffsetX}px, ${grainOffsetY}px, 0)`,
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* -------------------------------------------------------------------------- */
/* Reusable Editorial Typography Primitives (ZERO boxes, ZERO paragraphs)     */
/* -------------------------------------------------------------------------- */

export interface EditorialMicroLabelProps {
  text: string;
  enterFrame?: number;
  align?: 'left' | 'center' | 'right';
  accentDot?: boolean;
  accentColor?: string;
  pacing?: Pacing;
  style?: React.CSSProperties;
}

export const EditorialMicroLabel: React.FC<EditorialMicroLabelProps> = ({
  text,
  enterFrame = 0,
  align = 'left',
  accentDot = true,
  accentColor = EDITORIAL_V3.colors.accentRed,
  pacing = 'editorial',
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(pacing);

  const progress = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: springs.textReveal,
  });

  const lineWidth = px(22) * progress;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent:
          align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
        gap: px(10),
        opacity: progress,
        transform: `translate3d(0, ${px((1 - progress) * 10)}px, 0)`,
        ...style,
      }}
    >
      {accentDot && (
        <span
          style={{
            width: px(5),
            height: px(5),
            borderRadius: '50%',
            backgroundColor: accentColor,
            boxShadow: `0 0 ${px(10)}px ${hexToRgba(accentColor, 0.45)}`,
            flexShrink: 0,
          }}
        />
      )}
      <span
        style={{
          width: lineWidth,
          height: Math.max(1, px(1)),
          backgroundColor: EDITORIAL_V3.colors.hairline,
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
      <span
        style={{
          fontFamily: EDITORIAL_V3.fonts.sans,
          fontWeight: 400,
          fontSize: px(15),
          letterSpacing: '0.28em',
          textTransform: 'uppercase',
          color: EDITORIAL_V3.colors.inkSecondary,
          textShadow: `0 ${px(2)}px ${px(14)}px rgba(0, 0, 0, 0.85)`,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </span>
    </div>
  );
};

export interface EditorialHeadlineProps {
  text: string;
  accentWord?: string;
  accentColor?: string;
  enterFrame?: number;
  size?: number;
  align?: 'left' | 'center' | 'right';
  maxWidth?: number;
  pacing?: Pacing;
  style?: React.CSSProperties;
}

export const EditorialHeadline: React.FC<EditorialHeadlineProps> = ({
  text,
  accentWord,
  accentColor = EDITORIAL_V3.colors.accentRed,
  enterFrame = 0,
  size = 76,
  align = 'left',
  maxWidth = 960,
  pacing = 'editorial',
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(pacing);

  const segments = useMemo(
    () => parseMixedHeadline(text, accentWord),
    [text, accentWord]
  );

  const words = useMemo(() => {
    const tokens: { word: string; isAccent: boolean; key: string }[] = [];
    segments.forEach((seg, si) => {
      const split = seg.text.split(/(\s+)/);
      split.forEach((chunk, ci) => {
        if (!chunk) return;
        tokens.push({
          word: chunk,
          isAccent: seg.isAccent,
          key: `${si}-${ci}`,
        });
      });
    });
    return tokens;
  }, [segments]);

  const staggerStep = pacing === 'snappy' ? 1.6 : pacing === 'dramatic' ? 3.2 : 2.3;
  let wordIndex = 0;

  return (
    <div
      style={{
        maxWidth: px(maxWidth),
        textAlign: align,
        lineHeight: 1.04,
        letterSpacing: '-0.032em',
        fontFamily: EDITORIAL_V3.fonts.sans,
        fontWeight: 800,
        fontSize: px(size),
        color: EDITORIAL_V3.colors.inkPrimary,
        textShadow: `0 ${px(10)}px ${px(38)}px rgba(0, 0, 0, 0.85)`,
        ...style,
      }}
    >
      {words.map((token) => {
        if (/^\s+$/.test(token.word)) {
          return <React.Fragment key={token.key}>{token.word}</React.Fragment>;
        }
        const delay = wordIndex * staggerStep;
        wordIndex += 1;

        const p = spring({
          frame: Math.max(0, frame - enterFrame - delay),
          fps,
          config: springs.textReveal,
        });

        const yLift = (1 - p) * px(size * 0.42);
        const blurIn = (1 - p) * px(5);

        return (
          <span
            key={token.key}
            style={{
              display: 'inline-block',
              opacity: p,
              transform: `translate3d(0, ${yLift.toFixed(2)}px, 0)`,
              filter: blurIn > 0.15 ? `blur(${blurIn.toFixed(2)}px)` : undefined,
              ...(token.isAccent
                ? {
                    fontFamily: EDITORIAL_V3.fonts.serifItalic,
                    fontStyle: 'italic',
                    fontWeight: 400,
                    fontSize: '1.18em',
                    letterSpacing: '-0.01em',
                    color: accentColor,
                    paddingRight: px(4),
                    textShadow: `0 0 ${px(26)}px ${hexToRgba(accentColor, 0.45)}, 0 ${px(8)}px ${px(28)}px rgba(0, 0, 0, 0.9)`,
                  }
                : null),
            }}
          >
            {token.word}
          </span>
        );
      })}
    </div>
  );
};

export interface EditorialMicroDatumProps {
  text: string;
  enterFrame?: number;
  align?: 'left' | 'center' | 'right';
  accentColor?: string;
  pacing?: Pacing;
  style?: React.CSSProperties;
}

export const EditorialMicroDatum: React.FC<EditorialMicroDatumProps> = ({
  text,
  enterFrame = 0,
  align = 'left',
  accentColor = EDITORIAL_V3.colors.accentRed,
  pacing = 'editorial',
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(pacing);

  const p = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: springs.textReveal,
  });

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent:
          align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
        gap: px(12),
        opacity: p,
        transform: `translate3d(0, ${px((1 - p) * 12)}px, 0)`,
        ...style,
      }}
    >
      <span
        style={{
          fontFamily: EDITORIAL_V3.fonts.mono,
          fontWeight: 400,
          fontSize: px(19),
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: accentColor,
          textShadow: `0 0 ${px(18)}px ${hexToRgba(accentColor, 0.42)}, 0 ${px(4)}px ${px(18)}px rgba(0, 0, 0, 0.9)`,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </span>
    </div>
  );
};
