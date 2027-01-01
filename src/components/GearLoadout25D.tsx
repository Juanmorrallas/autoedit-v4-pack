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

export const GEAR_LOADOUT_DURATION = 270; // 9.0s @ 30fps

export const GearLoadoutItemSchema = z.object({
  id: z.string(),
  /** Transparent PNG asset URL */
  assetUrl: z.string().min(1),
  /** Short item name (1-3 words max, Apple Keynote rule) */
  name: z.string().max(32),
  /** Single crisp technical datum (e.g. "1,800 LM", "1–5 NM", "T1.5") */
  stat: z.string().max(28),
});

export type GearLoadoutItem = z.infer<typeof GearLoadoutItemSchema>;

export const GearLoadout25DSchema = z.object({
  ...parametricStageFields,
  layout: parametricStageFields.layout.default('diagonal'),
  lightOrigin: parametricStageFields.lightOrigin.default('top-center'),
  /** Flip spatial progression order right-to-left */
  mirror: z.boolean().default(false),
  /** Uppercase micro-label for kit header */
  categoryLabel: z.string().default('EQUIPO DE CAMPO // 03 PIEZAS'),
  /** Short editorial title (*word* in italic serif accent) */
  headline: z.string().default('KIT *ESENCIAL*'),
  /** 2 to 4 transparent PNG items displayed in 2.5D spatial depth */
  items: z.array(GearLoadoutItemSchema).min(2).max(4),
  /** Corner telemetry string */
  telemetryLabel: z.string().default('SEQ 03 // GEAR LOADOUT 2.5D'),
  beamIntensity: z.number().min(0.2).max(1.5).default(1.0),
});

export type GearLoadout25DProps = z.infer<typeof GearLoadout25DSchema>;

export const defaultGearLoadout25DProps: GearLoadout25DProps = {
  moodPreset: 'industrial-tech',
  layout: 'diagonal',
  cameraStyle: 'orbit-drift',
  lightOrigin: 'top-right',
  accentColor: '#FF2E2E',
  pacing: 'editorial',
  mirror: false,
  categoryLabel: 'EQUIPO DE CAMPO // 03 PIEZAS',
  headline: 'KIT *ESENCIAL*',
  telemetryLabel: 'SEQ 03 // GEAR LOADOUT 2.5D',
  beamIntensity: 1.0,
  items: [
    {
      id: 'flashlight',
      assetUrl: './demo/field-flashlight.png',
      name: 'LINTERNA *CNC*',
      stat: '1,800 LM · IP68',
    },
    {
      id: 'torque-driver',
      assetUrl: './demo/torque-driver.png',
      name: 'TORQUÍMETRO *PRO*',
      stat: '1.0 – 5.0 NM',
    },
    {
      id: 'lens-35mm',
      assetUrl: './demo/camera-lens.png',
      name: 'ÓPTICA *35MM*',
      stat: 'T1.5 · CINE',
    },
  ],
};

function getTourTimings(count: number) {
  const introEnd = 34;
  const outroStart = 224;
  const span = Math.floor((outroStart - introEnd) / count);
  const starts = Array.from({ length: count }, (_, i) => introEnd + i * span);
  return { introEnd, outroStart, span, starts };
}

export function getGearLoadoutSfxCues(
  itemCount = 3,
  fps = 30
): SfxCue[] {
  const { starts, outroStart } = getTourTimings(clamp(itemCount, 2, 4));
  const cues: SfxCue[] = [
    createSfxCue('gl-intro-focus', 4, fps, 'rack_focus', 0.6, 'Plano general de vitrina 2.5D'),
  ];
  starts.forEach((startFrame, i) => {
    cues.push(
      createSfxCue(
        `gl-spot-${i + 1}`,
        startFrame,
        fps,
        'spotlight_shift',
        0.84,
        `Foco y haz de luz en pieza 0${i + 1}`
      )
    );
    cues.push(
      createSfxCue(
        `gl-tick-${i + 1}`,
        startFrame + 10,
        fps,
        'callout_tick',
        0.7,
        `Revelado dato pieza 0${i + 1}`
      )
    );
  });
  cues.push(
    createSfxCue('gl-outro-wide', outroStart, fps, 'whoosh_soft', 0.72, 'Retiro panorámico de kit completo')
  );
  return cues;
}

interface SpatialSlot {
  x: number;
  y: number;
  zDepth: number; // -1 (deep back) .. +1 (front)
  baseScale: number;
  tiltDeg: number;
}

/**
 * Computes 2.5D non-flat spatial staging coordinates (arc or diagonal staircase)
 * according to `layout` and `mirror`.
 */
