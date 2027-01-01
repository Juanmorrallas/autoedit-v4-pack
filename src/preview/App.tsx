import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import {
  ANATOMY_BREAKDOWN_DURATION,
  AnatomyBreakdown25D,
  type AnatomyBreakdown25DProps,
  defaultAnatomyBreakdown25DProps,
  getAnatomyBreakdownSfxCues,
} from '../components/AnatomyBreakdown25D';
import {
  CAUSE_EFFECT_FLOW_DURATION,
  CauseEffectFlow25D,
  type CauseEffectFlow25DProps,
  defaultCauseEffectFlow25DProps,
  getCauseEffectFlowSfxCues,
} from '../components/CauseEffectFlow25D';

type SceneId = 'anatomy' | 'cause-effect';

const ANATOMY_PRESETS: { id: string; label: string; props: AnatomyBreakdown25DProps }[] = [
  {
    id: 'lens',
    label: 'Lente Cine 35mm',
    props: defaultAnatomyBreakdown25DProps,
  },
  {
    id: 'chronograph',
    label: 'Cronómetro Mecánico',
    props: {
      assetUrl: './demo/chronograph.png',
      categoryLabel: 'DISCIPLINA EN CADA SEGUNDO',
      headline: 'EL MARGEN QUE *CAMBIA EL RESULTADO*',
      telemetryLabel: 'SEQ 01 // CHRONOGRAPH 2.5D',
      objectScale: 0.96,
      beamIntensity: 1.06,
      zones: [
        {
          id: 'crown',
          x: 0.50,
          y: 0.22,
          calloutSide: 'right',
          zoom: 1.56,
          microLabel: '01 // CORONA Y PULSADORES',
          title: 'ARRANQUE *SIN EXCUSA*',
          detail:
            'Un pulso mecánico seco marca exactamente cuándo dejas de planear y empiezas a ejecutar.',
          metric: '0.2s',
        },
        {
          id: 'red-hand',
          x: 0.56,
          y: 0.49,
          calloutSide: 'left',
          zoom: 1.58,
          microLabel: '02 // AGUJA DE BARRIDO',
          title: 'RITMO *INNEGOCIABLE*',
          detail:
            'Cinco saltos por segundo recuerdan que el tiempo real nunca espera a que te sientas listo.',
          metric: '1/5 SEC',
        },
        {
          id: 'case',
          x: 0.72,
          y: 0.68,
          calloutSide: 'right',
          zoom: 1.54,
          microLabel: '03 // CAJA DE TITANIO',
          title: 'HECHO PARA *AGUANTAR*',
          detail:
            'Acero cepillado y mecanismo antimagnético diseñados para sobrevivir años de uso diario.',
          metric: '17 JEWELS',
        },
      ],
    },
  },
  {
    id: 'micrometer',
    label: 'Micrómetro de Taller',
    props: {
      assetUrl: './demo/precision-tool.png',
      categoryLabel: 'INGENIERÍA EN LA PRÁCTICA',
      headline: 'CUANDO EL OJO *NO ALCANZA*',
      telemetryLabel: 'SEQ 01 // PRECISION 2.5D',
      objectScale: 1.02,
      beamIntensity: 1.08,
      zones: [
        {
          id: 'anvil',
          x: 0.23,
          y: 0.49,
          calloutSide: 'right',
          zoom: 1.62,
          microLabel: '01 // YUNQUE Y HUSILLO',
          title: 'CONTACTO *EXACTO*',
          detail:
            'Detecta desviaciones invisibles al tacto antes de arruinar una pieza entera del proyecto.',
          metric: '0.01mm',
        },
        {
          id: 'lock',
          x: 0.46,
          y: 0.41,
          calloutSide: 'left',
          zoom: 1.6,
          microLabel: '02 // PALANCA DE BLOQUEO',
          title: 'FIJAR EL *DATO REAL*',
          detail:
            'Bloquea la lectura al instante para repetir exactamente el mismo ajuste sin margen de duda.',
          metric: 'LOCK',
        },
        {
          id: 'thimble',
          x: 0.72,
          y: 0.34,
          calloutSide: 'left',
          zoom: 1.56,
          microLabel: '03 // TAMBOR MOLETEADO',
          title: 'CONTROL *MILIMÉTRICO*',
          detail:
            'Cada giro traduce fuerza humana en incrementos finos y consistentes bajo cualquier condición.',
          metric: '0-25mm',
        },
      ],
    },
  },
];

