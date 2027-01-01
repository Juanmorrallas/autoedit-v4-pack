import React from 'react';

interface VideoDemo {
  id: string;
  index: string;
  name: string;
  whenToUse: string;
  videoSrc: string;
  downloadName: string;
  duration: string;
  parametricTag: string;
  sfxCount: number;
}

const V4_VIDEOS: VideoDemo[] = [
  {
    id: 'anatomy',
    index: '01',
    name: 'AnatomyBreakdown25D',
    whenToUse: 'Diseccionar 3 detalles técnicos de un objeto o pieza protagonista.',
    videoSrc: './videos/01_AnatomyBreakdown25D_v4.mp4',
    downloadName: '01_AnatomyBreakdown25D_v4.mp4',
    duration: '10.0s',
    parametricTag: 'left · whip-pan · top-center · editorial',
    sfxCount: 8,
  },
  {
    id: 'cause-effect',
    index: '02',
    name: 'CauseEffectFlow25D',
    whenToUse:
      '3 golpes cinematográficos: problema con alerta roja, whip-pan flash 0.4s y caída pesada de la solución.',
    videoSrc: './videos/02_CauseEffectFlow25D_v4.mp4?r=4',
    downloadName: '02_CauseEffectFlow25D_v4.mp4',
    duration: '8.0s',
    parametricTag: 'diagonal · whip-pan 0.4s · snappy',
    sfxCount: 5,
  },
  {
    id: 'gear-loadout',
    index: '03',
    name: 'GearLoadout25D',
    whenToUse: 'Presentar de 2 a 4 herramientas, piezas o equipo en profundidad con foco móvil.',
    videoSrc: './videos/03_GearLoadout25D_v4.mp4',
    downloadName: '03_GearLoadout25D_v4.mp4',
    duration: '9.0s',
    parametricTag: 'diagonal · orbit-drift · top-right · editorial',
    sfxCount: 8,
  },
  {
    id: 'big-stat',
    index: '04',
    name: 'BigStatImpact25D',
    whenToUse: 'Golpe de cifra dura, costo, porcentaje o récord sin tarjetas ni párrafos.',
    videoSrc: './videos/04_BigStatImpact25D_v4.mp4',
    downloadName: '04_BigStatImpact25D_v4.mp4',
    duration: '6.0s',
    parametricTag: 'center · push-in · rim-back · snappy',
    sfxCount: 3,
  },
  {
    id: 'time-passage',
    index: '05',
    name: 'TimePassage25D',
    whenToUse:
      'Tablero split-flap 2.5D inmersivo con aceleración con motion blur, cambio azul→ámbar→noche y frenón editorial.',
    videoSrc: './videos/05_TimePassage25D_v4.mp4?r=4',
    downloadName: '05_TimePassage25D_v4.mp4',
    duration: '6.0s',
    parametricTag: 'center · split-flap 2.5D · dramatic',
    sfxCount: 4,
  },
  {
    id: 'multi-step',
    index: '06',
    name: 'MultiStepPlan25D',
    whenToUse: 'Estrategia o proceso real en 3 pasos con viaje de cámara 2.5D continuo.',
    videoSrc: './videos/06_MultiStepPlan25D_v4.mp4',
    downloadName: '06_MultiStepPlan25D_v4.mp4',
    duration: '9.0s',
    parametricTag: 'vertical-glide · top-right · editorial',
    sfxCount: 5,
  },
];

export const App: React.FC = () => {
  return (
    <div className="ae-gallery-shell">
      <header className="ae-gallery-header">
        <div className="ae-brand">
          <span className="ae-brand-title">AUTOEDIT</span>
          <span className="ae-brand-accent">V4 Pack</span>
          <span className="ae-brand-tag">· 6 ESCENAS 2.5D</span>
        </div>
        <span className="ae-pill">MP4 NATIVO · 720P H.264 · iOS SAFARI</span>
      </header>

      <main className="ae-video-grid">
        {V4_VIDEOS.map((demo) => (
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
                <span>{demo.parametricTag}</span>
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
        6 componentes Remotion 4 en <code>src/components/</code> (base 1920×1080 escalable a 4K · Zod · sfxCues) · Ver <code>INTEGRATION_NOTES.md</code>.
      </footer>
    </div>
  );
};
