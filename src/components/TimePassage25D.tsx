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

export const TIME_PASSAGE_DURATION = 180; // 6.0s @ 30fps

export const MoodShiftSchema = z.enum([
  'dawn-to-dusk',
  'dusk-to-night',
  'cool-to-warm',
  'warm-to-cool',
]);
export type MoodShift = z.infer<typeof MoodShiftSchema>;

export const TimePassage25DSchema = z.object({
  ...parametricStageFields,
  layout: parametricStageFields.layout.default('center'),
  cameraStyle: parametricStageFields.cameraStyle.default('push-in'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-left'),
  /** Transparent PNG hero mechanism floating huge in macro 2.5D depth behind the split-flap board */
  assetUrl: z.string().min(1),
  /** Micro technical label */
  microLabel: z.string().default('SALTO TEMPORAL'),
  /** Starting clock time (HH:MM interpolates with split-flap acceleration) */
  fromTime: z.string().default('06:00'),
  /** Ending clock time */
  toTime: z.string().default('09:00'),
  /** Giant editorial payoff revealed on the hard brake (*word* in italic serif accent) */
  elapsedHeadline: z.string().default('3 HORAS *después*'),
  /** Optional single micro technical datum */
  microDatum: z.string().max(36).optional(),
  /** 3-stage atmospheric color-temperature arc */
  moodShift: MoodShiftSchema.default('dawn-to-dusk'),
  telemetryLabel: z.string().default('SEQ 05 // TIME PASSAGE 2.5D'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.1),
});

export type TimePassage25DProps = z.infer<typeof TimePassage25DSchema>;

export const defaultTimePassage25DProps: TimePassage25DProps = {
  moodPreset: 'industrial-tech',
  layout: 'center',
  cameraStyle: 'push-in',
  lightOrigin: 'top-left',
  accentColor: '#FF2E2E',
  pacing: 'dramatic',
  assetUrl: './demo/chronograph.png',
  microLabel: 'SALTO TEMPORAL',
  fromTime: '06:00',
  toTime: '09:00',
  elapsedHeadline: '3 HORAS *después*',
  microDatum: '06:00 → 09:00',
  moodShift: 'dawn-to-dusk',
  telemetryLabel: 'SEQ 05 // TIME PASSAGE 2.5D',
  beamIntensity: 1.12,
};

const TP_BEATS = {
  slowStart: 0,
  accelStart: 30,
  peakSpeed: 76,
  hardBrake: 104,
  payoffReveal: 112,
} as const;

export function getTimePassageSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('tp-flap-tick', 10, fps, 'callout_tick', 0.55, 'Primer clic lento split-flap'),
    createSfxCue('tp-accel-whoosh', TP_BEATS.accelStart, fps, 'light_sweep', 0.88, 'Aceleración violenta + barrido de luz'),
    createSfxCue('tp-hard-brake', TP_BEATS.hardBrake, fps, 'impact_sub', 0.96, 'Frenón mecánico en seco'),
    createSfxCue('tp-payoff-lock', TP_BEATS.payoffReveal, fps, 'shutter_click', 0.84, 'Remate editorial gigante'),
  ];
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

function mixRgb(a: RGB, b: RGB, t: number, alpha: number): string {
  const r = Math.round(lerp(a.r, b.r, t));
  const g = Math.round(lerp(a.g, b.g, t));
  const bl = Math.round(lerp(a.b, b.b, t));
  return `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(3)})`;
}

