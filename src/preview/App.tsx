import React, { useState } from 'react';

type SectionId = 'all' | 'scenes' | 'themes' | 'overlays' | 'subject';

interface VideoDemo {
  id: string;
  index: string;
  name: string;
  section: 'scenes' | 'themes' | 'overlays' | 'subject';
  badge: string;
  badgeTone: 'default' | 'outdoor' | 'workshop' | 'sport' | 'doc' | 'alpha' | 'subject';
  whenToUse: string;
  videoSrc: string;
  downloadName: string;
  duration: string;
  sfxCount: number;
}

const SCENES_25D: VideoDemo[] = [
  {
    id: 'anatomy',
    index: '01',
    name: 'AnatomyBreakdown25D',
    section: 'scenes',
    badge: 'base-studio',
    badgeTone: 'default',
    whenToUse: 'Diseccionar 3 detalles técnicos sobre 1 objeto PNG con líneas guía de 1px.',
    videoSrc: './videos/01_AnatomyBreakdown25D_v4.mp4',
    downloadName: '01_AnatomyBreakdown25D_v4.mp4',
    duration: '10.0s',
    sfxCount: 8,
  },
  {
    id: 'cause-effect',
    index: '02',
    name: 'CauseEffectFlow25D',
    section: 'scenes',
    badge: 'base-studio',
    badgeTone: 'default',
    whenToUse: '3 golpes: problema con alerta roja, whip-pan flash 0.4s y caída pesada de solución.',
    videoSrc: './videos/02_CauseEffectFlow25D_v4.mp4?r=4',
    downloadName: '02_CauseEffectFlow25D_v4.mp4',
    duration: '8.0s',
    sfxCount: 5,
  },
  {
    id: 'gear-loadout',
    index: '03',
    name: 'GearLoadout25D',
    section: 'scenes',
    badge: 'base-studio',
    badgeTone: 'default',
    whenToUse: 'Vitrina espacial de 2–4 piezas o herramientas con haz móvil y rack focus.',
    videoSrc: './videos/03_GearLoadout25D_v4.mp4',
    downloadName: '03_GearLoadout25D_v4.mp4',
    duration: '9.0s',
    sfxCount: 8,
  },
  {
    id: 'big-stat',
    index: '04',
    name: 'BigStatImpact25D',
    section: 'scenes',
    badge: 'base-studio',
    badgeTone: 'default',
    whenToUse: 'Golpe de cifra protagonista, costo o porcentaje con rodillo numérico y halftone.',
    videoSrc: './videos/04_BigStatImpact25D_v4.mp4',
    downloadName: '04_BigStatImpact25D_v4.mp4',
    duration: '6.0s',
    sfxCount: 3,
  },
  {
    id: 'time-passage',
    index: '05',
    name: 'TimePassage25D',
    section: 'scenes',
    badge: 'base-studio',
    badgeTone: 'default',
    whenToUse: 'Tablero split-flap 2.5D inmersivo con aceleración, cambio azul→ámbar→noche y frenón.',
    videoSrc: './videos/05_TimePassage25D_v4.mp4?r=4',
    downloadName: '05_TimePassage25D_v4.mp4',
    duration: '6.0s',
    sfxCount: 4,
  },
  {
    id: 'multi-step',
    index: '06',
    name: 'MultiStepPlan25D',
    section: 'scenes',
    badge: 'base-studio',
    badgeTone: 'default',
    whenToUse: 'Proceso o estrategia en 3 pasos con viaje vertical/diagonal de cámara 2.5D.',
    videoSrc: './videos/06_MultiStepPlan25D_v4.mp4',
    downloadName: '06_MultiStepPlan25D_v4.mp4',
    duration: '9.0s',
    sfxCount: 5,
  },
  {
    id: 'action-mechanism',
    index: '07',
    name: 'ActionMechanism25D',
    section: 'scenes',
    badge: 'workshop-tech · fixed',
    badgeTone: 'workshop',
    whenToUse: 'Plano de ingeniería linear-blueprint (0% solape) con líneas 1px y rack focus pieza a pieza (+ modo xray-scan).',
    videoSrc: './videos/07_ActionMechanism25D_v4.mp4?r=6',
    downloadName: '07_ActionMechanism25D_v4.mp4',
    duration: '8.0s',
    sfxCount: 5,
  },
  {
    id: 'split-compare',
    index: '08',
    name: 'SplitCompare25D',
    section: 'scenes',
    badge: 'high-energy',
    badgeTone: 'sport',
    whenToUse: 'Comparativa dividida con cuchilla luminosa que corona al ganador y desenfoca al perdedor.',
    videoSrc: './videos/08_SplitCompare25D_v4.mp4',
    downloadName: '08_SplitCompare25D_v4.mp4',
    duration: '7.0s',
    sfxCount: 4,
  },
  {
    id: 'highlight-proof',
    index: '09',
    name: 'HighlightProof25D',
    section: 'scenes',
    badge: 'editorial-doc',
    badgeTone: 'doc',
    whenToUse: 'Evidencia documental, especificación o comentario en 3D con resaltador orgánico macro.',
    videoSrc: './videos/09_HighlightProof25D_v4.mp4',
    downloadName: '09_HighlightProof25D_v4.mp4',
    duration: '7.0s',
    sfxCount: 3,
  },
  {
    id: 'challenge-progress',
    index: '10',
    name: 'ChallengeProgress25D',
    section: 'scenes',
    badge: 'outdoor-field',
    badgeTone: 'outdoor',
    whenToUse: 'Ruta de intentos ✕ → ✕ → ✓ con micro-vibración en fallos y apertura solar en el logro.',
    videoSrc: './videos/10_ChallengeProgress25D_v4.mp4',
    downloadName: '10_ChallengeProgress25D_v4.mp4',
    duration: '7.0s',
    sfxCount: 4,
  },
  {
    id: 'route-map',
    index: '11',
    name: 'RouteMap25D',
    section: 'scenes',
    badge: 'outdoor-field',
    badgeTone: 'outdoor',
    whenToUse: 'Mapa topográfico 2.5D inclinado con vuelo de cámara sobre trazado luminoso y pines 3D.',
    videoSrc: './videos/11_RouteMap25D_v4.mp4',
    downloadName: '11_RouteMap25D_v4.mp4',
    duration: '8.0s',
    sfxCount: 4,
  },
  {
    id: 'chapter-reveal',
    index: '12',
    name: 'ChapterReveal25D',
    section: 'scenes',
    badge: 'editorial-doc',
    badgeTone: 'doc',
    whenToUse: 'Cortinilla pesada de acto o capítulo con número gigante halftone y barrido volumétrico.',
    videoSrc: './videos/12_ChapterReveal25D_v4.mp4',
    downloadName: '12_ChapterReveal25D_v4.mp4',
    duration: '4.0s',
    sfxCount: 3,
  },
];