function computeSpatialSlots(
  count: number,
  layout: GearLoadout25DProps['layout'],
  mirror: boolean
): SpatialSlot[] {
  return Array.from({ length: count }, (_, idx) => {
    const u = count === 1 ? 0.5 : idx / (count - 1); // 0 .. 1
    const uDir = mirror || layout === 'right' ? 1 - u : u;
    const centered = uDir - 0.5; // -0.5 .. +0.5

    if (layout === 'center' || layout === 'split') {
      // 2.5D concave showcase arc (center closer, outer items deeper in bokeh)
      const angle = centered * 1.15;
      const x = 960 + Math.sin(angle) * (count === 4 ? 760 : 620);
      const depthCurve = Math.cos(angle); // 1 at center, ~0.83 at edges
      const y = 555 + (1 - depthCurve) * 145;
      const zDepth = (depthCurve - 0.85) * 3.2;
      return {
        x,
        y,
        zDepth,
        baseScale: 0.84 + depthCurve * 0.16,
        tiltDeg: -centered * 10,
      };
    }

    // Default 'diagonal' / 'left' / 'right': 2.5D spatial staircase across X, Y, and Z
    const spreadX = count === 2 ? 430 : count === 3 ? 520 : 580;
    const x = 960 + centered * spreadX * 2;
    const y = 635 - uDir * 170 + Math.sin(u * Math.PI) * -28;
    const zDepth = lerp(0.55, -0.55, uDir);
    return {
      x,
      y,
      zDepth,
      baseScale: lerp(1.04, 0.86, uDir),
      tiltDeg: lerp(-5, 5, uDir),
    };
  });
}