/** 3-stage cinematic color temperature curve: cold blue -> golden amber -> deep obsidian night */
function sampleThreeStageAtmosphere(
  mood: MoodShift,
  u: number
): { top: string; bottom: string; beam: string } {
  const palettes: Record<MoodShift, [RGB, RGB, RGB]> = {
    'dawn-to-dusk': [
      { r: 58, g: 132, b: 232 }, // Cold steel dawn blue
      { r: 244, g: 146, b: 54 }, // Blazing amber peak
      { r: 28, g: 40, b: 78 }, // Deep dark night slate
    ],
    'dusk-to-night': [
      { r: 236, g: 122, b: 52 },
      { r: 162, g: 52, b: 64 },
      { r: 22, g: 34, b: 72 },
    ],
    'cool-to-warm': [
      { r: 62, g: 142, b: 232 },
      { r: 190, g: 134, b: 92 },
      { r: 242, g: 138, b: 56 },
    ],
    'warm-to-cool': [
      { r: 242, g: 148, b: 64 },
      { r: 132, g: 98, b: 142 },
      { r: 52, g: 118, b: 214 },
    ],
  };

  const [c0, c1, c2] = palettes[mood];
  const clamped = clamp(u, 0, 1);

  if (clamped < 0.52) {
    const k = clamped / 0.52;
    return {
      top: mixRgb(c0, c1, k, 0.3),
      bottom: mixRgb(c0, c1, k, 0.14),
      beam: mixRgb(c0, c1, k, 0.28),
    };
  }
  const k = (clamped - 0.52) / 0.48;
  return {
    top: mixRgb(c1, c2, k, 0.28),
    bottom: mixRgb(c1, c2, k, 0.13),
    beam: mixRgb(c1, c2, k, 0.22),
  };
}

