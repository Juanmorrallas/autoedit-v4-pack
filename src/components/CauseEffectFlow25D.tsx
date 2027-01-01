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

export const CAUSE_EFFECT_FLOW_DURATION = 240; // 8.0s @ 30fps

export const CauseEffectFlow25DSchema = z.object({
  ...parametricStageFields,
  /** Invert whip-pan direction and object placement (Right -> Left instead of Left -> Right) */
  mirror: z.boolean().default(false),
  /** Transparent PNG URL for Beat 1 (El Problema / Cause) */
  sourceAssetUrl: z.string().min(1),
  /** Transparent PNG URL for Beat 3 (La Solución / Effect) */
  targetAssetUrl: z.string().min(1),
  /** Narrative break word flashed during the 0.4s whip-pan ("POR LO TANTO", "PERO") */
  connectorWord: z.string().default('POR LO TANTO'),
  /** Beat 1 micro-label */
  causeTag: z.string().default('01 // EL PROBLEMA'),
  /** Beat 1 short punchy headline (*word* renders in Italic Serif accent) */
  causeHeadline: z.string().default('RODAMIENTO *CON HOLGURA*'),
  /** Beat 1 Infrared Red alert failure datum (e.g. "0.40MM HOLGURA") */
  causeMetric: z.string().max(40).optional(),
  /** Beat 3 micro-label */
  effectTag: z.string().default('02 // LA SOLUCIÓN'),
  /** Beat 3 short punchy headline */
  effectHeadline: z.string().default('AJUSTE A *CENTÉSIMA*'),
  /** Beat 3 clean precision datum */
  effectMetric: z.string().max(40).optional(),
  telemetryLabel: z.string().default('SEQ 02 // CAUSE → EFFECT'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.12),
});

export type CauseEffectFlow25DProps = z.infer<typeof CauseEffectFlow25DSchema>;

export const defaultCauseEffectFlow25DProps: CauseEffectFlow25DProps = {
  moodPreset: 'industrial-tech',
  layout: 'diagonal',
  cameraStyle: 'whip-pan',
  lightOrigin: 'top-center',
  accentColor: '#FF2E2E',
  pacing: 'snappy',
  mirror: false,
  sourceAssetUrl: './demo/mechanical-bearing.png',
  targetAssetUrl: './demo/precision-tool.png',
  connectorWord: 'POR LO TANTO',
  causeTag: '01 // EL PROBLEMA',
  causeHeadline: 'RODAMIENTO *CON HOLGURA*',
  causeMetric: '0.40MM HOLGURA',
  effectTag: '02 // LA SOLUCIÓN',
  effectHeadline: 'AJUSTE A *CENTÉSIMA*',
  effectMetric: 'TOLERANCIA · ±0.01MM',
  telemetryLabel: 'SEQ 02 // PERO / POR LO TANTO',
  beamIntensity: 1.12,
};

// 3-Hit High-Impact Cinematographic Timing (30fps, 240 frames = 8.0s)
const HIT_BEATS = {
  /** Hit 1: Problem slams in tight with micro-shake & crimson alert */
  problemSlam: 4,
  alertPulse: 24,
  /** Hit 2: Fast ~0.4s whip-pan + lateral light-slash cut (12 frames!) */
  whipStart: 86,
  whipMid: 92,
  whipEnd: 98,
  /** Hit 3: Solution drops in with heavy physical inertia & clean cenital light */
  solutionDrop: 98,
  solutionImpact: 110,
  solutionTextIn: 114,
} as const;

export function getCauseEffectFlowSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('ce-prob-slam', HIT_BEATS.problemSlam, fps, 'impact_sub', 0.85, 'Golpe cerrado de El Problema + micro-temblor'),
    createSfxCue('ce-alert-ping', HIT_BEATS.alertPulse, fps, 'callout_tick', 0.78, 'Destello de alerta Rojo Infrarrojo'),
    createSfxCue('ce-whip-cut', HIT_BEATS.whipStart, fps, 'whoosh_whip', 0.98, 'Whip-pan rápido 0.4s + flash lateral'),
    createSfxCue('ce-sol-drop', HIT_BEATS.solutionImpact, fps, 'impact_sub', 0.95, 'Caída pesada de La Solución + luz cenital'),
    createSfxCue('ce-sol-lock', HIT_BEATS.solutionTextIn, fps, 'shutter_click', 0.74, 'Remate editorial solución'),
  ];
}

