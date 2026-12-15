import data from '../data/planetaryConstants.json'
import { meanMotion, type Elements, type Satellite } from '../utils/orbitalCalculations'
export const ids = [
  'Mercury',
  'Venus',
  'Earth',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Sun',
  'Moon',
  'Io',
  'Europa',
  'Ganymede',
  'Callisto',
  'Phobos',
  'Deimos',
  'Titan',
  'Enceladus',
  'Triton',
  'Ceres',
  'Eris',
  'Makemake',
  'Haumea',
  'Vesta',
  'Pallas',
  '1P',
  '67P',
  'L1',
  'L2',
  'L3',
  'L4',
  'L5',
]
const facts = [
  'Es el planeta más cercano al Sol y el más pequeño del sistema solar.',
  'Su atmósfera atrapa tanto calor que su superficie es más caliente que la de Mercurio.',
  'Los océanos cubren alrededor del 71 % de su superficie.',
  'El óxido de hierro de su superficie le da su característico tono rojizo.',
  'La Gran Mancha Roja es una tormenta gigantesca que lleva siglos activa.',
  'Sus anillos están compuestos principalmente por partículas de hielo.',
  'Su eje está tan inclinado que parece girar de costado.',
  'Sus vientos pueden superar los 2.000 kilómetros por hora.',
]
const colors = ['#a49d97', '#f9bb64', '#338afa', '#ef6746', '#de9563', '#ffd262', '#6ed7dc', '#5770ff']
const names = [
  'Mercurio',
  'Venus',
  'Tierra',
  'Marte',
  'Júpiter',
  'Saturno',
  'Urano',
  'Neptuno',
  'Plutón',
  'Sol',
  'Luna',
  'Ío',
  'Europa',
  'Ganímedes',
  'Calisto',
  'Fobos',
  'Deimos',
  'Titán',
  'Encélado',
  'Tritón',
  'Ceres',
  'Eris',
  'Makemake',
  'Haumea',
  'Vesta',
  'Palas',
  '1P/Halley',
  '67P/Churyumov-Gerasimenko',
]
type Physical = {
  radius: number
  equator?: number
  mass?: number
  density?: number
  spin?: number
  period?: number
  gravity?: number
  escape?: number
  moons?: number
  gm?: number
}
const extra: Record<string, Physical> = {
  Sun: { radius: 695700, mass: 1.9885e30, density: 1.408, gravity: 274, escape: 617.7, spin: 360 / 14.1844 },
  Ceres: { radius: 469.7, density: 2.162, gm: 62.6284, spin: 9.07417 / 24, moons: 0 },
  Pallas: { radius: 256.5, density: 2.89, gm: 13.63, spin: 7.8132214 / 24 },
  Vesta: { radius: 261.385, density: 3.46, gm: 17.2882844, spin: 5.3421276322 / 24 },
  Eris: { radius: 1200, spin: 25.9 / 24, moons: 1 },
  Makemake: { radius: 715, spin: 22.8266 / 24, moons: 1 },
  Haumea: { radius: 870, spin: 3.9154 / 24, moons: 2 },
  '1P': { radius: 5.5 },
  '67P': { radius: 1.7, density: 0.533, gm: 662.2e-9, spin: 12.76129 / 24 },
}
const axes = [
  0.38709927, 0.72333566, 1.00000261, 1.52371034, 5.202887, 9.536676, 19.189165, 30.069923, 39.482117,
]
const ecc = [
  0.20563593, 0.00677672, 0.01671123, 0.0933941, 0.04838624, 0.05386179, 0.04725744, 0.00859048, 0.2488273,
]
const inclination = [7.00498, 3.39468, 0, 1.84969, 1.3044, 2.48599, 0.77264, 1.77004, 17.14001]
const tilt = [0.034, 177.36, 23.44, 25.19, 3.13, 26.73, 97.77, 28.32, 122.53, 7.25, 6.68]
const atmosphere = [
  'Exosfera: O, Na, H, He, K',
  'CO₂ y N₂',
  'N₂ y O₂',
  'CO₂, N₂ y Ar',
  'H₂ y He',
  'H₂ y He',
  'H₂, He y CH₄',
  'H₂, He y CH₄',
  'N₂, CH₄ y CO',
  'H y He (plasma)',
  'Exosfera: He, Ne y Ar',
]
const missions = [
  'MESSENGER · BepiColombo',
  'Mariner 10 · Magellan',
  'Landsat · Terra',
  'Viking · Perseverance',
  'Galileo · Juno',
  'Voyager · Cassini',
  'Voyager 2',
  'Voyager 2',
  'New Horizons',
  'Parker Solar Probe · SOHO',
  'Apollo · LRO',
  'Galileo · Juno',
  'Galileo · Europa Clipper',
  'Galileo · JUICE',
  'Galileo · JUICE',
  'Viking · Mars Express',
  'Viking · Mars Express',
  'Cassini–Huygens',
  'Cassini',
  'Voyager 2',
  'Dawn',
  null,
  null,
  null,
  'Dawn',
  null,
  'Giotto',
  'Rosetta · Philae',
]
const sizes = [
  0.59, 0.83, 0.92, 0.73, 1.92, 1.47, 1.27, 1.22, 0.48, 2.3, 0.239, 0.17, 0.15, 0.21, 0.19, 0.095, 0.075,
  0.23, 0.11, 0.18, 0.29, 0.41, 0.35, 0.34, 0.21, 0.21, 0.14, 0.12,
]
const distances = [
  4.4, 7.5, 10.8, 14, 19.5, 25.5, 31.5, 37, 42, 0, 1.84, 2.48, 2.98, 3.54, 4.15, 1.1, 1.49, 4.15, 3.45, 2.06,
]
export const catalog = ids.map((id, index) => {
  const satellite: Satellite | undefined = data.moons[id as keyof typeof data.moons]
  const minor: Elements | undefined = data.minor[id as keyof typeof data.minor]
  const physical: Physical = {
    ...(data.planets[id as keyof typeof data.planets] ?? satellite ?? extra[id] ?? { radius: 0 }),
  }
  if (physical.gm) {
    physical.mass = physical.gm / 6.6743e-20
    physical.escape = Math.sqrt((2 * physical.gm) / physical.radius)
    physical.gravity = (1000 * physical.gm) / physical.radius ** 2
  }
  if (satellite) {
    physical.spin = id === 'Moon' ? 27.321661 : 360 / data.poles[id as keyof typeof data.poles][5]
    physical.period = Math.abs(physical.spin)
  }
  if (minor) physical.period = (2 * Math.PI) / meanMotion(minor.axis)
  const kind =
    index < 4
      ? 'Planeta rocoso'
      : index < 6
        ? 'Gigante gaseoso'
        : index < 8
          ? 'Gigante helado'
          : index === 9
            ? 'Estrella'
            : satellite
              ? 'Satélite natural'
              : index < 24
                ? 'Planeta enano'
                : index < 26
                  ? 'Asteroide'
                  : index < 28
                    ? 'Cometa periódico'
                    : 'Punto de Lagrange · Sol–Tierra'
  const model =
    index < 15
      ? 'Astronomy Engine'
      : index < 20
        ? 'Aprox. · elementos medios JPL'
        : index < 28
          ? 'Aprox. · Kepler / JPL'
          : 'Aprox. · equilibrio instantáneo'
  return {
    id,
    index,
    fact: facts[index],
    color: colors[index],
    name: names[index] ?? id,
    kind,
    model,
    physical,
    satellite,
    minor,
    parent: satellite ? ids.indexOf(satellite.parent) : -1,
    axis: axes[index] ?? minor?.axis,
    e: ecc[index] ?? minor?.e ?? satellite?.e,
    i: inclination[index] ?? minor?.i ?? satellite?.i,
    tilt: tilt[index],
    atmosphere: atmosphere[index] ?? (id === 'Titan' ? 'N₂ y CH₄' : undefined),
    temperature: [167, 464, 15, -65, -110, -140, -195, -200, -225, 5500][index],
    mission: missions[index],
    size: sizes[index] ?? 0.055,
    distance: distances[index],
  }
})
export type Entry = (typeof catalog)[number]
