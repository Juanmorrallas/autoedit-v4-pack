import { staticFile, useVideoConfig } from 'remotion';
import { z } from 'zod';

/**
 * AutoEdit V4.5 — Editorial Cinematic Visual DNA + Dynamic Atmosphere Engine
 * Supports 4 interchangeable cinematic atmospheres (`moodPreset`), parametric camera/layout/lighting,
 * mixed Apple Keynote typography, and zero-PowerPoint restraint.
 */

export const MoodPresetSchema = z.enum([
  'industrial-tech',
  'outdoor-field',
  'high-energy',
  'editorial-doc',
]);
export type MoodPreset = z.infer<typeof MoodPresetSchema>;

export const StageLayoutSchema = z.enum([
  'left',
  'right',
  'center',
  'diagonal',
  'split',
]);
export type StageLayout = z.infer<typeof StageLayoutSchema>;

export const CameraStyleSchema = z.enum([
  'push-in',
  'whip-pan',
  'orbit-drift',
  'vertical-glide',
]);
export type CameraStyle = z.infer<typeof CameraStyleSchema>;

export const LightOriginSchema = z.enum([
  'top-center',
  'top-left',
  'top-right',
  'rim-back',
]);
export type LightOrigin = z.infer<typeof LightOriginSchema>;

export const PacingSchema = z.enum(['snappy', 'editorial', 'dramatic']);
export type Pacing = z.infer<typeof PacingSchema>;

export const AccentColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Use a 6-digit hex color like #FF2E2E')
  .default('#FF2E2E');

/**
 * Reusable parametric stage fields spread into every 2.5D scene Zod schema
 * so AutoEdit V3/V4 can dynamically vary atmosphere, layout, camera, lighting, accent, and pacing.
 */
export const parametricStageFields = {
  moodPreset: MoodPresetSchema.default('industrial-tech'),
  layout: StageLayoutSchema.default('left'),
  cameraStyle: CameraStyleSchema.default('whip-pan'),
  lightOrigin: LightOriginSchema.default('top-center'),
  accentColor: AccentColorSchema.default('#FF2E2E'),
  pacing: PacingSchema.default('editorial'),
} as const;

export const ParametricStageSchema = z.object(parametricStageFields);
export type ParametricStageProps = z.infer<typeof ParametricStageSchema>;

export interface MoodThemeConfig {
  id: MoodPreset;
  bgDeep: string;
  bgMid: string;
  bgSpot: string;
  horizonTint: string;
  defaultAccent: string;
  beamCore: string;
  beamMid: string;
  beamOuter: string;
  innerShaftCore: string;
  innerShaftMid: string;
  floorSpill: string;
  particleLight: string;
  particleScale: number;
  particleDriftMult: number;
  vignetteEdgeAlpha: number;
  grainOpacity: number;
  halationWarm: string;
  springStiffnessMult: number;
  springMassMult: number;
}