const THEME_VIDEOS: VideoDemo[] = [
  {
    id: 'theme-showcase',
    index: '13',
    name: 'ThemeShowcase25D',
    section: 'themes',
    badge: '4 ThemeProfiles + backdropBlurUrl',
    badgeTone: 'outdoor',
    whenToUse:
      'Misma escena cambiando cada 2.5s por los 4 ambientes temáticos reales: Base/Normal → Pesca/Campo (cáusticas) → Taller/3D (CAD) → Gym/Reto.',
    videoSrc: './videos/13_ThemeEnvironments_v4.mp4',
    downloadName: '13_ThemeEnvironments_v4.mp4',
    duration: '10.0s',
    sfxCount: 4,
  },
];

const OVERLAY_VIDEOS: VideoDemo[] = [
  {
    id: 'ov-loc-stamp',
    index: '14',
    name: 'CameraLocStampOverlay',
    section: 'overlays',
    badge: 'alpha ProRes 4444',
    badgeTone: 'alpha',
    whenToUse: 'Sello mínimo de ubicación, hora y telemetría en esquina sobre toma real de campo o ciudad.',
    videoSrc: './videos/14_Overlay_CameraLocStamp_v4.mp4',
    downloadName: '14_Overlay_CameraLocStamp_v4.mp4',
    duration: '5.0s',
    sfxCount: 2,
  },
  {
    id: 'ov-lower-third',
    index: '15',
    name: 'CleanLowerThirdOverlay',
    section: 'overlays',
    badge: 'alpha ProRes 4444',
    badgeTone: 'alpha',
    whenToUse: 'Tercio inferior editorial con línea guía de 1px y tipografía mixta sin rectángulos opacos.',
    videoSrc: './videos/15_Overlay_CleanLowerThird_v4.mp4',
    downloadName: '15_Overlay_CleanLowerThird_v4.mp4',
    duration: '5.0s',
    sfxCount: 3,
  },
  {
    id: 'ov-hand-drawn',
    index: '16',
    name: 'HandDrawnCalloutOverlay',
    section: 'overlays',
    badge: 'alpha ProRes 4444',
    badgeTone: 'alpha',
    whenToUse: 'Círculo, flecha curva o subrayado orgánico tipo tinta/tiza posicionable por (x, y) sobre cámara real.',
    videoSrc: './videos/16_Overlay_HandDrawnCallout_v4.mp4',
    downloadName: '16_Overlay_HandDrawnCallout_v4.mp4',
    duration: '5.0s',
    sfxCount: 2,
  },
  {
    id: 'ov-datum-tag',
    index: '17',
    name: 'FloatingDatumTagOverlay',
    section: 'overlays',
    badge: 'alpha ProRes 4444',
    badgeTone: 'alpha',
    whenToUse: 'Dato puntual en esquina ($180 MXN, 35 GRAMOS, INTENTO 04) con spring rápido y línea de acento.',
    videoSrc: './videos/17_Overlay_FloatingDatumTag_v4.mp4',
    downloadName: '17_Overlay_FloatingDatumTag_v4.mp4',
    duration: '4.0s',
    sfxCount: 2,
  },
  {
    id: 'ov-hud-bar',
    index: '18',
    name: 'ChallengeHudBarOverlay',
    section: 'overlays',
    badge: 'alpha ProRes 4444',
    badgeTone: 'alpha',
    whenToUse: 'Indicador ultra-sutil de progreso en borde superior/inferior sin estorbar el centro de la toma.',
    videoSrc: './videos/18_Overlay_ChallengeHudBar_v4.mp4',
    downloadName: '18_Overlay_ChallengeHudBar_v4.mp4',
    duration: '6.0s',
    sfxCount: 3,
  },
  {
    id: 'ov-flash-cut',
    index: '19',
    name: 'CinematicFlashCutOverlay',
    section: 'overlays',
    badge: 'alpha ProRes 4444',
    badgeTone: 'alpha',
    whenToUse: 'Transición óptica transparente light-leak + flash exacto en cutFrame para cubrir cortes entre 2 clips.',
    videoSrc: './videos/19_Overlay_CinematicFlashCut_v4.mp4',
    downloadName: '19_Overlay_CinematicFlashCut_v4.mp4',
    duration: '3.0s',
    sfxCount: 2,
  },
];