function evalLoadoutCamera(
  f: number,
  fps: number,
  slots: SpatialSlot[],
  props: GearLoadout25DProps
): {
  x: number;
  y: number;
  zoom: number;
  rotateZ: number;
  spotX: number;
  spotY: number;
  activeWeight: number[];
} {
  const springs = getSpringsForPacing(props.pacing);
  const { starts, outroStart } = getTourTimings(slots.length);
  const moveSpring = props.cameraStyle === 'whip-pan' ? springs.whipPan : springs.cameraGlide;

  let camX = 0;
  let camY = 10;
  let zoom = interpolate(f, [0, starts[0]], [0.92, 0.99], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  let rotateZ = -0.4;
  let spotX = 960;
  let spotY = 540;

  const focusProgresses = starts.map((s) =>
    spring({ frame: Math.max(0, f - s), fps, config: moveSpring })
  );
  const outroP = spring({
    frame: Math.max(0, f - outroStart),
    fps,
    config: springs.cameraGlide,
  });

  for (let i = 0; i < slots.length; i++) {
    const p = focusProgresses[i];
    const slot = slots[i];
    // Push in toward active item, leaving clean lower/side breathing room for short title + stat
    const targetZoom = 1.32;
    const targetCamX = (slot.x - 960) * targetZoom * 0.72;
    const targetCamY = (slot.y - 515) * targetZoom * 0.68;

    camX = lerp(camX, targetCamX, p);
    camY = lerp(camY, targetCamY, p);
    zoom = lerp(zoom, targetZoom + 0.04 * clamp((f - starts[i]) / 60, 0, 1), p);
    rotateZ = lerp(rotateZ, slot.tiltDeg * 0.14, p);
    spotX = lerp(spotX, slot.x, p);
    spotY = lerp(spotY, slot.y, p);
  }

  // Pullback to full wide kit showcase on outro
  camX = lerp(camX, 0, outroP);
  camY = lerp(camY, -8, outroP);
  zoom = lerp(zoom, 0.95 - 0.03 * clamp((f - outroStart) / 46, 0, 1), outroP);
  rotateZ = lerp(rotateZ, 0, outroP);
  spotX = lerp(spotX, 960, outroP);
  spotY = lerp(spotY, 540, outroP);

  // Per-item focus weight (0 = bokeh background, 1 = crisp illuminated hero)
  const activeWeight = slots.map((_, i) => {
    const entered = focusProgresses[i];
    const leftByNext = i < slots.length - 1 ? focusProgresses[i + 1] : outroP;
    const isIntro = 1 - focusProgresses[0];
    const tourFocus = clamp(entered - leftByNext, 0, 1);
    return clamp(tourFocus + isIntro * 0.78 + outroP * 0.95, 0, 1);
  });

  return { x: camX, y: camY, zoom, rotateZ, spotX, spotY, activeWeight };
}

export const GearLoadout25D: React.FC<GearLoadout25DProps> = (rawProps) => {
  const props = useMemo(() => GearLoadout25DSchema.parse(rawProps), [rawProps]);

  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { px } = useEditorialScale();
  const springs = getSpringsForPacing(props.pacing);

  const slots = useMemo(
    () => computeSpatialSlots(props.items.length, props.layout, props.mirror),
    [props.items.length, props.layout, props.mirror]
  );

  const { starts, outroStart } = useMemo(
    () => getTourTimings(props.items.length),
    [props.items.length]
  );

  const camNow = evalLoadoutCamera(frame, fps, slots, props);
  const camPrev = evalLoadoutCamera(Math.max(0, frame - 1), fps, slots, props);

  const cameraState: CameraState25D = {
    x: camNow.x,
    y: camNow.y,
    zoom: camNow.zoom,
    rotateZ: camNow.rotateZ,
    velocityX: camNow.x - camPrev.x,
    velocityY: camNow.y - camPrev.y,
    focusDepth: 0,
  };

  const t = frame / fps;
  const introOut = interpolate(frame, [starts[0] - 8, starts[0] + 6], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const outroIn = spring({
    frame: Math.max(0, frame - outroStart - 6),
    fps,
    config: springs.textReveal,
  });

  // Determine which item's short HUD label is currently active
  const activeIdx = useMemo(() => {
    if (frame < starts[0] - 2 || frame >= outroStart - 4) return -1;
    let found = 0;
    for (let i = 0; i < starts.length; i++) {
      if (frame >= starts[i] - 2) found = i;
    }
    return found;
  }, [frame, starts, outroStart]);

  const itemW = props.items.length === 4 ? 420 : 480;
  const itemH = props.items.length === 4 ? 360 : 410;

  return (
    <Stage25D
      camera={cameraState}
      moodPreset={props.moodPreset}
      telemetryLabel={props.telemetryLabel}
      beamIntensity={props.beamIntensity * 0.8}
      lightOrigin={props.lightOrigin}
      accentColor={props.accentColor}
      cameraStyle={props.cameraStyle}
      redAtmosphere={0.32}
      particleSeed={6301}
      filterPrefix="gl25d"
      hudOverlay={
        <AbsoluteFill>
          {/* Intro Establishing Header (ZERO boxes, ZERO paragraphs) */}
          {introOut > 0.01 && (
            <div
              style={{
                position: 'absolute',
                top: px(84),
                left: 0,
                right: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                opacity: introOut,
                transform: `translate3d(0, ${px((1 - introOut) * -20)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.categoryLabel}
                enterFrame={4}
                align="center"
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(14) }}
              />
              <EditorialHeadline
                text={props.headline}
                enterFrame={8}
                size={76}
                align="center"
                accentColor={props.accentColor}
                pacing={props.pacing}
              />
            </div>
          )}

          {/* Active Item Short Apple-Keynote Lower-Third (Name + Single Stat ONLY) */}
          {activeIdx >= 0 && (() => {
            const item = props.items[activeIdx];
            const startF = starts[activeIdx];
            const endF = activeIdx < starts.length - 1 ? starts[activeIdx + 1] - 4 : outroStart - 4;

            const inP = spring({
              frame: Math.max(0, frame - (startF + 6)),
              fps,
              config: springs.textReveal,
            });
            const outP = interpolate(frame, [endF - 6, endF + 2], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const vis = inP * outP;
            if (vis <= 0.01) return null;

            return (
              <div
                key={item.id}
                style={{
                  position: 'absolute',
                  bottom: px(84),
                  left: px(108),
                  right: px(108),
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'space-between',
                  opacity: vis,
                }}
              >
                <div>
                  <EditorialMicroLabel
                    text={`0${activeIdx + 1} / 0${props.items.length}`}
                    enterFrame={startF + 6}
                    accentColor={props.accentColor}
                    pacing={props.pacing}
                    style={{ marginBottom: px(10) }}
                  />
                  <EditorialHeadline
                    text={item.name}
                    enterFrame={startF + 8}
                    size={64}
                    accentColor={props.accentColor}
                    pacing={props.pacing}
                    maxWidth={980}
                  />
                </div>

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
                      width: px(120 * inP),
                      height: Math.max(1, px(1)),
                      background: `linear-gradient(90deg, transparent, ${props.accentColor})`,
                    }}
                  />
                  <EditorialMicroDatum
                    text={item.stat}
                    enterFrame={startF + 11}
                    align="right"
                    accentColor={props.accentColor}
                    pacing={props.pacing}
                  />
                </div>
              </div>
            );
          })()}

          {/* Outro Complete Kit Signature */}
          {frame >= outroStart && (
            <div
              style={{
                position: 'absolute',
                top: px(76),
                left: 0,
                right: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                opacity: outroIn,
                transform: `translate3d(0, ${px((1 - outroIn) * -18)}px, 0)`,
              }}
            >
              <EditorialMicroLabel
                text={props.categoryLabel}
                enterFrame={outroStart + 4}
                align="center"
                accentColor={props.accentColor}
                pacing={props.pacing}
                style={{ marginBottom: px(10) }}
              />
              <EditorialHeadline
                text={props.headline}
                enterFrame={outroStart + 8}
                size={62}
                align="center"
                accentColor={props.accentColor}
                pacing={props.pacing}
              />
            </div>
          )}
        </AbsoluteFill>
      }
    >
      {/* WORLD SPACE 2.5D LAYER: Travelling Directional Spotlight + Depth-Staggered PNGs */}
      <AbsoluteFill>
        {/* Directed Travelling Spotlight Beam following the active item */}
        <div
          style={{
            position: 'absolute',
            left: px(camNow.spotX - 420),
            top: px(-240),
            width: px(840),
            height: px(1320),
            background: `conic-gradient(from 180deg at 50% 0%, transparent 156deg, rgba(215, 232, 255, 0.08) 172deg, rgba(240, 246, 255, 0.22) 180deg, rgba(215, 232, 255, 0.08) 188deg, transparent 204deg)`,
            filter: `blur(${px(22)}px)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />

        {/* Specular target pool right behind active object */}
        <div
          style={{
            position: 'absolute',
            left: px(camNow.spotX - 310),
            top: px(camNow.spotY - 260),
            width: px(620),
            height: px(520),
            borderRadius: '50%',
            background: `radial-gradient(ellipse at 50% 50%, rgba(220, 236, 255, 0.14) 0%, ${hexToRgba(props.accentColor, 0.09)} 45%, transparent 72%)`,
            filter: `blur(${px(34)}px)`,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />

        {/* Subtle 1px Spatial Spine connecting the loadout in 2.5D */}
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
          <polyline
            points={slots.map((s) => `${s.x.toFixed(1)},${(s.y + 185).toFixed(1)}`).join(' ')}
            fill="none"
            stroke={EDITORIAL_V3.colors.hairlineFaint}
            strokeWidth={1}
            strokeDasharray="4 6"
          />
        </svg>

        {/* Staggered 2.5D Transparent PNG Gear Items */}
        {props.items.map((item, idx) => {
          const slot = slots[idx];
          const weight = camNow.activeWeight[idx];
          const enterP = spring({
            frame: Math.max(0, frame - idx * 5),
            fps,
            config: springs.cameraGlide,
          });

          const floatY = Math.sin(t * 1.4 + idx * 1.7) * 8;
          // Active item lifts forward in Z and sharpens; inactive items recede into soft optical bokeh
          const dofBlur = (1 - weight) * 11.5;
          const focusLiftY = -weight * 26;
          const itemScale = slot.baseScale * (0.9 + weight * 0.16) * (0.88 + enterP * 0.12);
          const itemOpacity = enterP * (0.26 + weight * 0.74);

          return (
            <React.Fragment key={item.id}>
              {/* Ground shadow under each object */}
              <div
                style={{
                  position: 'absolute',
                  left: px(slot.x - itemW * 0.34),
                  top: px(slot.y + itemH * 0.48),
                  width: px(itemW * 0.68),
                  height: px(46),
                  borderRadius: '50%',
                  background:
                    'radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0.72) 0%, transparent 74%)',
                  opacity: itemOpacity * 0.85,
                  filter: `blur(${px(14 + dofBlur)}px)`,
                }}
              />

              {/* Floating Hero PNG */}
              <div
                style={{
                  position: 'absolute',
                  left: px(slot.x - itemW / 2),
                  top: px(slot.y - itemH / 2 + floatY + focusLiftY),
                  width: px(itemW),
                  height: px(itemH),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: itemOpacity,
                  zIndex: Math.round(weight * 20 + (10 - idx)),
                  transform: `scale(${itemScale.toFixed(4)}) rotateY(${(slot.tiltDeg + Math.sin(t * 0.7 + idx) * 3.2).toFixed(2)}deg)`,
                  filter: `${dofBlur > 0.2 ? `blur(${px(dofBlur).toFixed(2)}px) ` : ''}drop-shadow(0 ${px(24)}px ${px(42)}px rgba(0,0,0,0.8))`,
                }}
              >
                <Img
                  src={resolveAssetUrl(item.assetUrl)}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>

              {/* Tiny floor index marker visible on wide establishing / outro */}
              {frame >= outroStart + 6 && (
                <div
                  style={{
                    position: 'absolute',
                    left: px(slot.x - 130),
                    top: px(slot.y + itemH * 0.56),
                    width: px(260),
                    textAlign: 'center',
                    opacity: outroIn * 0.85,
                  }}
                >
                  <div
                    style={{
                      fontFamily: EDITORIAL_V3.fonts.mono,
                      fontSize: px(14),
                      letterSpacing: '0.18em',
                      color: props.accentColor,
                    }}
                  >
                    {item.stat}
                  </div>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </AbsoluteFill>
    </Stage25D>
  );
};