const CAUSE_EFFECT_PRESETS: { id: string; label: string; props: CauseEffectFlow25DProps }[] = [
  {
    id: 'time-precision',
    label: 'Tiempo → Precisión',
    props: defaultCauseEffectFlow25DProps,
  },
  {
    id: 'precision-cinema',
    label: 'Ajuste → Resultado Visual',
    props: {
      sourceAssetUrl: './demo/precision-tool.png',
      targetAssetUrl: './demo/camera-lens.png',
      connectorWord: 'PERO',
      causeTag: '01 // EL AJUSTE PREVIO',
      causeHeadline: 'MEDIR TODO *TOMA TIEMPO*',
      causeDetail:
        'Calibrar cada detalle antes de empezar parece lento cuando solo quieres lanzarte.',
      effectTag: '02 // EL RESULTADO FINAL',
      effectHeadline: 'EN CÁMARA SE *NOTA TODO*',
      effectDetail:
        'Ese trabajo invisible es exactamente lo que separa un intento cualquiera de algo memorable.',
      telemetryLabel: 'SEQ 02 // PERO → IMPACTO',
      beamIntensity: 1.08,
    },
  },
];

export const App: React.FC = () => {
  const [activeScene, setActiveScene] = useState<SceneId>('anatomy');
  const [anatomyPresetId, setAnatomyPresetId] = useState<string>('lens');
  const [flowPresetId, setFlowPresetId] = useState<string>('time-precision');

  const [anatomyProps, setAnatomyProps] = useState<AnatomyBreakdown25DProps>(
    defaultAnatomyBreakdown25DProps
  );
  const [flowProps, setFlowProps] = useState<CauseEffectFlow25DProps>(
    defaultCauseEffectFlow25DProps
  );

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const playerRef = useRef<PlayerRef>(null);

  const fps = 30;
  const durationInFrames =
    activeScene === 'anatomy'
      ? ANATOMY_BREAKDOWN_DURATION
      : CAUSE_EFFECT_FLOW_DURATION;

  const sfxCues = useMemo(
    () =>
      activeScene === 'anatomy'
        ? getAnatomyBreakdownSfxCues(fps)
        : getCauseEffectFlowSfxCues(fps),
    [activeScene]
  );

  const nearestCue = useMemo(() => {
    return sfxCues.find((c) => Math.abs(c.frame - currentFrame) <= 8) ?? null;
  }, [sfxCues, currentFrame]);

  // Bind Player events cleanly whenever activeScene changes
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      setCurrentFrame(e.detail.frame);
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      if (!isLooping) setIsPlaying(false);
    };

    player.addEventListener('frameupdate', onFrameUpdate);
    player.addEventListener('play', onPlay);
    player.addEventListener('pause', onPause);
    player.addEventListener('ended', onEnded);

    return () => {
      player.removeEventListener('frameupdate', onFrameUpdate);
      player.removeEventListener('play', onPlay);
      player.removeEventListener('pause', onPause);
      player.removeEventListener('ended', onEnded);
    };
  }, [activeScene, isLooping]);

  const switchScene = useCallback((scene: SceneId) => {
    setActiveScene(scene);
    setCurrentFrame(0);
    setIsPlaying(false);
    requestAnimationFrame(() => {
      playerRef.current?.seekTo(0);
    });
  }, []);

  const togglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (player.isPlaying()) {
      player.pause();
    } else {
      player.play();
    }
  }, []);

  const seekFrame = useCallback(
    (frame: number) => {
      const clamped = Math.max(0, Math.min(durationInFrames - 1, frame));
      setCurrentFrame(clamped);
      playerRef.current?.seekTo(clamped);
    },
    [durationInFrames]
  );

  const stepFrame = useCallback(
    (delta: number) => {
      playerRef.current?.pause();
      seekFrame(currentFrame + delta);
    },
    [currentFrame, seekFrame]
  );

  const updateAnatomyZone = useCallback(
    (idx: 0 | 1 | 2, field: 'microLabel' | 'title' | 'detail' | 'metric', value: string) => {
      setAnatomyProps((prev) => {
        const nextZones = [...prev.zones] as AnatomyBreakdown25DProps['zones'];
        nextZones[idx] = { ...nextZones[idx], [field]: value };
        return { ...prev, zones: nextZones };
      });
    },
    []
  );

  const formatSec = (f: number) => `${(f / fps).toFixed(2)}s`;

  return (
    <div className="ae-shell">
      {/* Top Bar */}
      <header className="ae-header">
        <div className="ae-brand">
          <span className="ae-brand-title">AUTOEDIT</span>
          <span className="ae-brand-accent">V4 Pack</span>
          <span className="ae-brand-tag">· PILOTO 2.5D</span>
        </div>

        <nav className="ae-tabs" aria-label="Selector de escenas">
          <button
            type="button"
            className="ae-tab"
            data-active={activeScene === 'anatomy'}
            onClick={() => switchScene('anatomy')}
          >
            <span className="ae-tab-num">01</span>
            <span>Anatomy 2.5D</span>
          </button>
          <button
            type="button"
            className="ae-tab"
            data-active={activeScene === 'cause-effect'}
            onClick={() => switchScene('cause-effect')}
          >
            <span className="ae-tab-num">02</span>
            <span>Cause → Effect</span>
          </button>
        </nav>
      </header>

      {/* Responsive 16:9 Cinema Player Stage */}
      <main>
        <div
          className="ae-stage-wrap"
          onClick={togglePlay}
          role="button"
          tabIndex={0}
          aria-label={isPlaying ? 'Pausar escena' : 'Reproducir escena'}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              togglePlay();
            }
          }}
        >
          {activeScene === 'anatomy' ? (
            <Player
              key="player-anatomy"
              ref={playerRef}
              component={AnatomyBreakdown25D}
              inputProps={anatomyProps}
              durationInFrames={ANATOMY_BREAKDOWN_DURATION}
              compositionWidth={1920}
              compositionHeight={1080}
              fps={fps}
              loop={isLooping}
              controls={false}
              clickToPlay={false}
              style={{ width: '100%', height: '100%', display: 'block' }}
            />
          ) : (
            <Player
              key="player-flow"
              ref={playerRef}
              component={CauseEffectFlow25D}
              inputProps={flowProps}
              durationInFrames={CAUSE_EFFECT_FLOW_DURATION}
              compositionWidth={1920}
              compositionHeight={1080}
              fps={fps}
              loop={isLooping}
              controls={false}
              clickToPlay={false}
              style={{ width: '100%', height: '100%', display: 'block' }}
            />
          )}

          {!isPlaying && (
            <div className="ae-stage-tap-badge">TOCA PARA REPRODUCIR</div>
          )}
        </div>
      </main>

      {/* Touch-Friendly Transport & Frame Scrubber */}
      <section className="ae-transport" aria-label="Controles de reproducción">
        <div className="ae-scrubber-header">
          <span>
            F {String(currentFrame).padStart(3, '0')} / {durationInFrames - 1} ·{' '}
            {formatSec(currentFrame)}
          </span>
          <span className="ae-sfx-pill">
            {nearestCue
              ? `SFX · ${nearestCue.kind} (${nearestCue.label})`
              : `${sfxCues.length} sfxCues listos`}
          </span>
        </div>

        <div className="ae-scrubber-track-wrap">
          {sfxCues.map((cue) => (
            <div
              key={cue.id}
              className="ae-cue-marker"
              style={{ left: `${(cue.frame / (durationInFrames - 1)) * 100}%` }}
              title={`${cue.kind} @ F${cue.frame}`}
            />
          ))}
          <input
            type="range"
            className="ae-range"
            min={0}
            max={durationInFrames - 1}
            step={1}
            value={currentFrame}
            aria-label="Línea de tiempo cuadro por cuadro"
            onChange={(e) => {
              playerRef.current?.pause();
              seekFrame(Number(e.target.value));
            }}
          />
        </div>

        <div className="ae-controls-row">
          <div className="ae-controls-group">
            <button
              type="button"
              className="ae-btn ae-btn-play"
              onClick={togglePlay}
            >
              {isPlaying ? '❚❚ Pausa' : '▶ Reproducir'}
            </button>

            <button
              type="button"
              className="ae-btn ae-btn-icon"
              onClick={() => seekFrame(0)}
              title="Volver al inicio"
            >
              ⏮
            </button>

            <button
              type="button"
              className="ae-btn ae-btn-icon"
              onClick={() => stepFrame(-1)}
              title="Cuadro anterior"
            >
              -1F
            </button>

            <button
              type="button"
              className="ae-btn ae-btn-icon"
              onClick={() => stepFrame(1)}
              title="Cuadro siguiente"
            >
              +1F
            </button>
          </div>

          <button
            type="button"
            className="ae-btn"
            data-active={isLooping}
            onClick={() => setIsLooping((v) => !v)}
          >
            ↻ Loop {isLooping ? 'ON' : 'OFF'}
          </button>
        </div>
      </section>

      {/* Discreet Collapsible Live Text & Demo Preset Panel */}
      <section className="ae-drawer">
        <button
          type="button"
          className="ae-drawer-toggle"
          onClick={() => setDrawerOpen((v) => !v)}
          aria-expanded={drawerOpen}
        >
          <span>
            Editar textos en vivo y presets{' '}
            <span className="ae-drawer-hint">(*palabra* = cursiva roja)</span>
          </span>
          <span>{drawerOpen ? '−' : '+'}</span>
        </button>

        {drawerOpen && (
          <div className="ae-drawer-body">
            {activeScene === 'anatomy' ? (
              <>
                <div className="ae-preset-row">
                  {ANATOMY_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="ae-chip"
                      data-active={anatomyPresetId === preset.id}
                      onClick={() => {
                        setAnatomyPresetId(preset.id);
                        setAnatomyProps(preset.props);
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="ae-grid">
                  <div className="ae-field">
                    <label>Micro-etiqueta principal</label>
                    <input
                      className="ae-input"
                      value={anatomyProps.categoryLabel}
                      onChange={(e) =>
                        setAnatomyProps((p) => ({ ...p, categoryLabel: e.target.value }))
                      }
                    />
                  </div>
                  <div className="ae-field">
                    <label>Titular principal (*giro en rojo*)</label>
                    <input
                      className="ae-input"
                      value={anatomyProps.headline}
                      onChange={(e) =>
                        setAnatomyProps((p) => ({ ...p, headline: e.target.value }))
                      }
                    />
                  </div>
                </div>

                {([0, 1, 2] as const).map((idx) => {
                  const z = anatomyProps.zones[idx];
                  return (
                    <div key={z.id} className="ae-zone-section">
                      <div className="ae-zone-heading">
                        Zona 0{idx + 1} · Zoom {z.zoom.toFixed(2)}x
                      </div>
                      <div className="ae-grid">
                        <div className="ae-field">
                          <label>Etiqueta</label>
                          <input
                            className="ae-input"
                            value={z.microLabel}
                            onChange={(e) =>
                              updateAnatomyZone(idx, 'microLabel', e.target.value)
                            }
                          />
                        </div>
                        <div className="ae-field">
                          <label>Titular de zona</label>
                          <input
                            className="ae-input"
                            value={z.title}
                            onChange={(e) =>
                              updateAnatomyZone(idx, 'title', e.target.value)
                            }
                          />
                        </div>
                      </div>
                      <div className="ae-field">
                        <label>Detalle editorial</label>
                        <textarea
                          className="ae-textarea"
                          value={z.detail}
                          onChange={(e) =>
                            updateAnatomyZone(idx, 'detail', e.target.value)
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </>
            ) : (
              <>
                <div className="ae-preset-row">
                  {CAUSE_EFFECT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className="ae-chip"
                      data-active={flowPresetId === preset.id}
                      onClick={() => {
                        setFlowPresetId(preset.id);
                        setFlowProps(preset.props);
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="ae-grid">
                  <div className="ae-field">
                    <label>Conector narrativo (giro rojo)</label>
                    <input
                      className="ae-input"
                      value={flowProps.connectorWord}
                      onChange={(e) =>
                        setFlowProps((p) => ({ ...p, connectorWord: e.target.value }))
                      }
                    />
                  </div>
                  <div className="ae-field">
                    <label>Etiqueta Acto 1 (Causa)</label>
                    <input
                      className="ae-input"
                      value={flowProps.causeTag}
                      onChange={(e) =>
                        setFlowProps((p) => ({ ...p, causeTag: e.target.value }))
                      }
                    />
                  </div>
                  <div className="ae-field">
                    <label>Titular Acto 1 (*énfasis*)</label>
                    <input
                      className="ae-input"
                      value={flowProps.causeHeadline}
                      onChange={(e) =>
                        setFlowProps((p) => ({ ...p, causeHeadline: e.target.value }))
                      }
                    />
                  </div>
                  <div className="ae-field">
                    <label>Etiqueta Acto 2 (Efecto)</label>
                    <input
                      className="ae-input"
                      value={flowProps.effectTag}
                      onChange={(e) =>
                        setFlowProps((p) => ({ ...p, effectTag: e.target.value }))
                      }
                    />
                  </div>
                  <div className="ae-field">
                    <label>Titular Acto 2 (*giro en rojo*)</label>
                    <input
                      className="ae-input"
                      value={flowProps.effectHeadline}
                      onChange={(e) =>
                        setFlowProps((p) => ({ ...p, effectHeadline: e.target.value }))
                      }
                    />
                  </div>
                </div>

                <div className="ae-grid">
                  <div className="ae-field">
                    <label>Detalle Acto 1</label>
                    <textarea
                      className="ae-textarea"
                      value={flowProps.causeDetail}
                      onChange={(e) =>
                        setFlowProps((p) => ({ ...p, causeDetail: e.target.value }))
                      }
                    />
                  </div>
                  <div className="ae-field">
                    <label>Detalle Acto 2</label>
                    <textarea
                      className="ae-textarea"
                      value={flowProps.effectDetail}
                      onChange={(e) =>
                        setFlowProps((p) => ({ ...p, effectDetail: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </>
            )}

            {/* Interactive SFX Cues jump chips */}
            <div className="ae-zone-section">
              <div className="ae-zone-heading">
                Marcadores sfxCues (toca para saltar al cuadro exacto)
              </div>
              <div className="ae-cue-list">
                {sfxCues.map((cue) => (
                  <button
                    key={cue.id}
                    type="button"
                    className="ae-cue-tag"
                    onClick={() => {
                      playerRef.current?.pause();
                      seekFrame(cue.frame);
                    }}
                  >
                    <span>{cue.timeSec.toFixed(2)}s</span>
                    {cue.kind}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
