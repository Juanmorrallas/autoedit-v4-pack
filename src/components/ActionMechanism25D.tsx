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
  EDITORIAL_V3,
  SfxCue,
  clamp,
  createSeededRandom,
  createSfxCue,
  getSpringsForPacing,
  hexToRgba,
  lerp,
  parametricStageFields,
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

export const ACTION_MECHANISM_DURATION = 240; // 8.0s @ 30fps

export const InteractionModeSchema = z.enum([
  'impact-clash',
  'assembly-snap',
  'suction-pull',
]);
export type InteractionMode = z.infer<typeof InteractionModeSchema>;

export const ActionAssetSchema = z.object({
  id: z.string(),
  /** Transparent PNG URL */
  assetUrl: z.string().min(1),
  /** Optional micro part tag (1-2 words, shown briefly in exploded state) */
  label: z.string().max(24).optional(),
  /** Relative scale multiplier (default 1.0) */
  scale: z.number().min(0.5).max(1.5).default(1.0),
});

export type ActionAsset = z.infer<typeof ActionAssetSchema>;

export const ActionMechanism25DSchema = z.object({
  ...parametricStageFields,
  moodPreset: parametricStageFields.moodPreset.default('high-energy'),
  layout: parametricStageFields.layout.default('center'),
  cameraStyle: parametricStageFields.cameraStyle.default('whip-pan'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-right'),
  pacing: parametricStageFields.pacing.default('snappy'),
  /** Physical interaction choreography mode */
  interactionMode: InteractionModeSchema.default('assembly-snap'),
  /** 2 to 4 transparent PNG assets participating in the physical mechanism */
  assets: z.array(ActionAssetSchema).min(2).max(4),
  /** Uppercase technical micro-label */
  microLabel: z.string().default('ENSAMBLE MECÁNICO // 03 PIEZAS'),
  /** Short high-impact headline (*word* in italic serif accent) */
  headline: z.string().default('ACOPLE *EXACTO*'),
  /** Single crisp technical datum revealed on final lock */
  impactDatum: z.string().max(36).optional(),
  telemetryLabel: z.string().default('SEQ 07 // ACTION MECHANISM'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.15),
});

export type ActionMechanism25DProps = z.infer<typeof ActionMechanism25DSchema>;

export const defaultActionMechanism25DProps: ActionMechanism25DProps = {
  moodPreset: 'high-energy',
  layout: 'center',
  cameraStyle: 'whip-pan',
  lightOrigin: 'top-right',
  accentColor: '#FF2E2E',
  pacing: 'snappy',
  interactionMode: 'assembly-snap',
  microLabel: 'ENSAMBLE MECÁNICO // 03 PIEZAS',
  headline: 'ACOPLE *EXACTO*',
  impactDatum: 'TOLERANCIA · 0.00MM',
  telemetryLabel: 'SEQ 07 // ACTION MECHANISM',
  beamIntensity: 1.18,
  assets: [
    {
      id: 'gear-hub',
      assetUrl: './demo/steel-gear-hub.png',
      label: '01 // CORONA',
      scale: 1.06,
    },
    {
      id: 'bearing',
      assetUrl: './demo/mechanical-bearing.png',
      label: '02 // NÚCLEO',
      scale: 0.9,
    },
    {
      id: 'bolt',
      assetUrl: './demo/titanium-bolt.png',
      label: '03 // EJE TITANIO',
      scale: 0.84,
    },
  ],
};

const AM_BEATS = {
  snap1: 54,
  snap2: 96,
  finalLock: 126,
  microFreezeEnd: 140,
  payoffIn: 142,
} as const;

export function getActionMechanismSfxCues(
  mode: InteractionMode = 'assembly-snap',
  fps = 30
): SfxCue[] {
  if (mode === 'impact-clash') {
    return [
      createSfxCue('am-charge', 34, fps, 'whoosh_whip', 0.9, 'Aproximación a alta velocidad'),
      createSfxCue('am-clash', 58, fps, 'impact_sub', 1.0, 'Colisión con sacudida y micro-congelación'),
      createSfxCue('am-payoff', 92, fps, 'shutter_click', 0.8, 'Remate editorial de impacto'),
    ];
  }
  if (mode === 'suction-pull') {
    return [
      createSfxCue('am-vortex', 24, fps, 'particle_rise', 0.82, 'Corriente orgánica de atracción'),
      createSfxCue('am-capture', 112, fps, 'impact_sub', 0.9, 'Captura y acople final'),
      createSfxCue('am-lock', 132, fps, 'callout_tick', 0.72, 'Cierre de dato técnico'),
    ];
  }
  return [
    createSfxCue('am-explode', 6, fps, 'rack_focus', 0.65, 'Despiece espacial en ejes de 1px'),
    createSfxCue('am-snap-1', AM_BEATS.snap1, fps, 'metal_snap', 0.86, 'Encaje elástico pieza 01'),
    createSfxCue('am-snap-2', AM_BEATS.snap2, fps, 'metal_snap', 0.92, 'Encaje elástico pieza 02'),
    createSfxCue('am-final-lock', AM_BEATS.finalLock, fps, 'impact_sub', 0.98, 'Bloqueo final + micro-congelación'),
    createSfxCue('am-payoff-tick', AM_BEATS.payoffIn, fps, 'shutter_click', 0.76, 'Revelado titular editorial'),
  ];
}

function dampedShake(frame: number, triggerFrame: number, amp: number): { x: number; y: number } {
  const dt = frame - triggerFrame;
  if (dt < 0 || dt > 16) return { x: 0, y: 0 };
  const env = Math.exp(-dt * 0.28);
  return {
    x: Math.sin(dt * 3.4) * env * amp,
    y: Math.cos(dt * 2.9) * env * amp * 0.72,
  };
}

export const ActionMechanism25D: React.FC<ActionMechanism25DProps> = (rawProps) => {
  const props = useMemo(
    () => ActionMechanism25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, props.moodPreset);
  const t = frame / fps;

  // Deterministic organic particles for `suction-pull` & kinetic sparks on lock
  const flowMotes = useMemo(() => {
    const rand = createSeededRandom(5521);
    return Array.from({ length: 48 }, (_, i) => ({
      id: i,
      angle: rand() * Math.PI * 2,
      radius: 160 + rand() * 440,
      speed: 0.7 + rand() * 0.9,
      size: 2.5 + rand() * 4.5,
      isAccent: rand() < 0.45,
      offset: rand(),
    }));
  }, []);

  const mode = props.interactionMode;

  // Compute physical timeline, camera shake, micro-freeze, and impact shockwave per mode
  const isClash = mode === 'impact-clash';
  const isSuction = mode === 'suction-pull';

  const clashFrame = 58;
  const suctionLockFrame = 112;
  const heroLockFrame = isClash ? clashFrame : isSuction ? suctionLockFrame : AM_BEATS.finalLock;
  const payoffFrame = isClash ? 84 : isSuction ? 124 : AM_BEATS.payoffIn;

  // Dramatic micro-freeze factor (briefly slows motion right on heavy impact!)
  const inMicroFreeze = frame >= heroLockFrame && frame < heroLockFrame + 14;
  const effTime = inMicroFreeze
    ? heroLockFrame / fps + ((frame - heroLockFrame) / fps) * 0.08
    : t;

  // Multi-event camera shake accumulator
  const s1 =
    mode === 'assembly-snap' ? dampedShake(frame, AM_BEATS.snap1 + 6, 10) : { x: 0, y: 0 };
  const s2 =
    mode === 'assembly-snap' ? dampedShake(frame, AM_BEATS.snap2 + 6, 13) : { x: 0, y: 0 };
  const sFinal = dampedShake(frame, heroLockFrame, isClash ? 26 : 18);
  const shakeX = s1.x + s2.x + sFinal.x;
  const shakeY = s1.y + s2.y + sFinal.y;

  // Directional velocity for real Stage25D motion blur during violent approach
  const clashCharge = isClash
    ? interpolate(frame, [34, clashFrame], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.in(Easing.cubic),
      })
    : 0;
  const chargeVelX = isClash && frame >= 34 && frame <= clashFrame ? clashCharge * 110 : 0;

  // Camera zoom arc: tightens dramatically through action, kicks subtly on lock, holds alive
  const camZoom =
    interpolate(frame, [0, heroLockFrame], [0.95, 1.12], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) +
    interpolate(frame, [heroLockFrame, ACTION_MECHANISM_DURATION], [0, 0.07], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) +
    (inMicroFreeze ? 0.035 : 0);

  const cameraState: CameraState25D = {
    x: shakeX,
    y: shakeY + interpolate(frame, [payoffFrame, payoffFrame + 24], [0, -34], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
    zoom: camZoom,
    rotateZ: inMicroFreeze ? -1.4 : Math.sin(effTime * 0.6) * 0.45,
    velocityX: chargeVelX,
    velocityY: 0,
    focusDepth: 0,
  };

  // Concentric 1px optical shockwave expanding from center right on impact / lock
  const ringProg = interpolate(frame, [heroLockFrame, heroLockFrame + 32], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const impactFlash = interpolate(
    frame,
    [heroLockFrame - 1, heroLockFrame + 2, heroLockFrame + 16],
    [0, 0.85, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const payoffP = spring({
    frame: Math.max(0, frame - payoffFrame),
    fps,
    config: springs.textReveal,
  });

  // Assembly-snap timeline for 2..4 parts
  const snapFrames = [AM_BEATS.snap1, AM_BEATS.snap2, AM_BEATS.finalLock - 8, AM_BEATS.finalLock];

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={lerp(0.32, 0.72, impactFlash)}
      particleSeed={7120}
      filterPrefix="am25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Blazing vertical impact seam flash on collision / final mechanical lock */}
          {impactFlash > 0.01 && (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: 0,
                bottom: 0,
                width: px(isClash ? 260 : 180),
                transform: 'translateX(-50%)',
                background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(props.accentColor, impactFlash * 0.4)} 38%, rgba(255,252,248, ${(impactFlash * 0.75).toFixed(3)}) 50%, ${hexToRgba(props.accentColor, impactFlash * 0.4)} 62%, transparent 100%)`,
                filter: `blur(${px(16)}px)`,
                mixBlendMode: 'screen',
                pointerEvents: 'none',
              }}
            />
          )}

          {/* Short Apple Keynote Payoff Floating Cleanly at Bottom — ZERO Boxes, ZERO Paragraphs */}
          {frame >= payoffFrame - 2 && (
            <div
              style={{
                position: 'absolute',
                left: px(120),
                right: px(120),
                bottom: px(76),
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                opacity: payoffP,
                transform: `translate3d(0, ${px((1 - payoffP) * 26)}px, 0)`,
              }}
            >
              <div>
                <EditorialMicroLabel
                  text={props.microLabel}
                  enterFrame={payoffFrame}
                  accentColor={props.accentColor}
                  pacing={props.pacing}
                  style={{ marginBottom: px(10) }}
                />
                <EditorialHeadline
                  text={props.headline}
                  enterFrame={payoffFrame + 2}
                  size={84}
                  accentColor={props.accentColor}
                  pacing={props.pacing}
                  maxWidth={1100}
                />
              </div>

              {props.impactDatum && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    gap: px(10),
                  }}
                >
                  <div
                    style={{
                      width: px(140 * payoffP),
                      height: Math.max(1, px(1.2)),
                      background: `linear-gradient(90deg, transparent, ${props.accentColor})`,
                    }}
                  />
                  <EditorialMicroDatum
                    text={props.impactDatum}
                    enterFrame={payoffFrame + 8}
                    align="right"
                    accentColor={props.accentColor}
                    pacing={props.pacing}
                  />
                </div>
              )}
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D MECHANISM LAYER */}
      <AbsoluteFill>
        {/* 1px Architectural Alignment Axis & Concentric Optical Shockwave */}
        <svg
          viewBox="0 0 1920 1080"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          {/* Surgical 1px assembly alignment rail (visible during assembly-snap) */}
          {mode === 'assembly-snap' && (
            <g opacity={interpolate(frame, [6, 20, AM_BEATS.finalLock + 12, AM_BEATS.finalLock + 36], [0, 0.55, 0.55, 0.14], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}>
              <line
                x1={220}
                y1={490}
                x2={1700}
                y2={490}
                stroke={EDITORIAL_V3.colors.hairline}
                strokeWidth={1}
                strokeDasharray="8 8"
              />
              <circle cx={960} cy={490} r={18} fill="none" stroke={props.accentColor} strokeWidth={1} />
              <circle cx={960} cy={490} r={3.5} fill={props.accentColor} />
            </g>
          )}

          {/* Organic swirling particle current for `suction-pull` (ZERO lasers) */}
          {isSuction &&
            flowMotes.map((m) => {
              const pullProg = interpolate(frame, [20, suctionLockFrame + 16], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              const localU = (pullProg * 1.6 + m.offset) % 1;
              const r = lerp(m.radius, 35, Easing.in(Easing.quad)(localU));
              const a = m.angle + localU * 2.8 * m.speed;
              const cx = 960 + Math.cos(a) * r;
              const cy = 490 + Math.sin(a) * r * 0.62;
              const fade = Math.sin(localU * Math.PI) * (1 - clamp((frame - suctionLockFrame) / 28, 0, 1));
              return (
                <circle
                  key={m.id}
                  cx={cx}
                  cy={cy}
                  r={m.size}
                  fill={m.isAccent ? props.accentColor : EDITORIAL_V3.colors.inkPrimary}
                  opacity={fade * 0.72}
                />
              );
            })}

          {/* Expanding 1px optical shockwave rings right on impact / lock */}
          {ringProg > 0 && ringProg < 1 && (
            <g opacity={(1 - ringProg) * 0.8}>
              <circle
                cx={960}
                cy={490}
                r={70 + ringProg * 520}
                fill="none"
                stroke={props.accentColor}
                strokeWidth={1.4}
              />
              <circle
                cx={960}
                cy={490}
                r={40 + ringProg * 360}
                fill="none"
                stroke={EDITORIAL_V3.colors.inkPrimary}
                strokeWidth={1}
              />
            </g>
          )}
        </svg>

        {/* Central studio halo illuminating the locked assembly / impact */}
        <div
          style={{
            position: 'absolute',
            left: px(960 - 420),
            top: px(490 - 340),
            width: px(840),
            height: px(680),
            borderRadius: '50%',
            background: `radial-gradient(ellipse at 50% 50%, rgba(235, 244, 255, 0.14) 0%, ${hexToRgba(props.accentColor, 0.12 + impactFlash * 0.2)} 42%, transparent 72%)`,
            filter: `blur(${px(38)}px)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />

        {/* Dynamic Multi-Asset 2.5D Physics Layer */}
        {props.assets.map((asset, idx) => {
          const count = props.assets.length;
          const baseSize = 460 * asset.scale;
          let worldX = 960;
          let worldY = 490;
          let rotDeg = 0;
          let blurPx = 0;
          let scaleMult = 1;
          let showExplodedLabel = false;
          let labelOpacity = 0;

          if (mode === 'impact-clash') {
            // Two assets charge violently from opposite edges and collide at center
            const side = idx % 2 === 0 ? -1 : 1;
            const charge = interpolate(frame, [28, clashFrame], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.in(Easing.poly(3)),
            });
            const recoil =
              frame > clashFrame + 14
                ? spring({
                    frame: frame - (clashFrame + 14),
                    fps,
                    config: springs.cameraGlide,
                  }) * 34
                : 0;
            worldX = 960 + side * (lerp(660, 140, charge) + recoil);
            worldY = 490 + Math.sin(effTime * 1.5 + idx) * 7;
            rotDeg = side * lerp(-14, 0, charge);
            blurPx = frame >= 34 && frame < clashFrame ? charge * 9 : 0;
          } else if (mode === 'suction-pull') {
            // Asset 0 is the anchor hero; remaining assets get pulled organically toward it
            if (idx === 0) {
              worldX = 760;
              worldY = 490 + Math.sin(effTime * 1.6) * 8;
              scaleMult = 1.06;
            } else {
              const pullP = spring({
                frame: Math.max(0, frame - (30 + (idx - 1) * 18)),
                fps,
                config: { damping: 18, stiffness: 56, mass: 1.25 },
              });
              worldX = lerp(1420 + idx * 110, 1020 + (idx - 1) * 70, pullP);
              worldY = lerp(340 + idx * 130, 490, pullP) + Math.cos(effTime * 1.5 + idx) * 7;
              rotDeg = lerp(22, 0, pullP);
              blurPx = (1 - pullP) * 6;
            }
          } else {
            // `assembly-snap`: Exploded view along 1px axis -> sequential high-velocity elastic snap into unified assembly!
            const u = count === 1 ? 0.5 : idx / (count - 1); // 0 .. 1
            const explodedX = lerp(360, 1560, u);
            const assembledX = 960 + (idx - (count - 1) / 2) * 150;
            const snapTrigger = snapFrames[Math.min(idx, snapFrames.length - 1)];

            const snapP = spring({
              frame: Math.max(0, frame - snapTrigger),
              fps,
              config: { damping: 15, stiffness: 175, mass: 1.05 },
            });
            const prevSnapP = spring({
              frame: Math.max(0, frame - 1 - snapTrigger),
              fps,
              config: { damping: 15, stiffness: 175, mass: 1.05 },
            });
            const snapVel = Math.abs(snapP - prevSnapP);

            worldX = lerp(explodedX, assembledX, snapP);
            worldY = 490 + Math.sin(effTime * 1.5 + idx * 1.8) * (1 - snapP * 0.5) * 9;
            rotDeg = lerp((u - 0.5) * -16, 0, snapP);
            blurPx = clamp(snapVel * 48, 0, 10);
            scaleMult = lerp(0.92, 1.05, snapP);

            showExplodedLabel = Boolean(asset.label);
            labelOpacity =
              interpolate(frame, [10 + idx * 5, 22 + idx * 5], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }) *
              interpolate(frame, [snapTrigger - 4, snapTrigger + 4], [1, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
          }

          const enterP = spring({
            frame: Math.max(0, frame - idx * 4),
            fps,
            config: springs.cameraGlide,
          });

          return (
            <React.Fragment key={asset.id}>
              {/* Ground shadow */}
              <div
                style={{
                  position: 'absolute',
                  left: px(worldX - baseSize * 0.36),
                  top: px(worldY + baseSize * 0.45),
                  width: px(baseSize * 0.72),
                  height: px(48),
                  borderRadius: '50%',
                  background:
                    'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.75) 0%, transparent 74%)',
                  opacity: enterP * 0.85,
                  filter: `blur(${px(16 + blurPx)}px)`,
                }}
              />

              {/* Exploded micro-tag floating cleanly above piece before snap (ZERO boxes) */}
              {showExplodedLabel && labelOpacity > 0.02 && (
                <div
                  style={{
                    position: 'absolute',
                    left: px(worldX - 150),
                    top: px(worldY - baseSize * 0.56),
                    width: px(300),
                    textAlign: 'center',
                    opacity: labelOpacity,
                    fontFamily: EDITORIAL_V3.fonts.mono,
                    fontSize: px(15),
                    letterSpacing: '0.2em',
                    color: EDITORIAL_V3.colors.inkSecondary,
                  }}
                >
                  {asset.label}
                </div>
              )}

              {/* Hero Transparent PNG Asset */}
              <div
                style={{
                  position: 'absolute',
                  left: px(worldX - baseSize / 2),
                  top: px(worldY - baseSize / 2),
                  width: px(baseSize),
                  height: px(baseSize),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: enterP,
                  zIndex: idx === 1 ? 25 : 20 - idx,
                  transform: `scale(${(scaleMult * (0.9 + enterP * 0.1)).toFixed(4)}) rotate(${rotDeg.toFixed(2)}deg)`,
                  filter: `${blurPx > 0.3 ? `blur(${px(blurPx).toFixed(1)}px) ` : ''}drop-shadow(0 ${px(26)}px ${px(46)}px rgba(0,0,0,0.85))`,
                }}
              >
                <Img
                  src={resolveAssetUrl(asset.assetUrl)}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>
            </React.Fragment>
          );
        })}
      </AbsoluteFill>
    </Stage25D>
  );
};