const SUBJECT_FX_VIDEOS: VideoDemo[] = [
  {
    id: 'sfx-orbit-words',
    index: '20',
    name: 'OrbitHeadWords25D',
    section: 'subject',
    badge: 'RVM depth · 16:9 / 9:16',
    badgeTone: 'subject',
    whenToUse:
      'Órbita 3D real alrededor de la cabeza: palabras detrás con blur óptico (z < 0) y nítidas al cruzar delante (z >= 0).',
    videoSrc: './videos/20_SubjectFX_OrbitHeadWords_v4.mp4',
    downloadName: '20_SubjectFX_OrbitHeadWords_v4.mp4',
    duration: '6.0s',
    sfxCount: 3,
  },
  {
    id: 'sfx-spatial-captions',
    index: '21',
    name: 'SpatialTiltCaptionsOverlay',
    section: 'subject',
    badge: 'alpha · Reels / YT safe',
    badgeTone: 'alpha',
    whenToUse:
      'Subtítulos espaciales inclinados en perspectiva 3D en espacio negativo con safeZoneMode para YouTube 16:9 y Reels 9:16.',
    videoSrc: './videos/21_SubjectFX_SpatialTiltCaptions_v4.mp4',
    downloadName: '21_SubjectFX_SpatialTiltCaptions_v4.mp4',
    duration: '6.0s',
    sfxCount: 3,
  },
  {
    id: 'sfx-brand-cutout',
    index: '22',
    name: 'BrandDepthCutout25D',
    section: 'subject',
    badge: 'base-studio · RVM depth',
    badgeTone: 'subject',
    whenToUse:
      'Corte conceptual 100% paleta de marca (cero crema): sujeto monocromo con titular detrás y cinta arquitectónica cruzando delante/detrás.',
    videoSrc: './videos/22_SubjectFX_BrandDepthCutout_v4.mp4',
    downloadName: '22_SubjectFX_BrandDepthCutout_v4.mp4',
    duration: '5.0s',
    sfxCount: 3,
  },
  {
    id: 'sfx-face-track',
    index: '23',
    name: 'FaceTrackHudOverlay',
    section: 'subject',
    badge: 'MediaPipe JSON · RVM',
    badgeTone: 'subject',
    whenToUse:
      'Mira abierta de 1px siguiendo el rostro con spring amortiguado, telemetría mono y cifra gigante detrás del sujeto.',
    videoSrc: './videos/23_SubjectFX_FaceTrackHud_v4.mp4',
    downloadName: '23_SubjectFX_FaceTrackHud_v4.mp4',
    duration: '5.0s',
    sfxCount: 3,
  },
];

