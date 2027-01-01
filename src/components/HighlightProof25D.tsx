import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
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
  useEditorialScale,
} from '../theme/editorialV3';
import {
  CameraState25D,
  EditorialHeadline,
  EditorialMicroDatum,
  Stage25D,
} from './Stage25D';

export const HIGHLIGHT_PROOF_DURATION = 210; // 7.0s @ 30fps

export const HighlightProof25DSchema = z.object({
  ...parametricStageFields,
  moodPreset: parametricStageFields.moodPreset.default('editorial-doc'),
  layout: parametricStageFields.layout.default('center'),
  cameraStyle: parametricStageFields.cameraStyle.default('push-in'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-left'),
  accentColor: parametricStageFields.accentColor.default('#E05A3F'),
  pacing: parametricStageFields.pacing.default('editorial'),
  /** Archival / investigative source badge (e.g. "HOJA TÉCNICA // 6204-2RS") */
  sourceTag: z.string().default('REGISTRO TÉCNICO // SPEC 6204'),
  /** Document / comment header */
  documentTitle: z.string().default('ESPECIFICACIÓN DE TOLERANCIA — REV 04'),
  /** 2 to 5 authentic short lines of documentary evidence / spec / comment */
  excerptLines: z.array(z.string()).min(2).max(5),
  /** Exact substring inside one of excerptLines highlighted with organic marker stroke */
  highlightPhrase: z.string().min(2),
  /** Short 2-3 word editorial reaction (*word* in italic serif accent) */
  kickerHeadline: z.string().default('DATO *CLAVE*'),
  /** Single crisp micro technical datum */
  microDatum: z.string().max(34).optional(),
  telemetryLabel: z.string().default('SEQ 09 // HIGHLIGHT PROOF'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.06),
});

export type HighlightProof25DProps = z.infer<typeof HighlightProof25DSchema>;

export const defaultHighlightProof25DProps: HighlightProof25DProps = {
  moodPreset: 'editorial-doc',
  layout: 'center',
  cameraStyle: 'push-in',
  lightOrigin: 'top-left',
  accentColor: '#E05A3F',
  pacing: 'editorial',
  sourceTag: 'REGISTRO TÉCNICO // SPEC 6204',
  documentTitle: 'MANUAL DE TOLERANCIAS — REV 04',
  excerptLines: [
    'SECCIÓN 4.2 — CONTROL DE HOLGURA AXIAL EN CARGA CONTINUA',
    'Todo ensamble sometido a vibración requiere tolerancia máxima de 0.05mm',
    'para evitar desgaste prematuro en pista interna y pérdida de torque.',
  ],
  highlightPhrase: 'tolerancia máxima de 0.05mm',
  kickerHeadline: 'DATO *CLAVE*',
  microDatum: 'LÍMITE · 0.05MM',
  telemetryLabel: 'SEQ 09 // HIGHLIGHT PROOF',
  beamIntensity: 1.06,
};

const HP_BEATS = {
  plateIn: 4,
  markerStart: 42,
  markerEnd: 94,
  kickerIn: 118,
} as const;

export function getHighlightProofSfxCues(fps = 30): SfxCue[] {
  return [
    createSfxCue('hp-plate-focus', HP_BEATS.plateIn, fps, 'rack_focus', 0.65, 'Entrada de recorte editorial 3D'),
    createSfxCue('hp-marker-stroke', HP_BEATS.markerStart, fps, 'marker_stroke', 0.88, 'Trazado orgánico de resaltador'),
    createSfxCue('hp-kicker-lock', HP_BEATS.kickerIn, fps, 'callout_tick', 0.74, 'Remate editorial corto'),
  ];
}

export const HighlightProof25D: React.FC<HighlightProof25DProps> = (rawProps) => {
  const props = useMemo(
    () => HighlightProof25DSchema.parse(rawProps),
    [rawProps]
  );

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing, props.moodPreset);

  // Locate which line holds highlightPhrase so camera & DOF lock right onto it
  const targetLineIdx = useMemo(() => {
    const needle = props.highlightPhrase.toLowerCase();
    const idx = props.excerptLines.findIndex((line) => line.toLowerCase().includes(needle));
    return idx >= 0 ? idx : Math.min(1, props.excerptLines.length - 1);
  }, [props.excerptLines, props.highlightPhrase]);

  // Organic marker stroke progress (0 -> 1)
  const markerProg = interpolate(frame, [HP_BEATS.markerStart, HP_BEATS.markerEnd], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  // Macro camera glides right along the highlighted reading line, then eases out cleanly for kicker
  const kickerP = spring({
    frame: Math.max(0, frame - HP_BEATS.kickerIn),
    fps,
    config: springs.cameraGlide,
  });

  const panFollowX = lerp(-95, 110, markerProg);
  const camX = lerp(panFollowX, 0, kickerP * 0.72);
  const camY = lerp(24, -18, markerProg) - kickerP * 28;
  const camZoom =
    lerp(1.02, 1.24, markerProg) - kickerP * 0.14 +
    interpolate(frame, [HP_BEATS.kickerIn, HIGHLIGHT_PROOF_DURATION], [0, 0.04], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

  const cameraState: CameraState25D = {
    x: camX,
    y: camY,
    zoom: camZoom,
    rotateZ: lerp(-1.2, 0.6, markerProg) * (1 - kickerP * 0.5),
    focusDepth: 0,
  };

  const plateEnter = spring({
    frame: Math.max(0, frame - HP_BEATS.plateIn),
    fps,
    config: springs.cameraGlide,
  });

  // Subtle 3D editorial perspective tilt driven by layout
  const tiltSign = props.layout === 'right' ? -1 : 1;
  const rotY = lerp(-12 * tiltSign, 5 * tiltSign, markerProg) * (1 - kickerP * 0.4);
  const rotX = lerp(11, 5, kickerP);

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={0.38}
      particleSeed={9143}
      filterPrefix="hp25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Short Editorial Kicker & Micro Datum floating cleanly at bottom */}
          {frame >= HP_BEATS.kickerIn - 2 && (
            <div
              style={{
                position: 'absolute',
                left: px(120),
                right: px(120),
                bottom: px(76),
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                opacity: kickerP,
                transform: `translate3d(0, ${px((1 - kickerP) * 22)}px, 0)`,
              }}
            >
              <EditorialHeadline
                text={props.kickerHeadline}
                enterFrame={HP_BEATS.kickerIn}
                size={76}
                accentColor={props.accentColor}
                pacing={props.pacing}
              />
              {props.microDatum && (
                <EditorialMicroDatum
                  text={props.microDatum}
                  enterFrame={HP_BEATS.kickerIn + 8}
                  align="right"
                  accentColor={props.accentColor}
                  pacing={props.pacing}
                />
              )}
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D TRANSLUCENT DOCUMENTARY EVIDENCE PLATE */}
      <AbsoluteFill
        style={{
          perspective: `${px(1350)}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Warm tungsten backlight halo behind the tilted editorial clipping */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '48%',
            width: px(1280),
            height: px(560),
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(ellipse at 50% 50%, rgba(255, 224, 184, 0.1) 0%, ${hexToRgba(props.accentColor, 0.08)} 42%, transparent 72%)`,
            filter: `blur(${px(44)}px)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />

        {/* Tilted Translucent Vellum/Glass Clipping (NO opaque gray PowerPoint box!) */}
        <div
          style={{
            position: 'relative',
            width: px(1360),
            padding: `${px(56)}px ${px(72)}px`,
            opacity: plateEnter,
            transform: `translate3d(0, ${px((1 - plateEnter) * 34 - 28)}px, 0) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${(-1.2 * tiltSign).toFixed(2)}deg)`,
            transformStyle: 'preserve-3d',
            background:
              'linear-gradient(135deg, rgba(255, 246, 232, 0.048) 0%, rgba(255, 240, 220, 0.018) 55%, rgba(255, 246, 232, 0.035) 100%)',
            borderTop: `${Math.max(1, px(1))}px solid rgba(255, 240, 220, 0.18)`,
            borderBottom: `${Math.max(1, px(1))}px solid rgba(255, 240, 220, 0.12)`,
            boxShadow: `0 ${px(44)}px ${px(96)}px rgba(0, 0, 0, 0.72)`,
          }}
        >
          {/* Archival header line */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingBottom: px(22),
              marginBottom: px(34),
              borderBottom: `${Math.max(1, px(1))}px solid rgba(255, 240, 220, 0.12)`,
              opacity: lerp(0.8, 0.4, markerProg),
            }}
          >
            <span
              style={{
                fontFamily: EDITORIAL_V3.fonts.mono,
                fontSize: px(15),
                letterSpacing: '0.24em',
                color: props.accentColor,
                textTransform: 'uppercase',
              }}
            >
              {props.sourceTag}
            </span>
            <span
              style={{
                fontFamily: EDITORIAL_V3.fonts.mono,
                fontSize: px(13),
                letterSpacing: '0.18em',
                color: EDITORIAL_V3.colors.inkMuted,
                textTransform: 'uppercase',
              }}
            >
              {props.documentTitle}
            </span>
          </div>

          {/* Documentary Excerpt Lines with Selective Optical DOF & Organic Marker Stroke */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: px(24) }}>
            {props.excerptLines.map((line, i) => {
              const isTarget = i === targetLineIdx;
              const nonTargetBlur = isTarget ? 0 : markerProg * 3.8;
              const lineOpacity = isTarget ? 1 : lerp(0.68, 0.28, markerProg);

              if (!isTarget) {
                return (
                  <div
                    key={i}
                    style={{
                      fontFamily:
                        i === 0 ? EDITORIAL_V3.fonts.mono : EDITORIAL_V3.fonts.sans,
                      fontWeight: i === 0 ? 400 : 300,
                      fontSize: px(i === 0 ? 22 : 36),
                      letterSpacing: i === 0 ? '0.14em' : '-0.01em',
                      lineHeight: 1.38,
                      color: 'rgba(248, 242, 232, 0.85)',
                      opacity: lineOpacity,
                      filter: nonTargetBlur > 0.2 ? `blur(${px(nonTargetBlur).toFixed(1)}px)` : undefined,
                    }}
                  >
                    {line}
                  </div>
                );
              }

              // Split target line around highlightPhrase for surgical organic marker reveal
              const lowerLine = line.toLowerCase();
              const lowerNeedle = props.highlightPhrase.toLowerCase();
              const idxMatch = lowerLine.indexOf(lowerNeedle);
              const before = idxMatch >= 0 ? line.slice(0, idxMatch) : '';
              const match =
                idxMatch >= 0
                  ? line.slice(idxMatch, idxMatch + props.highlightPhrase.length)
                  : line;
              const after =
                idxMatch >= 0 ? line.slice(idxMatch + props.highlightPhrase.length) : '';

              return (
                <div
                  key={i}
                  style={{
                    fontFamily: EDITORIAL_V3.fonts.sans,
                    fontWeight: 500,
                    fontSize: px(42),
                    letterSpacing: '-0.018em',
                    lineHeight: 1.35,
                    color: '#FAF6F0',
                  }}
                >
                  <span style={{ opacity: lerp(0.9, 0.42, markerProg) }}>{before}</span>

                  {/* Organic Translucent Highlighter Marker Stroke */}
                  <span
                    style={{
                      position: 'relative',
                      display: 'inline-block',
                      padding: `0 ${px(10)}px`,
                      fontWeight: 800,
                      color: '#FFFDF9',
                    }}
                  >
                    {/* Hand-drawn organic translucent highlighter ribbon */}
                    <span
                      style={{
                        position: 'absolute',
                        left: px(-4),
                        right: px(-4),
                        top: '8%',
                        bottom: '4%',
                        borderRadius: `${px(4)}px ${px(10)}px ${px(6)}px ${px(8)}px`,
                        transformOrigin: '0% 50%',
                        transform: `scaleX(${clamp(markerProg, 0, 1).toFixed(4)}) rotate(-0.55deg)`,
                        background: `linear-gradient(92deg, ${hexToRgba(props.accentColor, 0.56)} 0%, ${hexToRgba(props.accentColor, 0.42)} 58%, ${hexToRgba(props.accentColor, 0.62)} 100%)`,
                        boxShadow: `0 0 ${px(28)}px ${hexToRgba(props.accentColor, 0.42)}`,
                        zIndex: -1,
                      }}
                    />
                    {/* Fine ink underline accent */}
                    <span
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        bottom: px(-2),
                        height: px(2.5),
                        transformOrigin: '0% 50%',
                        transform: `scaleX(${clamp(markerProg, 0, 1).toFixed(4)})`,
                        backgroundColor: props.accentColor,
                        boxShadow: `0 0 ${px(14)}px ${hexToRgba(props.accentColor, 0.75)}`,
                      }}
                    />
                    {match}
                  </span>

                  <span style={{ opacity: lerp(0.9, 0.42, markerProg) }}>{after}</span>
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </Stage25D>
  );
};
