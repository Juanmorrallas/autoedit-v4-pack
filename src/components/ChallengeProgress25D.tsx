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

export const CHALLENGE_PROGRESS_DURATION = 210; // 7.0s @ 30fps

export const AttemptStatusSchema = z.enum(['failed', 'current', 'success']);
export type AttemptStatus = z.infer<typeof AttemptStatusSchema>;

export const ChallengeAttemptSchema = z.object({
  id: z.string(),
  /** Short attempt index ("01", "02", "03", "04") */
  indexLabel: z.string().max(8),
  /** Short 1-3 word label (Apple Keynote rule) */
  label: z.string().max(26),
  /** Short micro datum (e.g. "06:15", "-4°C", "LOGRADO") */
  datum: z.string().max(24),
  status: AttemptStatusSchema,
});

export type ChallengeAttempt = z.infer<typeof ChallengeAttemptSchema>;

export const ChallengeProgress25DSchema = z.object({
  ...parametricStageFields,
  moodPreset: parametricStageFields.moodPreset.default('outdoor-field'),
  layout: parametricStageFields.layout.default('diagonal'),
  cameraStyle: parametricStageFields.cameraStyle.default('push-in'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-center'),
  accentColor: parametricStageFields.accentColor.default('#F59E0B'),
  pacing: parametricStageFields.pacing.default('snappy'),
  /** Micro uppercase header */
  microLabel: z.string().default('BITÁCORA DE RETO // CAMPO'),
  /** Short payoff headline revealed on winning/current node (*word* in italic serif accent) */
  payoffHeadline: z.string().default('INTENTO *04*'),
  /** Optional real transparent PNG floating cleanly beside the final milestone */
  heroAssetUrl: z.string().optional(),
  /** 3 to 5 sequential attempt nodes */
  attempts: z.array(ChallengeAttemptSchema).min(3).max(5),
  telemetryLabel: z.string().default('SEQ 10 // CHALLENGE PROGRESS'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.08),
});

export type ChallengeProgress25DProps = z.infer<typeof ChallengeProgress25DSchema>;

export const defaultChallengeProgress25DProps: ChallengeProgress25DProps = {
  moodPreset: 'outdoor-field',
  layout: 'diagonal',
  cameraStyle: 'push-in',
  lightOrigin: 'top-center',
  accentColor: '#F59E0B',
  pacing: 'snappy',
  microLabel: 'BITÁCORA DE RETO // CAMPO',
  payoffHeadline: 'INTENTO *04*',
  heroAssetUrl: './demo/carbon-carabiner.png',
  telemetryLabel: 'SEQ 10 // CHALLENGE PROGRESS',
  beamIntensity: 1.1,
  attempts: [
    { id: 'a1', indexLabel: '01', label: 'VIENTO FUERTE', datum: 'FALLO · 06:10', status: 'failed' },
    { id: 'a2', indexLabel: '02', label: 'ANCLAJE SUELTO', datum: 'FALLO · 07:40', status: 'failed' },
    { id: 'a3', indexLabel: '03', label: 'SIN LUZ', datum: 'FALLO · 08:25', status: 'failed' },
    { id: 'a4', indexLabel: '04', label: 'ANCLAJE FIRME', datum: '24 KN · OK', status: 'success' },
  ],
};

function getNodeTimings(count: number): number[] {
  const start = 14;
  const end = 128;
  const step = Math.floor((end - start) / Math.max(1, count - 1));
  return Array.from({ length: count }, (_, i) => start + i * step);
}

export function getChallengeProgressSfxCues(
  attempts: ChallengeAttempt[] = defaultChallengeProgress25DProps.attempts,
  fps = 30
): SfxCue[] {
  const frames = getNodeTimings(attempts.length);
  return attempts.map((att, i) =>
    createSfxCue(
      `cp-node-${i + 1}`,
      frames[i],
      fps,
      att.status === 'failed' ? 'fail_buzz' : 'success_chime',
      att.status === 'failed' ? 0.8 : 0.96,
      att.status === 'failed' ? `Fallo ${att.indexLabel}: ${att.label}` : `Éxito ${att.indexLabel}: ${att.label}`
    )
  );
}

const FAIL_RED = '#FF2E2E';

export const ChallengeProgress25D: React.FC<ChallengeProgress25DProps> = (rawProps) => {
  const props = useMemo(
    () => ChallengeProgress25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, props.moodPreset);
  const t = frame / fps;

  const count = props.attempts.length;
  const hitFrames = useMemo(() => getNodeTimings(count), [count]);
  const finalHitFrame = hitFrames[count - 1];

  // Spatial 2.5D ascending coordinates for each attempt node
  const nodeCoords = useMemo(() => {
    const rev = props.layout === 'right';
    return props.attempts.map((_, i) => {
      const u = count === 1 ? 0.5 : i / (count - 1);
      const x = rev ? lerp(2060, 560, u) : lerp(460, 2060, u);
      const y = lerp(700, 420, u) + Math.sin(u * Math.PI) * -45;
      return { x, y };
    });
  }, [count, props.attempts, props.layout]);

  // Camera glides smoothly along the attempt nodes in 2.5D depth
  const progresses = hitFrames.map((hf) =>
    spring({
      frame: Math.max(0, frame - hf),
      fps,
      config: springs.whipPan,
    })
  );

  let camX = nodeCoords[0].x - 960;
  let camY = nodeCoords[0].y - 540;
  let camZoom = 1.04;

  for (let i = 1; i < count; i++) {
    const p = progresses[i];
    // Final node shifts camera slightly so optional PNG hero & payoff headline breathe cleanly
    const finalOffsetX = i === count - 1 && props.heroAssetUrl ? 140 : 0;
    camX = lerp(camX, nodeCoords[i].x + finalOffsetX - 960, p);
    camY = lerp(camY, nodeCoords[i].y - 520, p);
    camZoom = lerp(camZoom, i === count - 1 ? 1.12 : 1.06 + i * 0.015, p);
  }

  // Dry micro-vibration camera shake on every `'failed'` hit!
  let failShakeX = 0;
  let failShakeY = 0;
  let failRedFlash = 0;
  props.attempts.forEach((att, i) => {
    if (att.status !== 'failed') return;
    const dt = frame - hitFrames[i];
    if (dt >= 0 && dt < 14) {
      const env = Math.exp(-dt * 0.34);
      failShakeX += Math.sin(dt * 3.8) * env * 12;
      failShakeY += Math.cos(dt * 3.2) * env * 7;
      failRedFlash = Math.max(failRedFlash, env * 0.75);
    }
  });

  // Solar light opens up warmly when reaching the final winning/current node!
  const victoryP = spring({
    frame: Math.max(0, frame - finalHitFrame),
    fps,
    config: springs.cameraGlide,
  });

  const cameraState: CameraState25D = {
    x: camX + failShakeX,
    y: camY + failShakeY,
    zoom:
      camZoom +
      interpolate(frame, [finalHitFrame, CHALLENGE_PROGRESS_DURATION], [0, 0.06], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }),
    rotateZ: lerp(-0.8, 0.4, victoryP),
    focusDepth: 0,
  };

  // Determine active node index
  let activeIdx = 0;
  for (let i = 0; i < count; i++) {
    if (frame >= hitFrames[i] - 2) activeIdx = i;
  }

  // Connecting polyline path progress
  const pathReveal = interpolate(frame, [hitFrames[0], finalHitFrame + 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const finalNode = nodeCoords[count - 1];
  const victoryRingProg = interpolate(frame, [finalHitFrame, finalHitFrame + 36], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={lerp(props.beamIntensity * 0.72, props.beamIntensity * 1.38, victoryP)}
      lightOrigin={props.lightOrigin}
      accentColor={failRedFlash > 0.25 ? FAIL_RED : props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={lerp(0.28 + failRedFlash * 0.65, 0.56, victoryP)}
      particleSeed={4822}
      filterPrefix="cp25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Top-left clean header + compact status dots (✕ ✕ ✕ ✓) */}
          <div
            style={{
              position: 'absolute',
              top: px(64),
              left: px(96),
              right: px(96),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <EditorialMicroLabel
              text={props.microLabel}
              enterFrame={4}
              accentColor={props.accentColor}
              pacing={props.pacing}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: px(16) }}>
              {props.attempts.map((att, i) => {
                const reached = frame >= hitFrames[i];
                const isFail = att.status === 'failed';
                return (
                  <span
                    key={att.id}
                    style={{
                      fontFamily: EDITORIAL_V3.fonts.mono,
                      fontSize: px(16),
                      fontWeight: 600,
                      color: !reached
                        ? EDITORIAL_V3.colors.inkSubtle
                        : isFail
                          ? FAIL_RED
                          : props.accentColor,
                      textShadow: reached
                        ? `0 0 ${px(14)}px ${hexToRgba(isFail ? FAIL_RED : props.accentColor, 0.65)}`
                        : undefined,
                    }}
                  >
                    {!reached ? '○' : isFail ? '✕' : '✓'}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Winning / Final Milestone Editorial Payoff floating cleanly in lower-left open space */}
          {frame >= finalHitFrame - 2 && (
            <div
              style={{
                position: 'absolute',
                left: px(96),
                bottom: px(84),
                opacity: victoryP,
                transform: `translate3d(0, ${px((1 - victoryP) * 24)}px, 0)`,
              }}
            >
              <EditorialHeadline
                text={props.payoffHeadline}
                enterFrame={finalHitFrame + 2}
                size={88}
                accentColor={props.accentColor}
                pacing={props.pacing}
                maxWidth={900}
              />
              <EditorialMicroDatum
                text={`${props.attempts[count - 1].label} · ${props.attempts[count - 1].datum}`}
                enterFrame={finalHitFrame + 10}
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginTop: px(14) }}
              />
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D CHALLENGE ROUTE */}
      <AbsoluteFill>
        {/* Subtle depth path line connecting attempts */}
        <svg
          viewBox="0 0 2800 1080"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: px(2800),
            height: px(1080),
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          <polyline
            points={nodeCoords.map((c) => `${c.x},${c.y - 76}`).join(' ')}
            fill="none"
            stroke={EDITORIAL_V3.colors.hairlineFaint}
            strokeWidth={1.2}
            strokeDasharray="6 8"
          />
          <polyline
            points={nodeCoords.map((c) => `${c.x},${c.y - 76}`).join(' ')}
            fill="none"
            stroke={props.accentColor}
            strokeWidth={2}
            strokeDasharray={2600}
            strokeDashoffset={2600 * (1 - pathReveal)}
            opacity={0.78}
          />

          {/* Victory expanding 1px shockwave halo around winning node */}
          {victoryRingProg > 0 && victoryRingProg < 1 && (
            <g opacity={(1 - victoryRingProg) * 0.78}>
              <circle
                cx={finalNode.x}
                cy={finalNode.y - 76}
                r={55 + victoryRingProg * 360}
                fill="none"
                stroke={props.accentColor}
                strokeWidth={1.5}
              />
              <circle
                cx={finalNode.x}
                cy={finalNode.y - 76}
                r={35 + victoryRingProg * 210}
                fill="none"
                stroke={EDITORIAL_V3.colors.inkPrimary}
                strokeWidth={1}
              />
            </g>
          )}
        </svg>

        {/* Spatial Attempt Nodes (✕ -> ✕ -> ✕ -> ✓) */}
        {props.attempts.map((att, i) => {
          const pos = nodeCoords[i];
          const hitP = spring({
            frame: Math.max(0, frame - hitFrames[i]),
            fps,
            config: springs.microLock,
          });
          const isCurrent = activeIdx === i;
          const isPast = activeIdx > i;
          const isFail = att.status === 'failed';
          const nodeColor = isFail ? FAIL_RED : props.accentColor;

          const nodeOpacity = frame < hitFrames[i] - 8 ? 0.16 : isPast ? 0.34 : 1;
          const nodeBlur = isPast ? 4.5 : 0;

          return (
            <div
              key={att.id}
              style={{
                position: 'absolute',
                left: px(pos.x - 190),
                top: px(pos.y - 160),
                width: px(380),
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                opacity: nodeOpacity,
                filter: nodeBlur > 0 ? `blur(${px(nodeBlur)}px)` : undefined,
              }}
            >
              {/* Node Micro Index */}
              <div
                style={{
                  fontFamily: EDITORIAL_V3.fonts.mono,
                  fontSize: px(15),
                  letterSpacing: '0.22em',
                  color: nodeColor,
                  marginBottom: px(14),
                  opacity: hitP,
                }}
              >
                {att.indexLabel}
              </div>

              {/* Crisp Circular Minimal Status Symbol (✕ or ✓ — zero heavy card!) */}
              <div
                style={{
                  width: px(isCurrent ? 104 : 84),
                  height: px(isCurrent ? 104 : 84),
                  borderRadius: '50%',
                  border: `${Math.max(1.5, px(1.8))}px solid ${nodeColor}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `scale(${(0.7 + hitP * 0.3).toFixed(4)})`,
                  boxShadow: `0 0 ${px(isCurrent ? 38 : 14)}px ${hexToRgba(nodeColor, isCurrent ? 0.55 : 0.25)}`,
                  background: `radial-gradient(circle, ${hexToRgba(nodeColor, 0.18)} 0%, transparent 72%)`,
                }}
              >
                <span
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.sans,
                    fontWeight: 800,
                    fontSize: px(isCurrent ? 44 : 34),
                    color: isFail ? FAIL_RED : '#FFFFFF',
                    lineHeight: 1,
                  }}
                >
                  {isFail ? '✕' : '✓'}
                </span>
              </div>

              {/* Short 2-word Label & Micro Datum beneath node */}
              <div
                style={{
                  marginTop: px(22),
                  textAlign: 'center',
                  opacity: hitP,
                  transform: `translate3d(0, ${px((1 - hitP) * 14)}px, 0)`,
                }}
              >
                <div
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.sans,
                    fontWeight: 800,
                    fontSize: px(32),
                    letterSpacing: '-0.025em',
                    color: isFail ? 'rgba(245,247,250,0.82)' : '#FFFFFF',
                    textShadow: `0 ${px(6)}px ${px(22)}px rgba(0,0,0,0.9)`,
                  }}
                >
                  {att.label}
                </div>
                <div
                  style={{
                    marginTop: px(6),
                    fontFamily: EDITORIAL_V3.fonts.mono,
                    fontSize: px(15),
                    letterSpacing: '0.16em',
                    color: nodeColor,
                  }}
                >
                  {att.datum}
                </div>
              </div>
            </div>
          );
        })}

        {/* Optional Real Transparent PNG Floating in Solar Backlight Beside Winning Node */}
        {props.heroAssetUrl && (
          <div
            style={{
              position: 'absolute',
              left: px(finalNode.x + 210),
              top: px(finalNode.y - 250 + Math.sin(t * 1.4) * 10),
              width: px(460),
              height: px(480),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: victoryP,
              transform: `scale(${(0.86 + victoryP * 0.14).toFixed(4)}) rotateY(${(Math.sin(t * 0.7) * 6).toFixed(2)}deg)`,
              filter: `drop-shadow(0 ${px(28)}px ${px(50)}px rgba(0,0,0,0.85))`,
            }}
          >
            <Img
              src={resolveAssetUrl(props.heroAssetUrl)}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>
        )}
      </AbsoluteFill>
    </Stage25D>
  );
};
