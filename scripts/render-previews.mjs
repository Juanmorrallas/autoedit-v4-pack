import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

/**
 * Renders lightweight iOS Safari-compatible MP4 previews (1280x720, 30fps,
 * H.264 Main yuv420p, +faststart, no audio) into public/videos/.
 *
 * Overlay compositions (14-19) keep 100% transparent backgrounds in Root.tsx defaults
 * for ProRes 4444 alpha exports in DaVinci Resolve; preview backdrops are injected
 * ONLY here via `inputProps` for mobile web review.
 */
const PREVIEW_SCENES = [
  { compositionId: 'AnatomyBreakdown25D', outputName: '01_AnatomyBreakdown25D_v4.mp4' },
  { compositionId: 'CauseEffectFlow25D', outputName: '02_CauseEffectFlow25D_v4.mp4' },
  { compositionId: 'GearLoadout25D', outputName: '03_GearLoadout25D_v4.mp4' },
  { compositionId: 'BigStatImpact25D', outputName: '04_BigStatImpact25D_v4.mp4' },
  { compositionId: 'TimePassage25D', outputName: '05_TimePassage25D_v4.mp4' },
  { compositionId: 'MultiStepPlan25D', outputName: '06_MultiStepPlan25D_v4.mp4' },
  { compositionId: 'ActionMechanism25D', outputName: '07_ActionMechanism25D_v4.mp4' },
  { compositionId: 'SplitCompare25D', outputName: '08_SplitCompare25D_v4.mp4' },
  { compositionId: 'HighlightProof25D', outputName: '09_HighlightProof25D_v4.mp4' },
  { compositionId: 'ChallengeProgress25D', outputName: '10_ChallengeProgress25D_v4.mp4' },
  { compositionId: 'RouteMap25D', outputName: '11_RouteMap25D_v4.mp4' },
  { compositionId: 'ChapterReveal25D', outputName: '12_ChapterReveal25D_v4.mp4' },
  { compositionId: 'ThemeShowcase25D', outputName: '13_ThemeEnvironments_v4.mp4' },
  {
    compositionId: 'CameraLocStampOverlay',
    outputName: '14_Overlay_CameraLocStamp_v4.mp4',
    inputProps: { previewBackdropUrl: './demo/backdrops/lake-dawn.jpg' },
  },
  {
    compositionId: 'CleanLowerThirdOverlay',
    outputName: '15_Overlay_CleanLowerThird_v4.mp4',
    inputProps: { previewBackdropUrl: './demo/backdrops/workshop-bench.jpg' },
  },
  {
    compositionId: 'HandDrawnCalloutOverlay',
    outputName: '16_Overlay_HandDrawnCallout_v4.mp4',
    inputProps: { previewBackdropUrl: './demo/backdrops/workshop-bench.jpg' },
  },
  {
    compositionId: 'FloatingDatumTagOverlay',
    outputName: '17_Overlay_FloatingDatumTag_v4.mp4',
    inputProps: { previewBackdropUrl: './demo/backdrops/road-outdoor.jpg' },
  },
  {
    compositionId: 'ChallengeHudBarOverlay',
    outputName: '18_Overlay_ChallengeHudBar_v4.mp4',
    inputProps: { previewBackdropUrl: './demo/backdrops/lake-dawn.jpg' },
  },
  {
    compositionId: 'CinematicFlashCutOverlay',
    outputName: '19_Overlay_CinematicFlashCut_v4.mp4',
    inputProps: {
      previewBackdropUrl: './demo/backdrops/lake-dawn.jpg',
      previewBackdropAfterUrl: './demo/backdrops/workshop-bench.jpg',
    },
  },
  {
    compositionId: 'OrbitHeadWords25D',
    outputName: '20_SubjectFX_OrbitHeadWords_v4.mp4',
  },
  {
    compositionId: 'SpatialTiltCaptionsOverlay',
    outputName: '21_SubjectFX_SpatialTiltCaptions_v4.mp4',
    inputProps: {
      previewBackdropUrl: './demo/subject/demo_subject_bg.png',
      previewSubjectCutoutUrl: './demo/subject/demo_subject_cutout.png',
    },
  },
  {
    compositionId: 'BrandDepthCutout25D',
    outputName: '22_SubjectFX_BrandDepthCutout_v4.mp4',
  },
  {
    compositionId: 'FaceTrackHudOverlay',
    outputName: '23_SubjectFX_FaceTrackHud_v4.mp4',
  },
];