function parseClockMinutes(str: string): number | null {
  const m = str.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function minutesToDigits(totalMin: number): [string, string, string, string] {
  const wrapped = ((Math.floor(totalMin) % 1440) + 1440) % 1440;
  const hh = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return [
    String(Math.floor(hh / 10)),
    String(hh % 10),
    String(Math.floor(mm / 10)),
    String(mm % 10),
  ];
}

/**
 * Nonlinear kinetic clock progress:
 * - Starts slow with distinct mechanical flap clicks (0..30f)
 * - Accelerates violently through middle (30..100f)
 * - Slams to a crisp mechanical dead stop at frame 104
 */
function evalClockProgress(f: number): number {
  if (f <= 0) return 0;
  if (f >= TP_BEATS.hardBrake) return 1;
  if (f < TP_BEATS.accelStart) {
    // Slow deliberate opening ticks (~4% of total jump)
    return interpolate(f, [0, TP_BEATS.accelStart], [0, 0.045], {
      easing: Easing.in(Easing.quad),
    });
  }
  // Violent S-curve acceleration peaking hard then braking sharp at frame 104
  const u = (f - TP_BEATS.accelStart) / (TP_BEATS.hardBrake - TP_BEATS.accelStart);
  const curved = Easing.inOut(Easing.poly(3.4))(u);
  return 0.045 + curved * 0.955;
}

interface SplitFlapDigitProps {
  currentDigit: string;
  nextDigit: string;
  flipFrac: number; // 0..1 within current step
  blurY: number;
  accentColor: string;
  isEdgeBokeh?: boolean;
  px: (n: number) => number;
}

/**
 * Realistic dark anodized mechanical split-flap digit module (hardware-grade,
 * zero flat PowerPoint boxes — integrates into dark obsidian 2.5D perspective).
 */
const SplitFlapDigit: React.FC<SplitFlapDigitProps> = ({
  currentDigit,
  nextDigit,
  flipFrac,
  blurY,
  accentColor,
  isEdgeBokeh = false,
  px,
}) => {
  const cardW = px(258);
  const cardH = px(386);
  const fontSize = px(274);
  const flipAngle = clamp(flipFrac, 0, 1) * -180;
  const showFlapBack = flipAngle < -90;

  return (
    <div
      style={{
        position: 'relative',
        width: cardW,
        height: cardH,
        borderRadius: px(16),
        background:
          'linear-gradient(180deg, #121720 0%, #0C1017 49.4%, #06080C 50%, #0A0E14 50.6%, #0D121A 100%)',
        boxShadow: `0 ${px(32)}px ${px(64)}px rgba(0, 0, 0, 0.85), inset 0 ${px(1)}px 0 rgba(245, 247, 250, 0.14), inset 0 -${px(1)}px 0 rgba(0, 0, 0, 0.9)`,
        border: `${Math.max(1, px(1))}px solid rgba(245, 247, 250, 0.09)`,
        overflow: 'hidden',
        filter: isEdgeBokeh ? `blur(${px(1.6)}px)` : undefined,
        transformStyle: 'preserve-3d',
      }}
    >
      {/* Top static half showing incoming digit */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: 'inset(0 0 50% 0)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(180deg, #141A24 0%, #0C1017 100%)',
        }}
      >
        <span
          style={{
            fontFamily: EDITORIAL_V3.fonts.mono,
            fontWeight: 500,
            fontSize,
            lineHeight: 1,
            color: EDITORIAL_V3.colors.inkPrimary,
            filter: blurY > 0.5 ? `blur(${px(blurY)}px)` : undefined,
            transform: blurY > 1 ? `scaleY(${(1 + blurY * 0.025).toFixed(3)})` : undefined,
          }}
        >
          {flipFrac > 0.05 ? nextDigit : currentDigit}
        </span>
      </div>

      {/* Bottom static half showing outgoing digit */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: 'inset(50% 0 0 0)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(180deg, #090C12 0%, #10151E 100%)',
        }}
      >
        <span
          style={{
            fontFamily: EDITORIAL_V3.fonts.mono,
            fontWeight: 500,
            fontSize,
            lineHeight: 1,
            color: 'rgba(245, 247, 250, 0.9)',
            filter: blurY > 0.5 ? `blur(${px(blurY)}px)` : undefined,
            transform: blurY > 1 ? `scaleY(${(1 + blurY * 0.025).toFixed(3)})` : undefined,
          }}
        >
          {currentDigit}
        </span>
      </div>

      {/* Active 3D folding flap leaf */}
      {flipFrac > 0.02 && flipFrac < 0.98 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            clipPath: showFlapBack ? 'inset(50% 0 0 0)' : 'inset(0 0 50% 0)',
            transformOrigin: '50% 50%',
            transform: `rotateX(${showFlapBack ? flipAngle + 180 : flipAngle}deg)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: showFlapBack
              ? 'linear-gradient(180deg, #0D121A 0%, #151C27 100%)'
              : 'linear-gradient(180deg, #171E2A 0%, #0D1118 100%)',
            boxShadow: `0 ${px(14)}px ${px(30)}px rgba(0, 0, 0, 0.72)`,
          }}
        >
          <span
            style={{
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontWeight: 500,
              fontSize,
              lineHeight: 1,
              color: EDITORIAL_V3.colors.inkPrimary,
              filter: blurY > 0.4 ? `blur(${px(blurY * 0.8)}px)` : undefined,
            }}
          >
            {showFlapBack ? nextDigit : currentDigit}
          </span>
        </div>
      )}

      {/* Center physical hinge slit & metallic side pins */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '50%',
          height: px(4),
          transform: 'translateY(-50%)',
          backgroundColor: '#030406',
          boxShadow: `0 ${px(1)}px 0 rgba(255,255,255,0.08)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: px(6),
          top: '50%',
          width: px(6),
          height: px(22),
          transform: 'translateY(-50%)',
          borderRadius: px(2),
          background: 'linear-gradient(180deg, rgba(245,247,250,0.28), rgba(20,26,34,0.9))',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: px(6),
          top: '50%',
          width: px(6),
          height: px(22),
          transform: 'translateY(-50%)',
          borderRadius: px(2),
          background: 'linear-gradient(180deg, rgba(245,247,250,0.28), rgba(20,26,34,0.9))',
        }}
      />

      {/* Subtle motion-speed rim sheen along top edge */}
      {blurY > 1.2 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(180deg, ${hexToRgba(accentColor, 0.14)} 0%, transparent 25%, transparent 75%, ${hexToRgba(accentColor, 0.1)} 100%)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
};

