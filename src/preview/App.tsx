import React from 'react';

interface VideoDemo {
  id: string;
  index: string;
  name: string;
  subtitle: string;
  videoSrc: string;
  downloadName: string;
  duration: string;
  specs: string;
  sfxCount: number;
}

const PILOT_VIDEOS: VideoDemo[] = [
  {
    id: 'anatomy',
    index: '01',
    name: 'AnatomyBreakdown25D',
    subtitle:
      'Objeto protagonista en profundidad 2.5D con 3 acercamientos dinámicos, líneas guía de 1px y cascada spring.',
    videoSrc: './videos/01_AnatomyBreakdown25D_demo.mp4',
    downloadName: '01_AnatomyBreakdown25D_demo.mp4',
    duration: '10.0s',
    specs: '1280×720 · 30 fps · H.264',
    sfxCount: 8,
  },
  {
    id: 'cause-effect',
    index: '02',
    name: 'CauseEffectFlow25D',
    subtitle:
      'Narrativa PERO / POR LO TANTO conectando 2 objetos PNG con rack focus real, estela luminosa y giro en cursiva roja.',
    videoSrc: './videos/02_CauseEffectFlow25D_demo.mp4',
    downloadName: '02_CauseEffectFlow25D_demo.mp4',
    duration: '8.0s',
    specs: '1280×720 · 30 fps · H.264',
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
          <span className="ae-brand-tag">· PILOTO 2.5D</span>
        </div>
        <span className="ae-pill">PREVIAS MP4 NATIVAS · CERO RAM</span>
      </header>

      <main className="ae-video-grid">
        {PILOT_VIDEOS.map((demo) => (
          <article key={demo.id} className="ae-video-card">
            <div className="ae-card-top">
              <div className="ae-card-heading">
                <span className="ae-card-num">{demo.index}</span>
                <h2 className="ae-card-title">{demo.name}</h2>
              </div>
              <span className="ae-card-duration">{demo.duration}</span>
            </div>

            <p className="ae-card-subtitle">{demo.subtitle}</p>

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
                <span>{demo.specs}</span>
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
        Componentes Remotion 4 intactos en <code>src/components/</code> (base 1920×1080 escalable a 4K · Zod · sfxCues).
      </footer>
    </div>
  );
};
