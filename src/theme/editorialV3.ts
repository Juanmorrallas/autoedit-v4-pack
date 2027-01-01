import { staticFile, useVideoConfig } from 'remotion';

/**
 * AutoEdit V3/V4 — Editorial Cinematic Visual DNA
 * Dark Apple Keynote / modern documentary aesthetic.
 * Zero PowerPoint cards, zero neon borders, zero linear motion.
 */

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
  },
  baseResolution: {
    width: 1920,
    height: 1080,
    fps: 30,
  },
} as const;

export type SfxCueKind =
  | 'whoosh_soft'
  | 'whoosh_whip'
  | 'rack_focus'
  | 'callout_tick'
  | 'impact_sub'
  | 'particle_rise'
  | 'shutter_click';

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
 * in Italic Serif Infrared Red (#FF2E2E). Also supports an optional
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
 * Resolves demo or local asset URLs safely under Vite `base: './'`,
 * GitHub Pages subpaths, Cloudflare Pages, and Remotion Studio.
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
