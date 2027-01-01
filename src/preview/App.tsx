import React from 'react';

type MoodId = 'industrial-tech' | 'outdoor-field' | 'high-energy' | 'editorial-doc';

interface VideoDemo {
  id: string;
  index: string;
  name: string;
  mood: MoodId;
  whenToUse: string;
  videoSrc: string;
  downloadName: string;
  duration: string;
  sfxCount: number;
}

const V45_VIDEOS: VideoDemo[] = [
  {
    id: 'anatomy',
    index: '01',
    name: 'AnatomyBreakdown25D',
    mood: 'industrial-tech',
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
    mood: 'industrial-tech',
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
    mood: 'industrial-tech',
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
    mood: 'industrial-tech',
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
    mood: 'industrial-tech',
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
    mood: 'industrial-tech',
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
    mood: 'high-energy',
    whenToUse: 'Física multipropósito: ensamble en despiece (assembly-snap), colisión o atracción orgánica.',
    videoSrc: './videos/07_ActionMechanism25D_v4.mp4',
    downloadName: '07_ActionMechanism25D_v4.mp4',
    duration: '8.0s',
    sfxCount: 5,
  },
  {
    id: 'split-compare',
    index: '08',
    name: 'SplitCompare25D',
    mood: 'high-energy',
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
    mood: 'editorial-doc',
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
    mood: 'outdoor-field',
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
    mood: 'outdoor-field',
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
    mood: 'editorial-doc',
    whenToUse: 'Cortinilla pesada de acto o capítulo con número gigante halftone y barrido volumétrico.',
    videoSrc: './videos/12_ChapterReveal25D_v4.mp4',
    downloadName: '12_ChapterReveal25D_v4.mp4',
    duration: '4.0s',
    sfxCount: 3,
  },
];

export const App: React.FC = () => {
  return (
    <div className="ae-gallery-shell">
      <header className="ae-gallery-header">
        <div className="ae-brand">
          <span className="ae-brand-title">AUTOEDIT</span>
          <span className="ae-brand-accent">V4.5 Pack</span>
          <span className="ae-brand-tag">· 12 ESCENAS · 4 ATMÓSFERAS</span>
        </div>
        <span className="ae-pill">MP4 NATIVO · 720P H.264 · iOS SAFARI</span>
      </header>

      <main className="ae-video-grid">
        {V45_VIDEOS.map((demo) => (
          <article key={demo.id} className="ae-video-card">
            <div className="ae-card-top">
              <div className="ae-card-heading">
                <span className="ae-card-num">{demo.index}</span>
                <h2 className="ae-card-title">{demo.name}</h2>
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
                <span className="ae-mood-badge" data-mood={demo.mood}>
                  {demo.mood}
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
      </main>

      <footer className="ae-gallery-footer">
        12 componentes Remotion 4 en <code>src/components/</code> (base 1920×1080 escalable a 4K · Zod · sfxCues · 4 atmósferas) · Ver <code>INTEGRATION_NOTES.md</code>.
      </footer>
    </div>
  );
};
