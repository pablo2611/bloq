import React, { useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { AstroTime, Illumination, Body } from 'astronomy-engine'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import * as Three from 'three'
import { Stage, Bricks } from '../../../blocks'
import { lunarTiles, lunarView } from './MoonModel'
import { local, useSky, seek } from '../../store/observatoryStore'
import { observer } from '../../services/astronomyService'
type Cell = { offset: number; ms: number; view: ReturnType<typeof lunarView>; percent: number }
const MonthModels = React.memo(function MonthModels({ cells, rows }: { cells: Cell[]; rows: number }) {
  const { width, height } = useThree((state) => state.viewport)
  const template = useMemo(() => lunarTiles(7), [])
  const material = useMemo(
    () =>
      new Three.ShaderMaterial({
        uniforms: { light: { value: Array.from({ length: 31 }, () => new Three.Vector3()) } },
        vertexShader: `uniform vec3 light[31]; varying vec3 tint;
      void main(){vec3 direction=light[gl_InstanceID/${template.length}];
      vec3 norm=normalize(mat3(instanceMatrix)*normal);
      tint=instanceColor*(.075+1.15*max(0.,dot(norm,direction)));
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);
      #include <colorspace_fragment>
    }`,
      }),
    [template],
  )
  React.useEffect(() => () => material.dispose(), [material])
  const cores = React.useRef<Three.InstancedMesh>(null!)
  const scale = Math.min(width / 7, height / rows) * 0.303
  const centers = useMemo(
    () =>
      cells.map(
        ({ offset }) =>
          new Three.Vector3(
            (((offset % 7) - 3) * width) / 7,
            height / 2 - ((Math.floor(offset / 7) + 0.37) * height) / rows,
            0,
          ),
      ),
    [cells, width, height, rows],
  )
  React.useLayoutEffect(() => {
    const transform = new Three.Matrix4().makeScale(scale, scale, scale)
    cells.forEach(({ view }, index) => {
      material.uniforms.light.value[index].copy(view.faceLight)
      cores.current.setMatrixAt(index, transform.setPosition(centers[index]))
    })
    cores.current.count = cells.length
    cores.current.instanceMatrix.needsUpdate = true
    cores.current.computeBoundingSphere()
  }, [centers, cells, material, scale])
  const pieces = useMemo(
    () =>
      cells.flatMap(({ view }, index) =>
        template.map((piece) => ({
          ...piece,
          at: new Three.Vector3(...piece.at)
            .applyQuaternion(view.face)
            .multiplyScalar(scale)
            .add(centers[index])
            .toArray(),
          size: new Three.Vector3(...piece.size).multiplyScalar(scale).toArray(),
          rotation: piece.rotation!.clone().premultiply(view.face),
        })),
      ),
    [centers, cells, scale, template],
  )
  return (
    <>
      <ambientLight intensity={0.24} />
      <instancedMesh args={[undefined, undefined, 31]} ref={cores}>
        <sphereGeometry args={[1 - 1.26 / 7, 32, 24]} />
        <meshStandardMaterial color="#606579" />
      </instancedMesh>
      <Bricks pieces={pieces} material={material} />
    </>
  )
})
export const LunarCalendar = React.memo(function LunarCalendar() {
  const place = useSky((state) => state.place),
    date = local(
      useSky((state) => local(state.ms, state.place).startOf('day').toMillis()),
      place,
    ),
    start = date.startOf('month').toMillis()
  const cells = useMemo(() => {
    const month = local(start, place),
      site = observer(place)
    return Array.from({ length: month.daysInMonth! }, (_, index) => {
      const noon = month.plus({ days: index }).set({ hour: 12 }),
        time = new AstroTime(noon.toJSDate())
      return {
        ms: noon.toMillis(),
        offset: month.weekday - 1 + index,
        view: lunarView(time, site),
        percent: Math.round(Illumination(Body.Moon, time).phase_fraction * 100),
      }
    })
  }, [start, place])
  const rows = Math.ceil((cells.at(-1)!.offset + 1) / 7)
  return (
    <section className="box pad obs-month">
      <h2 className="row">
        <CalendarDays />
        Calendario lunar
      </h2>
      <div className="between">
        <button aria-label="Mes anterior" onClick={() => seek(date.minus({ months: 1 }).toMillis())}>
          <ChevronLeft size={18} />
        </button>
        <b>{date.toFormat('LLLL yyyy')}</b>
        <button aria-label="Mes siguiente" onClick={() => seek(date.plus({ months: 1 }).toMillis())}>
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="obs-week">
        {'LMXJVSD'.split('').map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="obs-days" style={{ height: rows * 63, gridTemplateRows: `repeat(${rows},1fr)` }}>
        <Stage orthographic interactive={false} label="Fases lunares mensuales en 3D">
          <MonthModels cells={cells} rows={rows} />
        </Stage>
        {cells.map(({ offset, ms, percent }, index) => (
          <button
            key={ms}
            style={{ gridRow: Math.floor(offset / 7) + 1, gridColumn: (offset % 7) + 1 }}
            title={`${percent} % iluminada`}
            aria-label={`Día ${index + 1} · ${percent} %`}
            aria-pressed={index + 1 === date.day}
            onClick={() => seek(ms)}
          >
            {index + 1}
          </button>
        ))}
      </div>
      <small>Vista a las 12:00 locales · selecciona un día para ir al mediodía.</small>
    </section>
  )
})