export const MOOD_PRESETS: Record<MoodPreset, MoodThemeConfig> = {
  'industrial-tech': {
    id: 'industrial-tech',
    bgDeep: '#07090C',
    bgMid: '#0A0E14',
    bgSpot: '#101722',
    horizonTint: 'rgba(16, 23, 33, 0.42)',
    defaultAccent: '#FF2E2E',
    beamCore: 'rgba(226, 238, 255, 0.13)',
    beamMid: 'rgba(176, 204, 240, 0.07)',
    beamOuter: 'rgba(130, 165, 210, 0.03)',
    innerShaftCore: 'rgba(235, 244, 255, 0.16)',
    innerShaftMid: 'rgba(185, 212, 248, 0.055)',
    floorSpill: 'rgba(190, 215, 245, 0.08)',
    particleLight: 'rgba(225, 236, 250, 0.95)',
    particleScale: 1.0,
    particleDriftMult: 1.0,
    vignetteEdgeAlpha: 0.78,
    grainOpacity: 0.048,
    halationWarm: 'rgba(255, 240, 234, 0.032)',
    springStiffnessMult: 1.0,
    springMassMult: 1.0,
  },
  'outdoor-field': {
    id: 'outdoor-field',
    bgDeep: '#091315',
    bgMid: '#0C1A1D',
    bgSpot: '#152B2E',
    horizonTint: 'rgba(18, 38, 40, 0.48)',
    defaultAccent: '#F59E0B',
    beamCore: 'rgba(255, 224, 164, 0.16)',
    beamMid: 'rgba(245, 186, 98, 0.085)',
    beamOuter: 'rgba(180, 152, 96, 0.035)',
    innerShaftCore: 'rgba(255, 236, 194, 0.19)',
    innerShaftMid: 'rgba(245, 190, 108, 0.075)',
    floorSpill: 'rgba(235, 194, 126, 0.1)',
    particleLight: 'rgba(255, 236, 198, 0.92)',
    particleScale: 1.25,
    particleDriftMult: 1.25,
    vignetteEdgeAlpha: 0.74,
    grainOpacity: 0.044,
    halationWarm: 'rgba(255, 218, 150, 0.052)',
    springStiffnessMult: 0.94,
    springMassMult: 1.06,
  },
  'high-energy': {
    id: 'high-energy',
    bgDeep: '#050608',
    bgMid: '#090B0F',
    bgSpot: '#141822',
    horizonTint: 'rgba(18, 22, 32, 0.46)',
    defaultAccent: '#FF2E2E',
    beamCore: 'rgba(246, 250, 255, 0.18)',
    beamMid: 'rgba(202, 220, 248, 0.09)',
    beamOuter: 'rgba(145, 175, 225, 0.035)',
    innerShaftCore: 'rgba(255, 255, 255, 0.21)',
    innerShaftMid: 'rgba(210, 228, 255, 0.08)',
    floorSpill: 'rgba(215, 230, 255, 0.1)',
    particleLight: 'rgba(240, 246, 255, 0.96)',
    particleScale: 0.92,
    particleDriftMult: 1.45,
    vignetteEdgeAlpha: 0.88,
    grainOpacity: 0.056,
    halationWarm: 'rgba(255, 232, 228, 0.045)',
    springStiffnessMult: 1.22,
    springMassMult: 0.86,
  },
  'editorial-doc': {
    id: 'editorial-doc',
    bgDeep: '#0E0C0A',
    bgMid: '#15120F',
    bgSpot: '#221C16',
    horizonTint: 'rgba(34, 26, 20, 0.48)',
    defaultAccent: '#E05A3F',
    beamCore: 'rgba(255, 232, 202, 0.14)',
    beamMid: 'rgba(228, 192, 150, 0.075)',
    beamOuter: 'rgba(176, 140, 102, 0.032)',
    innerShaftCore: 'rgba(255, 238, 212, 0.17)',
    innerShaftMid: 'rgba(224, 186, 142, 0.065)',
    floorSpill: 'rgba(220, 186, 148, 0.09)',
    particleLight: 'rgba(255, 238, 216, 0.88)',
    particleScale: 1.05,
    particleDriftMult: 0.85,
    vignetteEdgeAlpha: 0.82,
    grainOpacity: 0.072,
    halationWarm: 'rgba(255, 220, 182, 0.055)',
    springStiffnessMult: 0.92,
    springMassMult: 1.1,
  },
};

export function getMoodTheme(moodPreset: MoodPreset = 'industrial-tech'): MoodThemeConfig {
  return MOOD_PRESETS[moodPreset] ?? MOOD_PRESETS['industrial-tech'];
}

export interface SpringPreset {
  damping: number;
  stiffness: number;
  mass: number;
}

export interface SpringSuite {
  cameraGlide: SpringPreset;
  whipPan: SpringPreset;
  textReveal: SpringPreset;
  lineDraw: SpringPreset;
  microLock: SpringPreset;
}

