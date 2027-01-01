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
  resolveThemeAccent,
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

export const ActionModeSchema = z.enum(['linear-blueprint', 'xray-scan']);
export type ActionMode = z.infer<typeof ActionModeSchema>;

export const ActionAssetSchema = z.object({
  id: z.string(),
  /** Transparent PNG URL */
  assetUrl: z.string().min(1),
  /** Short step/part name (1-2 words max) */
  label: z.string().max(24),
  /** Single crisp micro technical datum (e.g. "ACERO 4140", "6204-2RS", "M10 · TI") */
  datum: z.string().max(24).optional(),
  /** Relative scale multiplier */
  scale: z.number().min(0.6).max(1.3).default(1.0),
});

export type ActionAsset = z.infer<typeof ActionAssetSchema>;

export const XrayCalloutSchema = z.object({
  x: z.number().min(0.1).max(0.9),
  y: z.number().min(0.1).max(0.9),
  label: z.string().max(24),
  datum: z.string().max(24),
  side: z.enum(['left', 'right']).default('right'),
});

export const ActionMechanism25DSchema = z.object({
  ...parametricStageFields,
  themeProfile: parametricStageFields.themeProfile.default('workshop-tech'),
  layout: parametricStageFields.layout.default('center'),
  cameraStyle: parametricStageFields.cameraStyle.default('whip-pan'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-center'),
  accentColor: parametricStageFields.accentColor.default('#FF5526'),
  pacing: parametricStageFields.pacing.default('snappy'),
  /** Solid engineering presentation mode: zero-overlap linear blueprint OR single-object x-ray scan */
  interactionMode: ActionModeSchema.default('linear-blueprint'),
  /** 1 to 4 transparent PNG assets (never overlapped!) */
  assets: z.array(ActionAssetSchema).min(1).max(4),
  /** Optional 2-3 technical callouts used in 'xray-scan' mode */
  scanCallouts: z.array(XrayCalloutSchema).max(3).optional(),
  microLabel: z.string().default('PLANO DE SECUENCIA // 03 PIEZAS'),
  headline: z.string().default('SISTEMA *PRECISO*'),
  impactDatum: z.string().max(36).optional(),
  telemetryLabel: z.string().default('SEQ 07 // BLUEPRINT 2.5D'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.1),
});

export type ActionMechanism25DProps = z.infer<typeof ActionMechanism25DSchema>;

export const defaultActionMechanism25DProps: ActionMechanism25DProps = {
  themeProfile: 'workshop-tech',
  moodPreset: 'industrial-tech',
  layout: 'center',
  cameraStyle: 'whip-pan',
  lightOrigin: 'top-center',
  accentColor: '#FF5526',
  pacing: 'snappy',
  interactionMode: 'linear-blueprint',
  microLabel: 'PLANO DE SECUENCIA // 03 PIEZAS',
  headline: 'SISTEMA *PRECISO*',
  impactDatum: 'TOLERANCIA · ±0.01MM',
  telemetryLabel: 'SEQ 07 // BLUEPRINT 2.5D',
  beamIntensity: 1.12,
  assets: [
    {
      id: 'gear-hub',
      assetUrl: './demo/steel-gear-hub.png',
      label: 'CORONA CNC',
      datum: 'ACERO 4140',
      scale: 0.96,
    },
    {
      id: 'bearing',
      assetUrl: './demo/mechanical-bearing.png',
      label: 'RODAMIENTO',
      datum: '6204-2RS',
      scale: 0.94,
    },
    {
      id: 'bolt',
      assetUrl: './demo/titanium-bolt.png',
      label: 'EJE TITANIO',
      datum: 'M10 · GR5',
      scale: 0.92,
    },
  ],
  scanCallouts: [
    { x: 0.36, y: 0.38, label: 'ZONA CARGA', datum: '420 N', side: 'left' },
    { x: 0.64, y: 0.56, label: 'NÚCLEO TÉRMICO', datum: '78°C MAX', side: 'right' },
  ],
};

export function getActionMechanismSfxCues(
  mode: ActionMode = 'linear-blueprint',
  fps = 30
): SfxCue[] {
  if (mode === 'xray-scan') {
    return [
      createSfxCue('am-scan-start', 20, fps, 'scanner_pass', 0.86, 'Barrido luminoso de escáner'),
      createSfxCue('am-scan-c1', 64, fps, 'callout_tick', 0.76, 'Callout técnico 01'),
      createSfxCue('am-scan-c2', 112, fps, 'callout_tick', 0.78, 'Callout técnico 02'),
      createSfxCue('am-scan-lock', 164, fps, 'impact_sub', 0.88, 'Remate de diagnóstico'),
    ];
  }
  return [
    createSfxCue('am-bp-open', 4, fps, 'rack_focus', 0.62, 'Plano de ingeniería 1px'),
    createSfxCue('am-bp-p1', 30, fps, 'spotlight_shift', 0.82, 'Enfoque pieza 01'),
    createSfxCue('am-bp-p2', 90, fps, 'whoosh_whip', 0.86, 'Paneo elástico a pieza 02'),
    createSfxCue('am-bp-p3', 148, fps, 'whoosh_whip', 0.88, 'Paneo elástico a pieza 03'),
    createSfxCue('am-bp-wide', 198, fps, 'whoosh_soft', 0.75, 'Retiro panorámico de secuencia completa'),
  ];
}

// Wide generous horizontal blueprint spacing: 580px centers with 390px max box = 190px+ pure air gap -> 0% overlap!
const BLUEPRINT_SLOT_WIDTH = 390;
const BLUEPRINT_GAP = 580;

export const ActionMechanism25D: React.FC<ActionMechanism25DProps> = (rawProps) => {
  const props = useMemo(
    () => ActionMechanism25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, props.moodPreset, props.themeProfile);
  const accent = resolveThemeAccent(props.themeProfile, props.accentColor);
  const t = frame / fps;

  const isXray = props.interactionMode === 'xray-scan';

  // --- MODE 2: X-RAY SCAN (Single Hero PNG, Luminous Scanner Sweep, 1px Callouts) ---
  if (isXray) {
    const hero = props.assets[0];
    const scanProg = interpolate(frame, [20, 148], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.cubic),
    });
    const scanX = lerp(520, 1400, scanProg);
    const heroEnter = spring({ frame, fps, config: springs.cameraGlide });
    const callouts = props.scanCallouts ?? defaultActionMechanism25DProps.scanCallouts ?? [];

    const cameraState: CameraState25D = {
      x: lerp(-24, 24, scanProg),
      y: 0,
      zoom: interpolate(frame, [0, ACTION_MECHANISM_DURATION], [0.96, 1.12]),
      rotateZ: lerp(-0.6, 0.5, scanProg),
      focusDepth: 0,
    };

    return (
      <Stage25D
        camera={cameraState}
        themeProfile={props.themeProfile}
        backdropBlurUrl={props.backdropBlurUrl}
        moodPreset={props.moodPreset}
        telemetryLabel={props.telemetryLabel}
        beamIntensity={props.beamIntensity}
        lightOrigin={props.lightOrigin}
        accentColor={accent}
        cameraStyle={props.cameraStyle}
        redAtmosphere={0.35}
        particleSeed={7122}
        filterPrefix="am-xray"
        hudOverlay={
          <AbsoluteFill>
            {/* Top header */}
            <div style={{ position: 'absolute', top: px(76), left: px(96) }}>
              <EditorialMicroLabel
                text={props.microLabel}
                enterFrame={4}
                accentColor={accent}
                pacing={props.pacing}
                style={{ marginBottom: px(12) }}
              />
              <EditorialHeadline
                text={props.headline}
                enterFrame={8}
                size={68}
                accentColor={accent}
                pacing={props.pacing}
              />
            </div>

            {/* 1px X-Ray Technical Callouts Revealed as Scanner Sweeps Past */}
            {callouts.map((c, idx) => {
              const trigger = 58 + idx * 42;
              const p = spring({
                frame: Math.max(0, frame - trigger),
                fps,
                config: springs.lineDraw,
              });
              if (p < 0.02) return null;
              const ax = 960 + (c.x - 0.5) * 620;
              const ay = 540 + (c.y - 0.5) * 560;
              const isRight = c.side === 'right';
              const endX = isRight ? 1740 : 180;
              const elbowX = isRight ? 1320 : 600;
              return (
                <React.Fragment key={idx}>
                  <svg
                    viewBox="0 0 1920 1080"
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                  >
                    <circle cx={ax} cy={ay} r={5} fill={accent} opacity={p} />
                    <circle cx={ax} cy={ay} r={14} fill="none" stroke={accent} strokeWidth={1} opacity={p * 0.7} />
                    <path
                      d={`M ${ax} ${ay} L ${elbowX} ${ay - 45} L ${endX} ${ay - 45}`}
                      fill="none"
                      stroke={EDITORIAL_V3.colors.hairline}
                      strokeWidth={1.1}
                      strokeDasharray={900}
                      strokeDashoffset={900 * (1 - p)}
                    />
                  </svg>
                  <div
                    style={{
                      position: 'absolute',
                      left: px(isRight ? elbowX + 24 : 180),
                      top: px(ay - 108),
                      width: px(390),
                      textAlign: isRight ? 'left' : 'right',
                      opacity: p,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: EDITORIAL_V3.fonts.sans,
                        fontWeight: 800,
                        fontSize: px(34),
                        color: EDITORIAL_V3.colors.inkPrimary,
                      }}
                    >
                      {c.label}
                    </div>
                    <div
                      style={{
                        marginTop: px(16),
                        fontFamily: EDITORIAL_V3.fonts.mono,
                        fontSize: px(18),
                        letterSpacing: '0.16em',
                        color: accent,
                      }}
                    >
                      {c.datum}
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </AbsoluteFill>
        }
      >
        <AbsoluteFill>
          {/* Single Centered Hero PNG */}
          <div
            style={{
              position: 'absolute',
              left: px(960 - 320),
              top: px(540 - 300 + Math.sin(t * 1.4) * 8),
              width: px(640),
              height: px(600),
              opacity: heroEnter,
              filter: `drop-shadow(0 ${px(28)}px ${px(48)}px rgba(0,0,0,0.85))`,
            }}
          >
            <Img
              src={resolveAssetUrl(hero.assetUrl)}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>

          {/* High-contrast X-Ray thermal highlight slice moving inside scanner window */}
          <div
            style={{
              position: 'absolute',
              left: px(960 - 320),
              top: px(540 - 300 + Math.sin(t * 1.4) * 8),
              width: px(640),
              height: px(600),
              clipPath: `inset(0 ${clamp(100 - ((scanX - 640) / 640) * 100, 0, 100)}% 0 ${clamp(((scanX - 640 - 90) / 640) * 100, 0, 100)}%)`,
              filter: 'contrast(1.65) brightness(1.35) sepia(0.75) hue-rotate(-25deg) saturate(2.6)',
              opacity: Math.sin(scanProg * Math.PI) * 0.88,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          >
            <Img
              src={resolveAssetUrl(hero.assetUrl)}
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
            />
          </div>

          {/* Luminous 1px Scanner Laser Line */}
          <div
            style={{
              position: 'absolute',
              left: px(scanX),
              top: px(150),
              bottom: px(150),
              width: px(2),
              background: `linear-gradient(180deg, transparent 0%, ${accent} 25%, #FFFFFF 50%, ${accent} 75%, transparent 100%)`,
              boxShadow: `0 0 ${px(28)}px ${hexToRgba(accent, 0.85)}`,
              opacity: Math.sin(scanProg * Math.PI) * 0.95,
              pointerEvents: 'none',
            }}
          />
        </AbsoluteFill>
      </Stage25D>
    );
  }

  // --- MODE 1 (DEFAULT): LINEAR BLUEPRINT — ZERO OVERLAP, APPLE ENGINEERING AXIS ---
  const count = props.assets.length;
  const slots = useMemo(() => {
    return props.assets.map((_, idx) => ({
      x: 960 + (idx - (count - 1) / 2) * BLUEPRINT_GAP,
      y: 525,
    }));
  }, [count, props.assets]);

  // Camera glides piece-by-piece across the generously spaced blueprint axis, then pulls back cleanly!
  const tourStarts = useMemo(() => {
    const first = 28;
    const outro = 196;
    const span = Math.floor((outro - first) / count);
    return {
      starts: Array.from({ length: count }, (_, i) => first + i * span),
      outro,
    };
  }, [count]);

  const evalBpCam = (f: number) => {
    let x = 0;
    let y = 0;
    let zoom = interpolate(f, [0, tourStarts.starts[0]], [0.84, 0.9], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    let spotX = 960;

    const ps = tourStarts.starts.map((s) =>
      spring({ frame: Math.max(0, f - s), fps, config: springs.whipPan })
    );
    const outP = spring({
      frame: Math.max(0, f - tourStarts.outro),
      fps,
      config: springs.cameraGlide,
    });

    for (let i = 0; i < count; i++) {
      const p = ps[i];
      const targetZoom = 1.24;
      x = lerp(x, (slots[i].x - 960) * targetZoom * 0.85, p);
      y = lerp(y, -10, p);
      zoom = lerp(zoom, targetZoom + 0.04 * clamp((f - tourStarts.starts[i]) / 56, 0, 1), p);
      spotX = lerp(spotX, slots[i].x, p);
    }

    // Wide panorama pullback showing all 3 separated pieces cleanly on screen with zero overlap
    x = lerp(x, 0, outP);
    y = lerp(y, 12, outP);
    zoom = lerp(zoom, 0.86, outP);
    spotX = lerp(spotX, 960, outP);

    const weights = slots.map((_, i) => {
      const entered = ps[i];
      const leftByNext = i < count - 1 ? ps[i + 1] : outP;
      const introW = 1 - ps[0];
      return clamp(clamp(entered - leftByNext, 0, 1) + introW * 0.82 + outP * 0.98, 0, 1);
    });

    return { x, y, zoom, spotX, weights, outP };
  };

  const camNow = evalBpCam(frame);
  const camPrev = evalBpCam(Math.max(0, frame - 1));

  const cameraState: CameraState25D = {
    x: camNow.x,
    y: camNow.y,
    zoom: camNow.zoom,
    rotateZ: Math.sin(t * 0.35) * 0.25,
    velocityX: camNow.x - camPrev.x,
    velocityY: camNow.y - camPrev.y,
    focusDepth: 0,
  };

  let activeIdx = -1;
  if (frame >= tourStarts.starts[0] - 2 && frame < tourStarts.outro - 4) {
    for (let i = 0; i < count; i++) {
      if (frame >= tourStarts.starts[i] - 2) activeIdx = i;
    }
  }

  return (
    <Stage25D
      camera={cameraState}
      themeProfile={props.themeProfile}
      backdropBlurUrl={props.backdropBlurUrl}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      lightOrigin={props.lightOrigin}
      accentColor={accent}
      cameraStyle={props.cameraStyle}
      redAtmosphere={0.34}
      particleSeed={7120}
      filterPrefix="am-bp"
      hudOverlay={
        <AbsoluteFill>
          {/* Top-Left Crisp Blueprint Sequence Header */}
          <div style={{ position: 'absolute', top: px(68), left: px(96) }}>
            <EditorialMicroLabel
              text={props.microLabel}
              enterFrame={4}
              accentColor={accent}
              pacing={props.pacing}
              style={{ marginBottom: px(10) }}
            />
            <EditorialHeadline
              text={props.headline}
              enterFrame={8}
              size={64}
              accentColor={accent}
              pacing={props.pacing}
            />
          </div>

          {/* Bottom Clean Active Step Readout OR Final Sequence Summary */}
          {activeIdx >= 0 ? (
            <div
              key={props.assets[activeIdx].id}
              style={{
                position: 'absolute',
                left: px(96),
                right: px(96),
                bottom: px(72),
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <EditorialMicroLabel
                  text={`PASO 0${activeIdx + 1} / 0${count}`}
                  enterFrame={tourStarts.starts[activeIdx]}
                  accentColor={accent}
                  pacing={props.pacing}
                  style={{ marginBottom: px(8) }}
                />
                <EditorialHeadline
                  text={props.assets[activeIdx].label}
                  enterFrame={tourStarts.starts[activeIdx] + 2}
                  size={60}
                  accentColor={accent}
                  pacing={props.pacing}
                />
              </div>
              {props.assets[activeIdx].datum && (
                <EditorialMicroDatum
                  text={props.assets[activeIdx].datum!}
                  enterFrame={tourStarts.starts[activeIdx] + 6}
                  align="right"
                  accentColor={accent}
                  pacing={props.pacing}
                />
              )}
            </div>
          ) : (
            frame >= tourStarts.outro - 2 &&
            props.impactDatum && (
              <div
                style={{
                  position: 'absolute',
                  left: px(96),
                  right: px(96),
                  bottom: px(72),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  opacity: camNow.outP,
                }}
              >
                <span
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.mono,
                    fontSize: px(16),
                    letterSpacing: '0.22em',
                    color: EDITORIAL_V3.colors.inkSecondary,
                  }}
                >
                  01 → 02 → 03 // SECUENCIA VERIFICADA
                </span>
                <EditorialMicroDatum
                  text={props.impactDatum}
                  enterFrame={tourStarts.outro + 6}
                  align="right"
                  accentColor={accent}
                  pacing={props.pacing}
                />
              </div>
            )
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D BLUEPRINT AXIS (ZERO OVERLAP BETWEEN PNGs) */}
      <AbsoluteFill>
        {/* Travelling overhead engineering key light over active piece */}
        <div
          style={{
            position: 'absolute',
            left: px(camNow.spotX - 380),
            top: px(-220),
            width: px(760),
            height: px(1280),
            background: `conic-gradient(from 180deg at 50% 0%, transparent 156deg, rgba(255, 224, 190, 0.08) 172deg, rgba(255, 244, 232, 0.22) 180deg, rgba(255, 224, 190, 0.08) 188deg, transparent 204deg)`,
            filter: `blur(${px(22)}px)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />

        {/* Surgical 1px Dotted Blueprint Connectors & Sequence Arrows strictly in open gaps */}
        <svg
          viewBox="-400 0 2720 1080"
          style={{
            position: 'absolute',
            left: px(-400),
            top: 0,
            width: px(2720),
            height: px(1080),
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          {/* Full background horizontal datum hairline */}
          <line
            x1={slots[0].x - 260}
            y1={525}
            x2={slots[count - 1].x + 260}
            y2={525}
            stroke={EDITORIAL_V3.colors.hairlineFaint}
            strokeWidth={1}
            strokeDasharray="4 8"
          />

          {/* Sequence arrow segments sitting cleanly in the 190px open gap between pieces */}
          {slots.slice(0, -1).map((s, idx) => {
            const next = slots[idx + 1];
            const x1 = s.x + BLUEPRINT_SLOT_WIDTH * 0.56;
            const x2 = next.x - BLUEPRINT_SLOT_WIDTH * 0.56;
            const midX = (x1 + x2) / 2;
            const segP = spring({
              frame: Math.max(0, frame - (tourStarts.starts[idx] + 10)),
              fps,
              config: springs.lineDraw,
            });
            return (
              <g key={`arrow-${idx}`} opacity={0.35 + segP * 0.65}>
                <line
                  x1={x1}
                  y1={525}
                  x2={lerp(x1, x2, segP)}
                  y2={525}
                  stroke={accent}
                  strokeWidth={1.6}
                  strokeDasharray="6 6"
                />
                {/* Minimal precision vector chevron arrow */}
                <polyline
                  points={`${midX - 8},517 ${midX + 4},525 ${midX - 8},533`}
                  fill="none"
                  stroke={accent}
                  strokeWidth={1.8}
                  strokeLinecap="square"
                  opacity={segP}
                />
              </g>
            );
          })}
        </svg>

        {/* Separated Real Transparent PNG Components (0% overlap guaranteed) */}
        {props.assets.map((asset, idx) => {
          const slot = slots[idx];
          const weight = camNow.weights[idx];
          const enterP = spring({
            frame: Math.max(0, frame - idx * 5),
            fps,
            config: springs.cameraGlide,
          });
          const boxSize = BLUEPRINT_SLOT_WIDTH * asset.scale;
          const dofBlur = (1 - weight) * 9.5;
          const liftY = -weight * 18 + Math.sin(t * 1.45 + idx * 1.6) * 7;

          return (
            <React.Fragment key={asset.id}>
              {/* Precision top index tag above each separated piece */}
              <div
                style={{
                  position: 'absolute',
                  left: px(slot.x - 140),
                  top: px(slot.y - 255),
                  width: px(280),
                  textAlign: 'center',
                  opacity: enterP * (0.35 + weight * 0.65),
                  filter: dofBlur > 0.4 ? `blur(${px(dofBlur * 0.5).toFixed(1)}px)` : undefined,
                }}
              >
                <span
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.mono,
                    fontSize: px(15),
                    letterSpacing: '0.24em',
                    color: weight > 0.7 ? accent : EDITORIAL_V3.colors.inkMuted,
                  }}
                >
                  0{idx + 1} // {asset.label}
                </span>
              </div>

              {/* Ground shadow */}
              <div
                style={{
                  position: 'absolute',
                  left: px(slot.x - boxSize * 0.36),
                  top: px(slot.y + boxSize * 0.48),
                  width: px(boxSize * 0.72),
                  height: px(42),
                  borderRadius: '50%',
                  background:
                    'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.75) 0%, transparent 74%)',
                  opacity: enterP * (0.35 + weight * 0.55),
                  filter: `blur(${px(14 + dofBlur)}px)`,
                }}
              />

              {/* Hero Transparent PNG */}
              <div
                style={{
                  position: 'absolute',
                  left: px(slot.x - boxSize / 2),
                  top: px(slot.y - boxSize / 2 + liftY),
                  width: px(boxSize),
                  height: px(boxSize),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: enterP * (0.34 + weight * 0.66),
                  transform: `scale(${(0.92 + weight * 0.1).toFixed(4)}) rotateY(${(Math.sin(t * 0.65 + idx) * 4).toFixed(2)}deg)`,
                  filter: `${dofBlur > 0.2 ? `blur(${px(dofBlur).toFixed(1)}px) ` : ''}drop-shadow(0 ${px(24)}px ${px(42)}px rgba(0,0,0,0.82))`,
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