export const CauseEffectFlow25D: React.FC<CauseEffectFlow25DProps> = (rawProps) => {
  const props = useMemo(
    () => CauseEffectFlow25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing);

  const t = frame / fps;
  const reversed = props.mirror || props.layout === 'right';
  const dir = reversed ? -1 : 1;

  // --- HIT 1: PROBLEM TIGHT CLOSE-UP + DAMPED BRAKE MICRO-SHAKE (frames 0..86) ---
  const problemEnter = spring({
    frame: Math.max(0, frame - HIT_BEATS.problemSlam),
    fps,
    config: { damping: 16, stiffness: 165, mass: 1.15 },
  });

  // Visceral damped mechanical tremor / hard-brake micro-shake right on entry + subtle alert shudder
  const shakeEnv1 =
    frame >= HIT_BEATS.problemSlam && frame < HIT_BEATS.problemSlam + 18
      ? Math.exp(-(frame - HIT_BEATS.problemSlam) * 0.24)
      : 0;
  const shakeEnv2 =
    frame >= HIT_BEATS.alertPulse && frame < HIT_BEATS.alertPulse + 10
      ? Math.exp(-(frame - HIT_BEATS.alertPulse) * 0.35) * 0.45
      : 0;
  const totalShake = shakeEnv1 + shakeEnv2;
  const microShakeX = Math.sin(frame * 3.1) * totalShake * 11;
  const microShakeY = Math.cos(frame * 2.7) * totalShake * 7;

  // Crimson alert pulse intensity (flashes hard at alertPulse, then breathes menacingly during Act 1)
  const alertFlash =
    interpolate(
      frame,
      [HIT_BEATS.alertPulse - 2, HIT_BEATS.alertPulse + 2, HIT_BEATS.alertPulse + 14],
      [0, 1, 0.25],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
    ) *
    interpolate(frame, [HIT_BEATS.whipStart - 4, HIT_BEATS.whipStart + 2], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

  // --- HIT 2: ULTRA-FAST ~0.4s WHIP-PAN + LATERAL LIGHT SLASH (frames 86..98) ---
  const whipProg = interpolate(frame, [HIT_BEATS.whipStart, HIT_BEATS.whipEnd], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const whipProgPrev = interpolate(
    Math.max(0, frame - 1),
    [HIT_BEATS.whipStart, HIT_BEATS.whipEnd],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) }
  );
  // Massive instantaneous whip velocity drives REAL directional horizontal motion blur in Stage25D
  const whipVel = (whipProg - whipProgPrev) * 1800;

  // Lateral light-slash streak slicing across the frame during the 0.4s whip-cut
  const lightSlashProg = interpolate(
    frame,
    [HIT_BEATS.whipStart - 1, HIT_BEATS.whipEnd + 4],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad) }
  );
  const lightSlashOpacity =
    Math.sin(clamp(lightSlashProg, 0, 1) * Math.PI) *
    (frame >= HIT_BEATS.whipStart - 1 && frame <= HIT_BEATS.whipEnd + 4 ? 1 : 0);

  // Brief kinetic connector flash ("POR LO TANTO") slicing right across the 0.4s whip break
  const pivotVis =
    interpolate(frame, [HIT_BEATS.whipStart - 6, HIT_BEATS.whipStart + 1], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }) *
    interpolate(frame, [HIT_BEATS.whipEnd + 2, HIT_BEATS.solutionTextIn + 4], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

  // --- HIT 3: HEAVY INERTIA DROP-IN OF SOLUTION + CLEAN CENITAL SPOTLIGHT (frames 98..240) ---
  // Heavy physical drop from top with firm damped spring (minimal controlled bounce)
  const dropSpring = spring({
    frame: Math.max(0, frame - HIT_BEATS.solutionDrop),
    fps,
    config: { damping: 15, stiffness: 138, mass: 1.48 },
  });
  const solutionDropY = (1 - dropSpring) * -460;
  const solutionDropRot = (1 - dropSpring) * -9 * dir;

  // Floor-impact camera recoil when the heavy solution tool lands around frame 110
  const landElapsed = frame - HIT_BEATS.solutionImpact;
  const landRecoilY =
    landElapsed >= 0 && landElapsed < 14
      ? Math.sin(landElapsed * 1.15) * Math.exp(-landElapsed * 0.3) * 14
      : 0;
  const impactRingProg = interpolate(
    frame,
    [HIT_BEATS.solutionImpact, HIT_BEATS.solutionImpact + 32],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  // Clean cenital spotlight blooms cleanly right when the solution lands
  const cleanLightBloom = spring({
    frame: Math.max(0, frame - HIT_BEATS.solutionDrop),
    fps,
    config: springs.cameraGlide,
  });

  // --- WORLD CAMERA RIG (3-Hit Pacing: Tight Problem -> 0.4s Whip -> Clean Solution) ---
  const act1Zoom = interpolate(frame, [0, HIT_BEATS.whipStart], [1.18, 1.29], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const act3Zoom = interpolate(
    frame,
    [HIT_BEATS.solutionDrop, CAUSE_EFFECT_FLOW_DURATION],
    [1.02, 1.13],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  // World positions separated cleanly across X so the 0.4s whip-pan blasts across real space
  // and both Problem (x≈560) and Solution (x≈1380) clear the opposing typography cleanly
  const probWorldX = reversed ? 1280 : 640;
  const camXStart = 0;
  const camXEnd = reversed ? -2240 : 2240;
  const solWorldX = reversed ? -1503 : 3423;

  const camX = lerp(camXStart, camXEnd, whipProg) + microShakeX;
  const camY =
    (props.layout === 'diagonal' ? lerp(20, -24, whipProg) : 0) +
    microShakeY +
    landRecoilY;
  const camZoom =
    lerp(act1Zoom, act3Zoom, whipProg) -
    Math.sin(clamp(whipProg, 0, 1) * Math.PI) * 0.12;
  const camRot =
    lerp(-1.1 * dir, 0.5 * dir, whipProg) +
    Math.sin(clamp(whipProg, 0, 1) * Math.PI) * -3.2 * dir;

  const cameraState: CameraState25D = {
    x: camX,
    y: camY,
    zoom: camZoom,
    rotateZ: camRot,
    velocityX: whipVel, // Drives real horizontal directional motion blur in Stage25D!
    velocityY: 0,
    focusDepth: whipProg,
  };

  // Visibility masks for Act 1 vs Act 3 HUD copy
  const act1HudOut = interpolate(
    frame,
    [HIT_BEATS.whipStart - 6, HIT_BEATS.whipStart + 1],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const act3TextIn = spring({
    frame: Math.max(0, frame - HIT_BEATS.solutionTextIn),
    fps,
    config: springs.textReveal,
  });

  const act1TextBox: React.CSSProperties = reversed
    ? { left: px(116), top: px(330), width: px(760), textAlign: 'left' }
    : { left: px(1040), top: px(330), width: px(760), textAlign: 'left' };

  const act3TextBox: React.CSSProperties = reversed
    ? { left: px(1020), top: px(340), width: px(780), textAlign: 'left' }
    : { left: px(118), top: px(340), width: px(780), textAlign: 'left' };

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={lerp(props.beamIntensity * 0.65, props.beamIntensity * 1.25, cleanLightBloom)}
      lightOrigin={frame < HIT_BEATS.whipMid ? 'rim-back' : 'top-center'}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={lerp(0.75 + alertFlash * 0.55, 0.14, cleanLightBloom)}
      particleSeed={7742}
      filterPrefix="ce25d"
      hudOverlay={
        <AbsoluteFill>
          {/* HIT 1: PROBLEM HUD — Intense Close-Up + Infrared Red Alert Flash on Failure Datum */}
          {act1HudOut > 0.01 && (
            <div
              style={{
                position: 'absolute',
                ...act1TextBox,
                opacity: act1HudOut,
                transform: `translate3d(${px(microShakeX * 0.35 + (1 - act1HudOut) * -120 * dir)}px, ${px(microShakeY * 0.35)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.causeTag}
                enterFrame={HIT_BEATS.problemSlam + 2}
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(18) }}
              />
              <EditorialHeadline
                text={props.causeHeadline}
                enterFrame={HIT_BEATS.problemSlam + 4}
                size={84}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={760}
              />

              {/* Infrared Red Alert Failure Datum with Dynamic Warning Pulse & Reticle Hairlines */}
              {props.causeMetric && (
                <div
                  style={{
                    marginTop: px(28),
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: px(16),
                    position: 'relative',
                  }}
                >
                  {/* Pulsing crimson alert bar */}
                  <div
                    style={{
                      width: px(3),
                      height: px(34),
                      backgroundColor: props.accentColor,
                      boxShadow: `0 0 ${px(16 + alertFlash * 28)}px ${hexToRgba(props.accentColor, 0.95)}`,
                    }}
                  />
                  {/* Flashing Infrared Red Alert Bloom behind datum (pure optical glow, NO box) */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: `${px(-18)}px ${px(-28)}px`,
                      background: `radial-gradient(ellipse at 40% 50%, ${hexToRgba(props.accentColor, 0.24 + alertFlash * 0.42)} 0%, transparent 72%)`,
                      filter: `blur(${px(14)}px)`,
                      pointerEvents: 'none',
                    }}
                  />
                  <span
                    style={{
                      position: 'relative',
                      fontFamily: EDITORIAL_V3.fonts.mono,
                      fontWeight: 500,
                      fontSize: px(25),
                      letterSpacing: '0.18em',
                      textTransform: 'uppercase',
                      color: alertFlash > 0.45 ? '#FFFFFF' : props.accentColor,
                      textShadow: `0 0 ${px(22 + alertFlash * 26)}px ${hexToRgba(props.accentColor, 0.9)}, 0 ${px(4)}px ${px(18)}px rgba(0,0,0,0.95)`,
                    }}
                  >
                    {props.causeMetric}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* HIT 2: BLAZING 0.4s LATERAL LIGHT-SLASH FLASH & WHIP PIVOT ("POR LO TANTO") */}
          {lightSlashOpacity > 0.01 && (
            <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
              {/* Anamorphic lateral light-leak cutting across the frame */}
              <div
                style={{
                  position: 'absolute',
                  top: px(-120),
                  bottom: px(-120),
                  left: `${lerp(reversed ? 120 : -20, reversed ? -20 : 120, lightSlashProg)}%`,
                  width: px(540),
                  transform: `translateX(-50%) skewX(${-16 * dir}deg)`,
                  background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(props.accentColor, 0.35)} 28%, rgba(255, 250, 246, 0.85) 50%, rgba(215, 232, 255, 0.45) 70%, transparent 100%)`,
                  opacity: lightSlashOpacity,
                  filter: `blur(${px(18)}px)`,
                  mixBlendMode: 'screen',
                }}
              />
              {/* Horizontal optical flare streak slicing through center */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: '50%',
                  height: px(4),
                  transform: 'translateY(-50%)',
                  background: `linear-gradient(90deg, transparent 0%, ${props.accentColor} 35%, #FFFFFF 50%, ${props.accentColor} 65%, transparent 100%)`,
                  opacity: lightSlashOpacity * 0.92,
                  boxShadow: `0 0 ${px(28)}px ${hexToRgba(props.accentColor, 0.9)}`,
                  mixBlendMode: 'screen',
                }}
              />
            </AbsoluteFill>
          )}

          {/* High-Velocity Pivot Word Flashing Through the Whip Break */}
          {pivotVis > 0.01 && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: '50%',
                transform: `translate3d(${px(lerp(180 * dir, -180 * dir, whipProg))}px, -50%, 0) skewX(${(-8 * dir * Math.sin(whipProg * Math.PI)).toFixed(2)}deg)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: px(28),
                opacity: pivotVis,
                pointerEvents: 'none',
              }}
            >
              <span
                style={{
                  width: px(110),
                  height: Math.max(1, px(1.5)),
                  background: `linear-gradient(90deg, transparent, ${props.accentColor})`,
                }}
              />
              <span
                style={{
                  fontFamily: EDITORIAL_V3.fonts.serifItalic,
                  fontStyle: 'italic',
                  fontWeight: 400,
                  fontSize: px(112),
                  letterSpacing: '0.02em',
                  color: props.accentColor,
                  textShadow: `0 0 ${px(44)}px ${hexToRgba(props.accentColor, 0.8)}, 0 ${px(10)}px ${px(32)}px rgba(0,0,0,0.98)`,
                  whiteSpace: 'nowrap',
                }}
              >
                {props.connectorWord}
              </span>
              <span
                style={{
                  width: px(110),
                  height: Math.max(1, px(1.5)),
                  background: `linear-gradient(90deg, ${props.accentColor}, transparent)`,
                }}
              />
            </div>
          )}

          {/* HIT 3: SOLUTION EDITORIAL PAYOFF — Clean, Authoritative, Crisp Cenital Lighting */}
          {frame >= HIT_BEATS.solutionTextIn - 2 && (
            <div style={{ position: 'absolute', ...act3TextBox }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: px(14),
                  marginBottom: px(18),
                }}
              >
                <span
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.serifItalic,
                    fontStyle: 'italic',
                    fontSize: px(26),
                    color: props.accentColor,
                    opacity: act3TextIn,
                    textShadow: `0 0 ${px(16)}px ${hexToRgba(props.accentColor, 0.45)}`,
                  }}
                >
                  {props.connectorWord}
                </span>
                <EditorialMicroLabel
                  text={props.effectTag}
                  enterFrame={HIT_BEATS.solutionTextIn}
                  accentDot={false}
                  accentColor={props.accentColor}
                  pacing={props.pacing}
                />
              </div>

              <EditorialHeadline
                text={props.effectHeadline}
                enterFrame={HIT_BEATS.solutionTextIn + 2}
                size={88}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={790}
              />

              {props.effectMetric && (
                <>
                  <div
                    style={{
                      marginTop: px(26),
                      marginBottom: px(18),
                      width: px(170 * act3TextIn),
                      height: Math.max(1, px(1.2)),
                      background: `linear-gradient(90deg, ${EDITORIAL_V3.colors.inkPrimary}, ${EDITORIAL_V3.colors.hairlineFaint})`,
                    }}
                  />
                  <EditorialMicroDatum
                    text={props.effectMetric}
                    enterFrame={HIT_BEATS.solutionTextIn + 9}
                    accentColor={EDITORIAL_V3.colors.inkPrimary}
                    pacing={props.pacing}
                  />
                </>
              )}
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER */}
      <AbsoluteFill>
        {/* === HIT 1 STAGE: TIGHT CLOSE-UP PROBLEM OBJECT WITH CRIMSON ALERT RIM === */}
        {frame <= HIT_BEATS.whipEnd + 4 && (
          <>
            {/* Aggressive crimson problem rim halo behind worn object */}
            <div
              style={{
                position: 'absolute',
                left: px(probWorldX - 360),
                top: px(540 - 330),
                width: px(720),
                height: px(660),
                borderRadius: '50%',
                background: `radial-gradient(ellipse at 50% 50%, ${hexToRgba(props.accentColor, 0.22 + alertFlash * 0.24)} 0%, transparent 70%)`,
                opacity: problemEnter,
                filter: `blur(${px(40)}px)`,
                mixBlendMode: 'screen',
              }}
            />

            {/* Subtle 1px Crimson Diagnostic Reticle Framing the Problem Object */}
            <svg
              viewBox="0 0 1920 1080"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                overflow: 'visible',
                pointerEvents: 'none',
                opacity: problemEnter * (0.45 + alertFlash * 0.55),
              }}
            >
              <circle
                cx={probWorldX}
                cy={545}
                r={268}
                fill="none"
                stroke={props.accentColor}
                strokeWidth={1}
                strokeDasharray="12 18"
                transform={`rotate(${(frame * 0.7).toFixed(1)} ${probWorldX} 545)`}
              />
            </svg>

            {/* Tight Hero Problem PNG slamming firmly into frame */}
            <div
              style={{
                position: 'absolute',
                left: px(probWorldX - 325),
                top: px(545 - 325 + Math.sin(t * 1.8) * 6),
                width: px(650),
                height: px(650),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: problemEnter,
                transform: `scale(${(1.18 - problemEnter * 0.14).toFixed(4)}) rotate(${((1 - problemEnter) * -7 * dir).toFixed(2)}deg)`,
                filter: `drop-shadow(0 ${px(28)}px ${px(48)}px rgba(0,0,0,0.85))`,
              }}
            >
              <Img
                src={resolveAssetUrl(props.sourceAssetUrl)}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            </div>
          </>
        )}

        {/* === HIT 3 STAGE: HEAVY DROP-IN SOLUTION OBJECT BATHED IN CLEAN CENITAL LIGHT === */}
        {frame >= HIT_BEATS.whipStart && (() => {
          const solX = solWorldX;
          const solY = 535 + Math.sin(t * 1.35) * 7;

          return (
            <>
              {/* Clean Architectural Overhead Cenital Spotlight Shaft strictly over the Solution */}
              <div
                style={{
                  position: 'absolute',
                  left: px(solX - 460),
                  top: px(-240),
                  width: px(920),
                  height: px(1360),
                  background:
                    'conic-gradient(from 180deg at 50% 0%, transparent 154deg, rgba(196, 222, 255, 0.08) 170deg, rgba(242, 248, 255, 0.24) 180deg, rgba(196, 222, 255, 0.08) 190deg, transparent 206deg)',
                  opacity: cleanLightBloom,
                  filter: `blur(${px(24)}px)`,
                  mixBlendMode: 'screen',
                  pointerEvents: 'none',
                }}
              />

              {/* Crisp Alabaster Specular Rim Halo behind the Solution Object */}
              <div
                style={{
                  position: 'absolute',
                  left: px(solX - 360),
                  top: px(solY - 290),
                  width: px(720),
                  height: px(580),
                  borderRadius: '50%',
                  background:
                    'radial-gradient(ellipse at 50% 48%, rgba(232, 242, 255, 0.18) 0%, rgba(164, 196, 240, 0.06) 44%, transparent 72%)',
                  opacity: cleanLightBloom,
                  filter: `blur(${px(36)}px)`,
                  mixBlendMode: 'screen',
                }}
              />

              {/* 1px Precision Impact Shockwave Ring on Heavy Touchdown */}
              {impactRingProg > 0 && impactRingProg < 1 && (
                <svg
                  viewBox="-2400 0 6800 1080"
                  style={{
                    position: 'absolute',
                    left: px(-2400),
                    top: 0,
                    width: px(6800),
                    height: px(1080),
                    overflow: 'visible',
                    pointerEvents: 'none',
                  }}
                >
                  <g opacity={(1 - impactRingProg) * 0.72}>
                    <circle
                      cx={solX}
                      cy={solY + 40}
                      r={90 + impactRingProg * 380}
                      fill="none"
                      stroke={EDITORIAL_V3.colors.inkPrimary}
                      strokeWidth={1.2}
                    />
                    <circle
                      cx={solX}
                      cy={solY + 40}
                      r={50 + impactRingProg * 230}
                      fill="none"
                      stroke={props.accentColor}
                      strokeWidth={1}
                    />
                  </g>
                </svg>
              )}

              {/* Ground Shadow sharpening & widening as the Heavy Solution lands */}
              <div
                style={{
                  position: 'absolute',
                  left: px(solX - 250),
                  top: px(solY + 260),
                  width: px(500),
                  height: px(68),
                  borderRadius: '50%',
                  background:
                    'radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0.8) 0%, transparent 74%)',
                  transform: `scale(${(0.45 + dropSpring * 0.55).toFixed(3)})`,
                  opacity: clamp(dropSpring, 0, 1) * 0.9,
                  filter: `blur(${px(16 + (1 - clamp(dropSpring, 0, 1)) * 22)}px)`,
                }}
              />

              {/* Heavy Solution PNG Dropping in with Physical Inertia */}
              <div
                style={{
                  position: 'absolute',
                  left: px(solX - 360),
                  top: px(solY - 295 + solutionDropY),
                  width: px(720),
                  height: px(590),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: clamp(dropSpring * 1.4, 0, 1),
                  transform: `rotate(${solutionDropRot.toFixed(2)}deg) rotateY(${(Math.cos(t * 0.65) * -4.2).toFixed(2)}deg)`,
                  filter: `drop-shadow(0 ${px(32)}px ${px(56)}px rgba(0,0,0,0.85))`,
                }}
              >
                <Img
                  src={resolveAssetUrl(props.targetAssetUrl)}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>
            </>
          );
        })()}
      </AbsoluteFill>
    </Stage25D>
  );
};