const VideoGrid: React.FC<{ items: VideoDemo[] }> = ({ items }) => (
  <div className="ae-video-grid">
    {items.map((demo) => (
      <article key={demo.id} className="ae-video-card">
        <div className="ae-card-top">
          <div className="ae-card-heading">
            <span className="ae-card-num">{demo.index}</span>
            <h3 className="ae-card-title">{demo.name}</h3>
          </div>
          <span className="ae-card-duration">{demo.duration}</span>
        </div>

        <p className="ae-card-subtitle">{demo.whenToUse}</p>

        <div className="ae-video-frame">
          <video
            className="ae-video"
            src={demo.videoSrc}
            width={1280}
            height={720}
            controls
            playsInline
            muted
            loop
            preload="metadata"
          />
        </div>

        <div className="ae-card-footer">
          <div className="ae-meta">
            <span className="ae-mood-badge" data-tone={demo.badgeTone}>
              {demo.badge}
            </span>
            <span className="ae-meta-sep">·</span>
            <span className="ae-meta-sfx">{demo.sfxCount} sfxCues</span>
          </div>

          <a
            className="ae-download-btn"
            href={demo.videoSrc}
            download={demo.downloadName}
          >
            ↓ Descargar MP4
          </a>
        </div>
      </article>
    ))}
  </div>
);

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SectionId>('all');

  return (
    <div className="ae-gallery-shell">
      <header className="ae-gallery-header">
        <div className="ae-brand">
          <span className="ae-brand-title">AUTOEDIT</span>
          <span className="ae-brand-accent">V4.7 Pack</span>
          <span className="ae-brand-tag">· 23 PREVIAS MP4</span>
        </div>
        <span className="ae-pill">720P H.264 NATIVO · iOS SAFARI</span>
      </header>

      <nav className="ae-section-tabs" aria-label="Categorías de previas">
        <button
          type="button"
          className="ae-sec-tab"
          data-active={activeTab === 'all'}
          onClick={() => setActiveTab('all')}
        >
          Todas (23)
        </button>
        <button
          type="button"
          className="ae-sec-tab"
          data-active={activeTab === 'scenes'}
          onClick={() => setActiveTab('scenes')}
        >
          Escenas 2.5D (01–12)
        </button>
        <button
          type="button"
          className="ae-sec-tab"
          data-active={activeTab === 'themes'}
          onClick={() => setActiveTab('themes')}
        >
          Ambientes (13)
        </button>
        <button
          type="button"
          className="ae-sec-tab"
          data-active={activeTab === 'overlays'}
          onClick={() => setActiveTab('overlays')}
        >
          Overlays Alfa (14–19)
        </button>
        <button
          type="button"
          className="ae-sec-tab"
          data-active={activeTab === 'subject'}
          onClick={() => setActiveTab('subject')}
        >
          Sujeto FX (20–23)
        </button>
      </nav>

      <main className="ae-sections-stack">
        {(activeTab === 'all' || activeTab === 'scenes') && (
          <section className="ae-section-block">
            <div className="ae-section-head">
              <h2 className="ae-section-title">Escenas 2.5D (01–12)</h2>
              <span className="ae-section-note">Base 1920×1080 escalable a 4K · Zod · sfxCues</span>
            </div>
            <VideoGrid items={SCENES_25D} />
          </section>
        )}

        {(activeTab === 'all' || activeTab === 'themes') && (
          <section className="ae-section-block">
            <div className="ae-section-head">
              <h2 className="ae-section-title">Ambientes por Tema (13)</h2>
              <span className="ae-section-note">4 ThemeProfiles + soporte backdropBlurUrl</span>
            </div>
            <VideoGrid items={THEME_VIDEOS} />
          </section>
        )}

        {(activeTab === 'all' || activeTab === 'overlays') && (
          <section className="ae-section-block">
            <div className="ae-section-head">
              <h2 className="ae-section-title">Overlays Transparentes sobre Cámara Real (14–19)</h2>
              <span className="ae-section-note">100% alfa por defecto para DaVinci Resolve (ProRes 4444)</span>
            </div>
            <VideoGrid items={OVERLAY_VIDEOS} />
          </section>
        )}

        {(activeTab === 'all' || activeTab === 'subject') && (
          <section className="ae-section-block">
            <div className="ae-section-head">
              <h2 className="ae-section-title">Efectos Conceptuales sobre Sujeto (20–23)</h2>
              <span className="ae-section-note">100% identidad editorial · RVM + MediaPipe · 16:9 / 9:16</span>
            </div>
            <VideoGrid items={SUBJECT_FX_VIDEOS} />
          </section>
        )}
      </main>

      <footer className="ae-gallery-footer">
        <code>src/components/</code> (01–13) · <code>src/overlays/</code> (14–19) · <code>src/subject_fx/</code> (20–23) · Ver <code>INTEGRATION_NOTES.md</code> para RVM, MediaPipe y 9:16.
      </footer>
    </div>
  );
};