export const EDITORIAL_V3 = {
  colors: {
    bgDeep: '#07090C',
    bgMid: '#0A0E14',
    bgEdge: '#0E131A',
    inkPrimary: '#F5F7FA',
    inkSecondary: 'rgba(245, 247, 250, 0.74)',
    inkMuted: 'rgba(245, 247, 250, 0.46)',
    inkSubtle: 'rgba(245, 247, 250, 0.22)',
    accentRed: '#FF2E2E',
    accentRedSoft: 'rgba(255, 46, 46, 0.18)',
    accentRedGlow: 'rgba(255, 46, 46, 0.44)',
    beamCore: 'rgba(226, 238, 255, 0.13)',
    beamMid: 'rgba(176, 204, 240, 0.07)',
    beamOuter: 'rgba(130, 165, 210, 0.03)',
    hairline: 'rgba(245, 247, 250, 0.42)',
    hairlineFaint: 'rgba(245, 247, 250, 0.14)',
    nodeCore: '#F5F7FA',
  },
  fonts: {
    sans: "'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', sans-serif",
    serifItalic: "'Instrument Serif', 'Playfair Display', 'Times New Roman', Georgia, serif",
    mono: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace",
  },
  springs: {
    cameraGlide: { damping: 24, stiffness: 48, mass: 1.35 },
    whipPan: { damping: 20, stiffness: 78, mass: 1.05 },
    textReveal: { damping: 22, stiffness: 118, mass: 0.9 },
    lineDraw: { damping: 26, stiffness: 92, mass: 1.0 },
    microLock: { damping: 18, stiffness: 165, mass: 0.65 },
  } satisfies SpringSuite,
  baseResolution: {
    width: 1920,
    height: 1080,
    fps: 30,
  },
} as const;

/**
 * Returns dynamically tuned spring physics for the selected editorial pacing
 * and optional `moodPreset` (e.g. 'high-energy' tightens & accelerates springs).
 */
export function getSpringsForPacing(
  pacing: Pacing = 'editorial',
  moodPreset: MoodPreset = 'industrial-tech'
): SpringSuite {
  const base: SpringSuite =
    pacing === 'snappy'
      ? {
          cameraGlide: { damping: 22, stiffness: 86, mass: 0.95 },
          whipPan: { damping: 18, stiffness: 128, mass: 0.82 },
          textReveal: { damping: 20, stiffness: 168, mass: 0.72 },
          lineDraw: { damping: 24, stiffness: 142, mass: 0.78 },
          microLock: { damping: 16, stiffness: 220, mass: 0.55 },
        }
      : pacing === 'dramatic'
        ? {
            cameraGlide: { damping: 26, stiffness: 32, mass: 1.75 },
            whipPan: { damping: 22, stiffness: 52, mass: 1.45 },
            textReveal: { damping: 24, stiffness: 76, mass: 1.25 },
            lineDraw: { damping: 28, stiffness: 62, mass: 1.3 },
            microLock: { damping: 20, stiffness: 115, mass: 0.9 },
          }
        : EDITORIAL_V3.springs;

  const mood = getMoodTheme(moodPreset);
  if (mood.springStiffnessMult === 1 && mood.springMassMult === 1) {
    return base;
  }

  const tune = (s: SpringPreset): SpringPreset => ({
    damping: s.damping,
    stiffness: Math.round(s.stiffness * mood.springStiffnessMult),
    mass: Number((s.mass * mood.springMassMult).toFixed(2)),
  });

  return {
    cameraGlide: tune(base.cameraGlide),
    whipPan: tune(base.whipPan),
    textReveal: tune(base.textReveal),
    lineDraw: tune(base.lineDraw),
    microLock: tune(base.microLock),
  };
}

/**
 * Converts a 6-digit hex color to an rgba() string safely for glows, halation, and beams.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || EDITORIAL_V3.colors.accentRed).replace('#', '').trim();
  const valid = /^[0-9A-Fa-f]{6}$/.test(clean) ? clean : 'FF2E2E';
  const r = parseInt(valid.slice(0, 2), 16);
  const g = parseInt(valid.slice(2, 4), 16);
  const b = parseInt(valid.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(4)})`;
}

/**
 * Computes subtle continuous organic camera motion tailored to the chosen `cameraStyle`,
 * guaranteeing the frame is never static.
 */