function detectBrowserExecutable() {
  const candidates = [
    process.env.REMOTION_BROWSER_EXECUTABLE,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function hasSystemFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const filterArgs = process.argv.slice(2);
  const targets =
    filterArgs.length > 0
      ? PREVIEW_SCENES.filter((s) => filterArgs.includes(s.compositionId))
      : PREVIEW_SCENES;

  if (targets.length === 0) {
    console.error(`No matching compositions found for: ${filterArgs.join(', ')}`);
    process.exit(1);
  }

  const outDir = path.resolve('public/videos');
  mkdirSync(outDir, { recursive: true });

  const browserExecutable = detectBrowserExecutable();
  const useSystemFfmpeg = hasSystemFfmpeg();

  console.log('[render:previews] Bundling Remotion entry src/remotion/index.ts...');
  if (browserExecutable) {
    console.log(`[render:previews] Using browser: ${browserExecutable}`);
  }

  const serveUrl = await bundle({
    entryPoint: path.resolve('src/remotion/index.ts'),
    publicDir: path.resolve('public'),
  });

  for (const scene of targets) {
    const finalPath = path.join(outDir, scene.outputName);
    const rawPath = path.join(outDir, `.tmp_${scene.outputName}`);
    const inputProps = scene.inputProps ?? {};

    console.log(`\n[render:previews] Rendering ${scene.compositionId} -> ${scene.outputName} (1280x720 @ 30fps)...`);

    const composition = await selectComposition({
      serveUrl,
      id: scene.compositionId,
      inputProps,
      browserExecutable,
      chromiumOptions: {
        gl: 'angle',
        headless: true,
      },
    });

    const renderWidth = 1280;
    const renderHeight = 720;

    let lastLogged = -1;
    await renderMedia({
      composition: {
        ...composition,
        width: renderWidth,
        height: renderHeight,
      },
      serveUrl,
      inputProps,
      codec: 'h264',
      pixelFormat: 'yuv420p',
      crf: 21,
      muted: true,
      imageFormat: 'jpeg',
      jpegQuality: 92,
      concurrency: 4,
      outputLocation: useSystemFfmpeg ? rawPath : finalPath,
      browserExecutable,
      chromiumOptions: {
        gl: 'angle',
        headless: true,
      },
      onProgress: ({ progress }) => {
        const pct = Math.floor(progress * 100);
        if (pct >= lastLogged + 20 || pct === 100) {
          lastLogged = pct;
          console.log(`  [${scene.compositionId}] ${pct}%`);
        }
      },
    });

    if (useSystemFfmpeg) {
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i',
          rawPath,
          '-c:v',
          'libx264',
          '-profile:v',
          'main',
          '-level',
          '4.0',
          '-pix_fmt',
          'yuv420p',
          '-crf',
          '21',
          '-preset',
          'medium',
          '-an',
          '-movflags',
          '+faststart',
          finalPath,
        ],
        { stdio: 'pipe' }
      );
      rmSync(rawPath, { force: true });
    }

    const sizeKb = (statSync(finalPath).size / 1024).toFixed(1);
    console.log(`  [done] ${finalPath} (${sizeKb} KB)`);
  }

  console.log('\n[render:previews] All preview MP4s rendered successfully.');
}

main().catch((err) => {
  console.error('[render:previews] Failed:', err);
  process.exit(1);
});
