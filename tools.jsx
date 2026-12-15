import React, { useEffect, useState } from 'react'
import { Tile } from './explore.jsx'
import { useTransitions } from './animations.jsx'
import { motion } from 'motion/react'
import QRCode from 'qrcode'
import {
  QrCode,
  KeyRound,
  CalendarDays,
  Percent,
  Type,
  Thermometer,
  Ruler,
  Clock3,
  Copy,
  Braces,
  Timer,
  Palette,
  ArrowLeft,
  ArrowUpRight,
} from 'lucide-react'

export const tools = [
  ['Temperatura', Thermometer],
  ['Duración de viaje', Timer],
  ['Generador QR', QrCode],
  ['Conversor de unidades', Ruler],
  ['Porcentajes', Percent],
  ['Contraseñas', KeyRound],
  ['Analizador de texto', Type],
  ['Diferencia de fechas', CalendarDays],
  ['Hora Unix', Clock3],
  ['Formateador JSON', Braces],
  ['Selector de color', Palette],
]
const units = {
  Metros: 1,
  Kilómetros: 1000,
  Millas: 1609.344,
  Pies: 0.3048,
  Pulgadas: 0.0254,
  Centímetros: 0.01,
}
function randomPassword(length) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  return [...crypto.getRandomValues(new Uint8Array(length))].map((number) => alphabet[number % 64]).join('')
}
function Utility({ name }) {
  const mode = tools.findIndex(([label]) => name === label)
  const [values, set] = useState(
    [
      ['20'],
      ['120', '60'],
      [''],
      ['1', 'Kilómetros', 'Millas'],
      ['15', '200'],
      ['18'],
      [''],
      ['', ''],
      [Math.floor(Date.now() / 1000)],
      [''],
      ['#2865ff'],
    ][mode],
  )
  const [first, second, third] = values
  const [image, draw] = useState(''),
    [password, generate] = useState(() => randomPassword(18)),
    [copied, copy] = useState(false)
  const update = (index) => (event) => {
    copy(false)
    set(values.map((value, pos) => (pos === index ? event.target.value : value)))
  }
  const field = (label, index, type = 'number') => (
    <label>
      {label}
      <input type={type} value={values[index]} onChange={update(index)} />
    </label>
  )
  const unit = (index) => (
    <select value={values[index]} onChange={update(index)}>
      {Object.keys(units).map((value) => (
        <option key={value}>{value}</option>
      ))}
    </select>
  )
  useEffect(() => {
    let active = true
    if (mode === 2 && first)
      QRCode.toDataURL(first, { width: 320 })
        .then((url) => active && draw(url))
        .catch(() => active && draw(''))
    return () => {
      active = false
    }
  }, [first, mode])
  let inputs, result
  const number = (value) =>
    Number.isFinite(value)
      ? value.toLocaleString('es', { maximumFractionDigits: 8 })
      : 'Comprueba los valores'
  switch (mode) {
    case 0:
      inputs = field('Grados Celsius', 0)
      result =
        first < -273.15
          ? 'Por debajo del cero absoluto'
          : `${number(first * 1.8 + 32)} °F · ${number(+first + 273.15)} K`
      break
    case 1:
      inputs = (
        <>
          {field('Distancia (km)', 0)}
          {field('Velocidad media (km/h)', 1)}
        </>
      )
      result =
        second > 0 && first >= 0
          ? `${number(first / second)} horas · ${number((first / second) * 60)} minutos`
          : 'Revisa la distancia y la velocidad'
      break
    case 2:
      inputs = (
        <>
          {field('Texto o enlace', 0, 'text')}
          {first && image && (
            <>
              <img src={image} alt="Código QR" />
              <a className="link" href={image} download="bloq.png">
                Descargar PNG
              </a>
            </>
          )}
        </>
      )
      break
    case 3:
      inputs = (
        <>
          {field('Longitud', 0)}
          {unit(1)}
          {unit(2)}
        </>
      )
      result = number((first * units[second]) / units[third]) + ' ' + third
      break
    case 4:
      inputs = (
        <>
          {field('Porcentaje', 0)}
          {field('Cantidad', 1)}
        </>
      )
      result = number((first * second) / 100)
      break
    case 5:
      inputs = (
        <>
          <label>
            Longitud: {first}
            <input
              type="range"
              min="10"
              max="64"
              value={first}
              onChange={(event) => {
                update(0)(event)
                generate(randomPassword(+event.target.value))
              }}
            />
          </label>
          <button
            className="primary"
            onClick={() => {
              generate(randomPassword(+first))
              copy(false)
            }}
          >
            Generar otra
          </button>
        </>
      )
      result = password
      break
    case 6:
    case 9:
      inputs = <textarea rows="6" placeholder="Pega tu texto aquí…" value={first} onChange={update(0)} />
      if (mode === 6)
        result = `${first.trim() ? first.trim().split(/\s+/).length : 0} palabras · ${[...first].length} caracteres`
      else if (first) {
        try {
          result = JSON.stringify(JSON.parse(first), null, 2)
        } catch {
          result = 'JSON no válido'
        }
      }
      break
    case 7:
      inputs = (
        <>
          {field('Inicio', 0, 'date')}
          {field('Fin', 1, 'date')}
        </>
      )
      if (first && second) result = Math.abs(new Date(first) - new Date(second)) / 86400000 + ' días'
      break
    case 8:
      inputs = field('Marca de tiempo (segundos)', 0)
      result = new Date(first * 1000).toLocaleString('es')
      break
    case 10:
      inputs = field('Elige un color', 0, 'color')
      result =
        first +
        ' · rgb(' +
        first
          .slice(1)
          .match(/../g)
          .map((pair) => parseInt(pair, 16))
          .join(', ') +
        ')'
  }
  return (
    <div className="utility">
      {inputs}
      {result && (
        <>
          <output>{result}</output>
          <button
            className="link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(result)
                copy(true)
              } catch {
                copy('error')
              }
            }}
          >
            <Copy />
            {copied === 'error' ? 'Selecciona el resultado para copiar' : copied ? 'Copiado' : 'Copiar'}
          </button>
        </>
      )}
    </div>
  )
}
export default function Tools({ initial }) {
  const transitions = useTransitions()
  const [selected, choose] = useState(initial)
  if (selected)
    return (
      <motion.div {...(initial ? {} : transitions.content)} className={initial ? '' : 'box pad'}>
        {!initial && (
          <button className="link" onClick={() => choose('')}>
            <ArrowLeft />
            Herramientas
          </button>
        )}
        <h2>{selected}</h2>
        <Utility name={selected} />
      </motion.div>
    )
  return (
    <div className="toolGrid">
      {tools.map(([name, Icon]) => (
        <button className="box pad" key={name} onClick={() => choose(name)}>
          <Tile name="tools" Icon={Icon} />
          {name}
          <ArrowUpRight size={16}/>
        </button>
      ))}
    </div>
  )
}
