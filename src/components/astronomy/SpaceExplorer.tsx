import React, { useEffect, useRef, useState } from 'react'
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Sun,
  Moon,
  Globe2,
  Orbit,
  Sunrise,
  Play,
  Square,
  Activity,
} from 'lucide-react'
import { Stage } from '../../../blocks'
import { regions } from './MoonModel'
import { OrbitalScene } from './OrbitalScene'
import { Panorama } from './Panorama'
import { RenderRuntime, build, profiles } from './RenderRuntime'
import { AstronomicalTimeline } from './AstronomicalTimeline'
import { useSky, patch, modes, play, explore, changePace } from '../../store/observatoryStore'
import type { Sky, Daily } from '../../services/astronomyService'
const icons = [Sun, Moon, Globe2, Orbit, Sunrise]
function interrupt() {
  if (useSky.getState().tour) play(0)
}
function Diagnostics({ level }: { level: number }) {
  const output = useRef<HTMLOutputElement>(null)
  useEffect(() => {
    function read() {
      const node = output.current,
        canvas = node?.parentElement?.querySelector('canvas')
      if (!canvas || !node) return
      const { fps, renderer, calls, triangles } = canvas.dataset
      node.innerText = [
        `DEV ${build} · ${profiles[level]}`,
        fps ? `${fps} FPS · ${(1000 / +fps).toFixed(1)} ms por cuadro` : 'Reposo o tomando muestras…',
        `${canvas.width} × ${canvas.height} · DPR ${(canvas.width / canvas.clientWidth).toFixed(2)}`,
        fps ? `${calls} llamadas · ${triangles} triángulos` : '',
        renderer,
      ]
        .filter(Boolean)
        .join('\n')
    }
    read()
    const timer = setInterval(read, 500)
    return () => clearInterval(timer)
  }, [level])
  return <output className="render-stats" ref={output} />
}
export function SpaceExplorer(props: { sky: Sky; daily: Daily; cover: number }) {
  const capture = useRef<((change: () => void) => void) | null>(null)
  const [automatic, adjust] = useState(1),
    [profile, setProfile] = useState(-1),
    [stats, toggle] = useState(false),
    [pace, setPace] = useState(1)
  const quality = profile < 0 ? automatic : profile
  const host = useRef<HTMLDivElement>(null),
    [full, setFull] = useState(false),
    [reset, resetCamera] = useState(0),
    [selected, select] = useState(-1)
  const state = useSky(),
    { mode, place, tour } = state
  useEffect(() => () => interrupt(), [])
  const { sky } = props
  const detail = mode !== 'Horizonte'
  const [title, subtitle] = {
    Sol: ['Sol', `${(sky.sunDistance / 1e6).toFixed(2)} millones de km · ${sky.sun.diameter.toFixed(1)}′`],
    Luna: [
      sky.phaseName,
      `${sky.illumination.toFixed(1)} % iluminada · ${Math.round(sky.lib.dist_km).toLocaleString('es')} km`,
    ],
    Tierra: ['Tierra', `${place.name} · ${sky.stage}`],
    Órbita: ['Sol · Tierra · Luna', 'Vista geocéntrica · Escala visual'],
    Horizonte: [sky.stage, sky.colorHour || place.name],
  }[mode]
  useEffect(() => {
    const exit = () => setFull(!!document.fullscreenElement)
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFull(false)
    }
    document.addEventListener('fullscreenchange', exit)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('fullscreenchange', exit)
      document.removeEventListener('keydown', key)
    }
  }, [])
  return (
    <div className={'observatory-view ' + (full ? 'expanded' : '')} ref={host}>
      <div className="flight-bar">
        <div className="obs-tabs">
          {modes.map((name, index) => (
            <button
              key={name}
              aria-pressed={mode === name}
              onClick={() => {
                const change = () => {
                  interrupt()
                  patch({ mode: name, stabilized: false })
                  select(-1)
                  if (mode === name) resetCamera((value) => value + 1)
                }
                if (capture.current && (mode === 'Horizonte') !== (name === 'Horizonte'))
                  capture.current(change)
                else change()
              }}
            >
              {React.createElement(icons[index], { size: 16 })}
              {name}
            </button>
          ))}
        </div>
        <div className="flight-options">
          <select
            aria-label="Perfil gráfico"
            value={profile}
            onChange={(event) => setProfile(+event.target.value)}
          >
            <option value={-1}>Automático</option>
            {profiles.map((name, index) => (
              <option key={name} value={index}>
                {name}
              </option>
            ))}
          </select>
          <button
            title="Diagnóstico gráfico"
            aria-label="Diagnóstico gráfico"
            aria-pressed={stats}
            onClick={() => toggle(!stats)}
          >
            <Activity size={16} />
          </button>
          <div className="tour-controls">
            <button
              className="tour-start"
              onClick={() => {
                if (tour) return interrupt()
                const begin = () => {
                  select(-1)
                  resetCamera((value) => value + 1)
                  explore(pace)
                }
                if (!detail && capture.current) capture.current(begin)
                else begin()
              }}
            >
              {tour ? <Square size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
              {tour ? 'Detener' : 'Explorar'}
            </button>
            <select
              aria-label="Ritmo del recorrido"
              value={pace}
              onChange={(event) => {
                setPace(+event.target.value)
                changePace(+event.target.value)
              }}
            >
              {[0.5, 1, 2].map((value) => (
                <option key={value} value={value}>
                  {value}×
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <div className="obs-stage" onPointerDownCapture={interrupt} onWheelCapture={interrupt}>
        <Stage
          label="Explorador astronómico 3D"
          position={[0, 0, 6]}
          pixels={
            [
              window.innerWidth < 550 ? 0.75 : 0.48,
              0.85,
              Math.min(1.45, Math.max(1.15, devicePixelRatio)),
              Math.min(2, Math.max(1.6, devicePixelRatio)),
            ][quality]
          }
          animated={!!state.rate && (Math.abs(state.rate) > 1 || mode === 'Sol' || mode === 'Órbita')}
        >
          <RenderRuntime capture={capture} quality={quality} adjust={adjust}>
            <OrbitalScene mode={mode} sky={sky} reset={reset} selected={selected} onSelect={select} />
            <Panorama {...props} reset={reset} active={!detail} />
          </RenderRuntime>
        </Stage>
        {stats && <Diagnostics level={quality} />}
        <div className="build-tag">DEV · {build}</div>
        <div className="obs-head">
          <div>
            <b>{title}</b>
            <small>{subtitle}</small>
            {tour && (
              <div className="tour-info">
                DEMO · {tour.leg + 1}/4 ·{' '}
                {['Rotación solar', 'Día y noche', 'Ciclo lunar', 'Revolución lunar'][tour.leg]}
                <br />
                {Math.round(state.rate).toLocaleString('es')}× · Tiempo acelerado
                <progress value={state.ms - tour.start} max={tour.end - tour.start} />
              </div>
            )}
          </div>
          <div className="row">
            <button
              aria-label="Restablecer cámara"
              onClick={() => {
                patch({ stabilized: false })
                select(-1)
                resetCamera((value) => value + 1)
              }}
            >
              <RotateCcw size={16} />
            </button>
            <button
              aria-label="Pantalla completa"
              onClick={async () => {
                if (full) {
                  setFull(false)
                  if (document.fullscreenElement) await document.exitFullscreen()
                } else {
                  setFull(true)
                  try {
                    await host.current?.requestFullscreen()
                  } catch {}
                }
              }}
            >
              {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
        {mode === 'Luna' ? (
          <div className="obs-tools">
            <select
              aria-label="Región lunar"
              value={selected}
              onChange={(event) => {
                select(+event.target.value)
                resetCamera((value) => value + 1)
              }}
            >
              <option value={-1}>
                {state.stabilized ? 'Norte eclíptico arriba' : `Vista desde ${place.name}`}
              </option>
              {regions.map(([title], index) => (
                <option value={index} key={title}>
                  {title}
                </option>
              ))}
            </select>
            <span>{selected < 0 ? 'Gira, amplía o pulsa una región' : regions[selected][4]}</span>
          </div>
        ) : !detail ? (
          <div className="obs-tools">
            {(['paths', 'stars', 'clouds', 'below', 'guide'] as const).map((key, index) => (
              <button key={key} aria-pressed={state[key]} onClick={() => patch({ [key]: !state[key] })}>
                {['Rutas', 'Estrellas', 'Nubes', 'Bajo cero', 'Guía'][index]}
              </button>
            ))}
          </div>
        ) : (
          <div className="gesture">
            {mode === 'Sol'
              ? 'Rotación IAU · Actividad ilustrativa'
              : mode === 'Tierra'
                ? 'Marcador amarillo · Ubicación del observador'
                : 'Selecciona un cuerpo para explorarlo'}
          </div>
        )}
      </div>
      {!detail && (
        <div className="obs-legend">
          {['Sol', 'Luna', 'Ecuador celeste', 'Eclíptica'].map(
            (name, index) =>
              (index < 2 ? state.paths : state.guide) && (
                <span key={name}>
                  <i style={{ background: ['#f5b925', '#a8b8dc', '#1db5a3', '#da73be'][index] }} />
                  {name}
                </span>
              ),
          )}
          <small>
            {state.below ? 'Incluye altitudes negativas' : 'Arrastra para girar · Rueda para ampliar'}
          </small>
        </div>
      )}
      <AstronomicalTimeline daily={props.daily} />
    </div>
  )
}
