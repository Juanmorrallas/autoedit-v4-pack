import { staticFile, useVideoConfig } from 'remotion';
import { z } from 'zod';

/**
 * AutoEdit V3/V4 — Editorial Cinematic Visual DNA + Parametric Stage Engine
 * Dark Apple Keynote / modern documentary aesthetic.
 * Zero PowerPoint cards, zero 2-line paragraphs, zero neon borders, zero static cameras.
 */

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
 * so AutoEdit V3 can dynamically vary layout, camera, lighting, accent, and pacing.
 */
export const parametricStageFields = {
  layout: StageLayoutSchema.default('left'),
  cameraStyle: CameraStyleSchema.default('whip-pan'),
  lightOrigin: LightOriginSchema.default('top-center'),
  accentColor: AccentColorSchema.default('#FF2E2E'),
  pacing: PacingSchema.default('editorial'),
} as const;

export const ParametricStageSchema = z.object(parametricStageFields);
export type ParametricStageProps = z.infer<typeof ParametricStageSchema>;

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
    /** Heavy cinema dolly with organic inertia and clean settle */
    cameraGlide: { damping: 24, stiffness: 48, mass: 1.35 },
    /** Energetic whip-pan transition with smooth braking */
    whipPan: { damping: 20, stiffness: 78, mass: 1.05 },
    /** Editorial typography reveal */
    textReveal: { damping: 22, stiffness: 118, mass: 0.9 },
    /** Surgical 1px leader-line draw */
    lineDraw: { damping: 26, stiffness: 92, mass: 1.0 },
    /** Micro-node & indicator lock-in */
    microLock: { damping: 18, stiffness: 165, mass: 0.65 },
  } satisfies SpringSuite,
  baseResolution: {
    width: 1920,
    height: 1080,
    fps: 30,
  },
} as const;

/**
 * Returns dynamically tuned spring physics for the selected editorial pacing.
 */
export function getSpringsForPacing(pacing: Pacing = 'editorial'): SpringSuite {
  if (pacing === 'snappy') {
    return {
      cameraGlide: { damping: 22, stiffness: 86, mass: 0.95 },
      whipPan: { damping: 18, stiffness: 128, mass: 0.82 },
      textReveal: { damping: 20, stiffness: 168, mass: 0.72 },
      lineDraw: { damping: 24, stiffness: 142, mass: 0.78 },
      microLock: { damping: 16, stiffness: 220, mass: 0.55 },
    };
  }
  if (pacing === 'dramatic') {
    return {
      cameraGlide: { damping: 26, stiffness: 32, mass: 1.75 },
      whipPan: { damping: 22, stiffness: 52, mass: 1.45 },
      textReveal: { damping: 24, stiffness: 76, mass: 1.25 },
      lineDraw: { damping: 28, stiffness: 62, mass: 1.3 },
      microLock: { damping: 20, stiffness: 115, mass: 0.9 },
    };
  }
  return EDITORIAL_V3.springs;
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
  | 'step_lock';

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
 * in Italic Serif Accent color (default #FF2E2E). Also supports an optional
 * fallback `accentWord` match when no asterisks are provided.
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
 * Deterministic pseudo-random generator (Mulberry32) so Remotion frames
 * are 100% reproducible across parallel workers and scrubbing.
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