export const TimePassage25D: React.FC<TimePassage25DProps> = (rawProps) => {
  const props = useMemo(() => TimePassage25DSchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing);

  const progNow = evalClockProgress(frame);
  const progPrev = evalClockProgress(Math.max(0, frame - 1));
  const angularVel = Math.max(0, (progNow - progPrev) * 100); // 0 .. ~3.2 at peak speed

  // Real vertical motion blur intensity driven by instantaneous split-flap velocity
  const speedBlurY = clamp((angularVel - 0.25) * 4.6, 0, 13);

  // Hard mechanical brake jolt right at frame 104
  const brakeElapsed = frame - TP_BEATS.hardBrake;
  const brakeJoltY =
    brakeElapsed >= 0 && brakeElapsed < 14
      ? Math.sin(brakeElapsed * 1.45) * Math.exp(-brakeElapsed * 0.28) * 16
      : 0;
  const brakeFlash = interpolate(
    frame,
    [TP_BEATS.hardBrake - 1, TP_BEATS.hardBrake + 2, TP_BEATS.hardBrake + 16],
    [0, 0.72, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  // Rack focus pull: right after hard brake, fullscreen mechanism recedes cleanly into deep bokeh
  // while the GIANT editorial payoff ("3 HORAS después") commands crystal-clear foreground focus
  const payoffP = spring({
    frame: Math.max(0, frame - TP_BEATS.payoffReveal),
    fps,
    config: springs.whipPan,
  });

  // Living camera surge: tightens dramatically through acceleration, jolts on brake, then eases into payoff
  const accelZoom = interpolate(frame, [0, TP_BEATS.hardBrake], [1.0, 1.22], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.quad),
  });
  const payoffZoom = interpolate(
    frame,
    [TP_BEATS.payoffReveal, TIME_PASSAGE_DURATION],
    [1.04, 1.11],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const camZoom = lerp(accelZoom, payoffZoom, payoffP);

  // Parametric 2.5D perspective angle shift based on `layout`
  const tiltSign = props.layout === 'right' ? -1 : 1;
  const boardRotY = lerp(-12 * tiltSign, 10 * tiltSign, progNow) * (1 - payoffP * 0.6);
  const boardRotX = lerp(9, 4, progNow);
  const camRotZ = lerp(-1.8 * tiltSign, 1.4 * tiltSign, progNow) * (1 - payoffP * 0.75);

  const cameraState: CameraState25D = {
    x: lerp(-36 * tiltSign, 36 * tiltSign, progNow) * (1 - payoffP * 0.5),
    y: brakeJoltY + lerp(16, -14, progNow),
    zoom: camZoom,
    rotateZ: camRotZ,
    velocityY: angularVel * 14,
    focusDepth: payoffP,
  };

  // 3-stage color temperature wash (cold dawn blue -> blazing golden amber -> deep obsidian night)
  const atmo = sampleThreeStageAtmosphere(props.moodShift, progNow);
  const atmosphereWash = {
    topColor: atmo.top,
    bottomColor: atmo.bottom,
    opacity: lerp(0.95, 0.58, payoffP),
  };

  // Clock digits calculation
  const fromMin = parseClockMinutes(props.fromTime) ?? 360;
  const rawToMin = parseClockMinutes(props.toTime) ?? 540;
  const toMin = rawToMin > fromMin ? rawToMin : rawToMin + 1440;
  const totalDeltaMin = Math.max(15, toMin - fromMin);
  const currentTotalMin = fromMin + totalDeltaMin * progNow;
  const flipFrac = frame >= TP_BEATS.hardBrake ? 0 : currentTotalMin - Math.floor(currentTotalMin);

  const currDigits = minutesToDigits(currentTotalMin);
  const nextDigits = minutesToDigits(currentTotalMin + 1);

  // Dramatic volumetric light beam slashing across the entire 2.5D split-flap mechanism
  const sweepX = lerp(-25, 125, progNow) * tiltSign + (tiltSign < 0 ? 100 : 0);

  // Mechanism fades into deep bokeh behind the giant payoff
  const boardBlur = payoffP * 11.5;
  const boardOpacity = lerp(1, 0.24, payoffP);
  const boardScale = lerp(1.02, 0.9, payoffP);

  // Giant background PNG mechanism (chronograph) looming huge behind flaps, spinning faster during surge
  const chronoSpinDeg = progNow * 720 * tiltSign;

  const datumP = spring({
    frame: Math.max(0, frame - (TP_BEATS.payoffReveal + 12)),
    fps,
    config: springs.textReveal,
  });

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity * 0.78}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      atmosphereWash={atmosphereWash}
      redAtmosphere={lerp(0.18, 0.54, payoffP)}
      particleSeed={5492}
      filterPrefix="tp25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Hard-Brake Anamorphic Horizontal Light Flash */}
          {brakeFlash > 0.01 && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: '50%',
                height: px(160),
                transform: 'translateY(-50%)',
                background: `linear-gradient(180deg, transparent 0%, rgba(255, 245, 232, ${(brakeFlash * 0.45).toFixed(3)}) 45%, ${hexToRgba(props.accentColor, brakeFlash * 0.35)} 50%, rgba(255, 245, 232, ${(brakeFlash * 0.45).toFixed(3)}) 55%, transparent 100%)`,
                filter: `blur(${px(18)}px)`,
                mixBlendMode: 'screen',
                pointerEvents: 'none',
              }}
            />
          )}

          {/* GIANT EDITORIAL PAYOFF ("3 HORAS después") Slamming into Foreground Focus */}
          {frame >= TP_BEATS.payoffReveal - 2 && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: payoffP,
                transform: `scale(${(1.16 - payoffP * 0.16).toFixed(4)})`,
              }}
            >
              <EditorialMicroLabel
                text={props.microLabel}
                enterFrame={TP_BEATS.payoffReveal}
                align="center"
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(22) }}
              />

              <EditorialHeadline
                text={props.elapsedHeadline}
                enterFrame={TP_BEATS.payoffReveal + 2}
                size={134}
                align="center"
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={1540}
              />

              {/* Razor 1px Accent Rule */}
              <div
                style={{
                  marginTop: px(30),
                  marginBottom: px(22),
                  width: px(300 * datumP),
                  height: Math.max(1, px(1.2)),
                  background: `linear-gradient(90deg, transparent, ${props.accentColor}, transparent)`,
                }}
              />

              {props.microDatum && (
                <EditorialMicroDatum
                  text={props.microDatum}
                  enterFrame={TP_BEATS.payoffReveal + 12}
                  align="center"
                  accentColor={EDITORIAL_V3.colors.inkSecondary}
                  pacing={props.pacing}
                />
              )}
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* FULLSCREEN IMMERSIVE 2.5D MECHANISM LAYER */}
      <AbsoluteFill
        style={{
          perspective: `${px(1300)}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* 1. Giant Macro Chronograph PNG looming in Deep 2.5D Bokeh behind the Split-Flap Board */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: px(1240),
            height: px(1240),
            transform: `translate(-50%, -50%) scale(${(1.06 + progNow * 0.14).toFixed(4)}) rotate(${(chronoSpinDeg * 0.14).toFixed(2)}deg)`,
            opacity: lerp(0.32, 0.16, payoffP),
            filter: `blur(${px(5 + speedBlurY * 0.8 + payoffP * 10).toFixed(1)}px) drop-shadow(0 ${px(30)}px ${px(60)}px rgba(0,0,0,0.9))`,
            pointerEvents: 'none',
          }}
        >
          <Img
            src={resolveAssetUrl(props.assetUrl)}
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        </div>

        {/* 2. Fullscreen Perspective 2.5D Mechanical Split-Flap Board */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: px(28),
            opacity: boardOpacity,
            transform: `scale(${boardScale.toFixed(4)}) rotateX(${boardRotX.toFixed(2)}deg) rotateY(${boardRotY.toFixed(2)}deg)`,
            filter: boardBlur > 0.2 ? `blur(${px(boardBlur).toFixed(2)}px)` : undefined,
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Hours pair */}
          <SplitFlapDigit
            currentDigit={currDigits[0]}
            nextDigit={nextDigits[0]}
            flipFrac={currDigits[0] !== nextDigits[0] ? flipFrac : 0}
            blurY={speedBlurY * 0.7}
            accentColor={props.accentColor}
            isEdgeBokeh={true}
            px={px}
          />
          <SplitFlapDigit
            currentDigit={currDigits[1]}
            nextDigit={nextDigits[1]}
            flipFrac={currDigits[1] !== nextDigits[1] ? flipFrac : 0}
            blurY={speedBlurY * 0.9}
            accentColor={props.accentColor}
            px={px}
          />

          {/* Pulsing Mechanical Colon Divider */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: px(46),
              padding: `0 ${px(6)}px`,
            }}
          >
            {[0, 1].map((dot) => (
              <div
                key={dot}
                style={{
                  width: px(16),
                  height: px(16),
                  borderRadius: '50%',
                  backgroundColor:
                    frame >= TP_BEATS.hardBrake || Math.floor(frame / 6) % 2 === 0
                      ? props.accentColor
                      : 'rgba(245, 247, 250, 0.35)',
                  boxShadow: `0 0 ${px(22)}px ${hexToRgba(props.accentColor, 0.65)}`,
                }}
              />
            ))}
          </div>

          {/* Minutes pair (spins fastest!) */}
          <SplitFlapDigit
            currentDigit={currDigits[2]}
            nextDigit={nextDigits[2]}
            flipFrac={currDigits[2] !== nextDigits[2] ? flipFrac : 0}
            blurY={speedBlurY * 1.15}
            accentColor={props.accentColor}
            px={px}
          />
          <SplitFlapDigit
            currentDigit={currDigits[3]}
            nextDigit={nextDigits[3]}
            flipFrac={flipFrac}
            blurY={speedBlurY * 1.35}
            accentColor={props.accentColor}
            isEdgeBokeh={true}
            px={px}
          />

          {/* Subtle Precision 1px Hardware Frame Ticks flanking the Split-Flap Mechanism */}
          <div
            style={{
              position: 'absolute',
              top: px(-42),
              left: 0,
              right: 0,
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: EDITORIAL_V3.fonts.mono,
              fontSize: px(13),
              letterSpacing: '0.24em',
              color: EDITORIAL_V3.colors.inkMuted,
              opacity: 0.68,
            }}
          >
            <span>HRS // {props.fromTime}</span>
            <span>SYNC · 24H</span>
            <span>TARGET // {props.toTime}</span>
          </div>
        </div>

        {/* 3. Dramatic Volumetric Light Sweep Slashing Across the Entire Mechanism */}
        <div
          style={{
            position: 'absolute',
            top: px(-260),
            left: `${sweepX}%`,
            width: px(680),
            height: px(1600),
            transformOrigin: '50% 0%',
            transform: `translateX(-50%) rotate(${lerp(26, -26, progNow).toFixed(2)}deg)`,
            background: `linear-gradient(90deg, transparent 0%, ${atmo.beam} 36%, rgba(255, 250, 240, 0.34) 50%, ${atmo.beam} 64%, transparent 100%)`,
            filter: `blur(${px(24)}px)`,
            mixBlendMode: 'screen',
            opacity: lerp(0.95, 0.2, payoffP),
            pointerEvents: 'none',
          }}
        />
      </AbsoluteFill>
    </Stage25D>
  );
};