export function getCameraStyleDrift(
  cameraStyle: CameraStyle,
  tSec: number,
  durationSec: number
): { dx: number; dy: number; dZoom: number; dRot: number } {
  const norm = durationSec > 0 ? clamp(tSec / durationSec, 0, 1) : 0;
  switch (cameraStyle) {
    case 'push-in':
      return {
        dx: Math.sin(tSec * 0.42) * 3.5,
        dy: Math.cos(tSec * 0.36) * 2.5,
        dZoom: norm * 0.095,
        dRot: Math.sin(tSec * 0.25) * 0.18,
      };
    case 'orbit-drift':
      return {
        dx: Math.sin(tSec * 0.58) * 18,
        dy: Math.cos(tSec * 0.48) * 11,
        dZoom: Math.sin(norm * Math.PI) * 0.045,
        dRot: Math.sin(tSec * 0.44) * 0.75,
      };
    case 'vertical-glide':
      return {
        dx: Math.sin(tSec * 0.45) * 4,
        dy: lerp(18, -18, norm),
        dZoom: norm * 0.05,
        dRot: Math.cos(tSec * 0.35) * 0.25,
      };
    case 'whip-pan':
    default:
      return {
        dx: Math.sin(tSec * 0.65) * 4.5 + Math.cos(tSec * 1.15) * 2.0,
        dy: Math.cos(tSec * 0.52) * 3.5 + Math.sin(tSec * 0.92) * 1.5,
        dZoom: Math.sin(tSec * 0.42) * 0.008,
        dRot: Math.sin(tSec * 0.38) * 0.24,
      };
  }
}

export type SfxCueKind =
  | 'whoosh_soft'
  | 'whoosh_whip'
  | 'rack_focus'
  | 'callout_tick'
  | 'impact_sub'
  | 'particle_rise'
  | 'shutter_click'
  | 'spotlight_shift'
  | 'stat_roll'
  | 'light_sweep'
  | 'step_lock'
  | 'metal_snap'
  | 'marker_stroke'
  | 'fail_buzz'
  | 'success_chime'
  | 'route_ping';

export interface SfxCue {
  id: string;
  frame: number;
  timeSec: number;
  kind: SfxCueKind;
  intensity: number;
  label: string;
}

export function createSfxCue(
  id: string,
  frame: number,
  fps: number,
  kind: SfxCueKind,
  intensity: number,
  label: string
): SfxCue {
  return {
    id,
    frame: Math.round(frame),
    timeSec: Number((frame / fps).toFixed(3)),
    kind,
    intensity: Math.max(0, Math.min(1, intensity)),
    label,
  };
}

/**
 * Returns responsive scale factor relative to base 1920x1080 canvas.
 * Ensures pixel-exact scaling across 720p mobile preview, 1080p HD, and 4K UHD exports.
 */
export function useEditorialScale(): {
  scale: number;
  width: number;
  height: number;
  fps: number;
  px: (base1080Value: number) => number;
} {
  const { width, height, fps } = useVideoConfig();
  const scale = Math.min(width / 1920, height / 1080);
  return {
    scale,
    width,
    height,
    fps,
    px: (val: number) => val * scale,
  };
}

export interface HeadlineSegment {
  text: string;
  isAccent: boolean;
}

/**
 * Parses editorial headlines where words wrapped in *asterisks* render
 * in Italic Serif Accent color. Also supports an optional fallback `accentWord`.
 */
export function parseMixedHeadline(
  rawText: string,
  accentWord?: string
): HeadlineSegment[] {
  if (!rawText) return [];

  if (rawText.includes('*')) {
    const parts = rawText.split(/(\*[^*]+\*)/g).filter(Boolean);
    return parts.map((part) => {
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return { text: part.slice(1, -1), isAccent: true };
      }
      return { text: part, isAccent: false };
    });
  }

  if (accentWord && accentWord.trim().length > 0) {
    const escaped = accentWord.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = rawText.split(regex).filter(Boolean);
    return parts.map((part) => ({
      text: part,
      isAccent: part.toLowerCase() === accentWord.trim().toLowerCase(),
    }));
  }

  return [{ text: rawText, isAccent: false }];
}

/**
 * Deterministic pseudo-random generator (Mulberry32) for flicker-free Remotion frames.
 */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Resolves demo or local asset URLs safely under Remotion staticFile(),
 * Vite `base: './'`, GitHub Pages subpaths, and Cloudflare Pages.
 */
export function resolveAssetUrl(url: string): string {
  if (!url) return url;
  if (/^(https?:|data:|blob:|\/)/i.test(url)) {
    return url;
  }
  const clean = url.replace(/^\.\//, '');
  if (
    typeof window !== 'undefined' &&
    typeof (window as unknown as { remotion_staticBase?: string })
      .remotion_staticBase === 'string'
  ) {
    return staticFile(clean);
  }
  return url;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
