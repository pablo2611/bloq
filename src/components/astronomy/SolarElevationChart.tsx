import React, { useState, useMemo } from 'react'
import { DateTime } from 'luxon'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  usePlotArea,
} from 'recharts'
import { ChartSpline } from 'lucide-react'
import { useSky, local, seek } from '../../store/observatoryStore'
import { type Daily, civilDay, duration } from '../../services/astronomyService'
function TimeMarker({ daily }: { daily: Daily }) {
  const ms = useSky((state) => state.ms)
  const area = usePlotArea()
  if (!area || ms < daily.start || ms > daily.end) return null
  const position = area.x + (area.width * (ms - daily.start)) / (daily.end - daily.start)
  return (
    <line
      x1={position}
      x2={position}
      y1={area.y}
      y2={area.y + area.height}
      stroke="var(--blue)"
      strokeWidth={2}
      pointerEvents="none"
    />
  )
}
export const SolarElevationChart = React.memo(function SolarElevationChart({ daily }: { daily: Daily }) {
  const place = useSky((state) => state.place),
    [compare, setCompare] = useState('')
  const other = useMemo(() => {
    const date = DateTime.fromISO(compare, { zone: place.timezone })
    return date.isValid && date.year >= 1900 && date.year <= 2100
      ? civilDay(date.startOf('day').toMillis(), place)
      : null
  }, [compare, place])
  const { series, blocks } = useMemo(() => {
    const blocks: { start: number; end: number; color: string }[] = []
    const times = new Map(other?.path.map((row) => [local(row.ms, place).toFormat('HH:mm'), row]))
    const series = daily.path.map((row) => {
      const color = row.height >= -0.833 ? '#ffcb51' : row.height >= -18 ? '#ad80ed' : '#495aab'
      if (blocks.at(-1)?.color !== color) blocks.push({ start: row.ms, end: row.ms, color })
      blocks.at(-1)!.end = Math.min(daily.end, row.ms + 600000)
      const label = local(row.ms, place).toFormat('HH:mm')
      const comparison = times.get(label)
      return {
        ms: row.ms,
        solar: +row.height.toFixed(2),
        lunar: +row.lunar.geometric.toFixed(2),
        compare: comparison ? +comparison.height.toFixed(2) : null,
        compareMoon: comparison ? +comparison.lunar.geometric.toFixed(2) : null,
      }
    })
    return { series, blocks }
  }, [daily, other, place])
  const clock = (value: number) => local(value, place).toFormat('HH:mm')
  return (
    <section className="box pad obs-chart">
      <div className="between">
        <h2 className="row">
          <ChartSpline />
          Elevación solar y lunar
        </h2>
        <label>
          Comparar{' '}
          <input
            aria-label="Comparar fecha"
            type="date"
            min="1900-01-01"
            max="2100-12-31"
            value={compare}
            onChange={(event) => setCompare(event.target.value)}
          />
        </label>
      </div>
      <div className="obs-legend">
        {['Sol', 'Luna', 'Día', 'Crepúsculo', 'Noche'].map((name, index) => (
          <span key={name}>
            <i style={{ background: ['#ed991c', '#4280ef', '#ffda82', '#ad80ed', '#495aab'][index] }} />
            {name}
          </span>
        ))}
        <small>{(daily.end - daily.start) / 3600000} h locales · altura geométrica</small>
      </div>
      <div style={{ height: 226 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={series}
            onClick={(event) => {
              if (event.activeLabel !== undefined) seek(Number(event.activeLabel))
            }}
            margin={{ right: 21, top: 12 }}
          >
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis
              dataKey="ms"
              type="number"
              domain={['dataMin', 'dataMax']}
              ticks={Array.from(
                { length: 7 },
                (_, index) => daily.start + (index * (daily.end - daily.start)) / 6,
              )}
              tickFormatter={clock}
              fontSize={11}
              stroke="var(--muted)"
            />
            <YAxis
              unit="°"
              width={40}
              domain={[-90, 90]}
              ticks={[-90, -45, 0, 45, 90]}
              fontSize={11}
              stroke="var(--muted)"
            />
            {blocks.map((block) => (
              <ReferenceArea
                key={block.start}
                x1={block.start}
                x2={block.end}
                fill={block.color}
                fillOpacity={0.16}
              />
            ))}
            <Tooltip
              labelFormatter={(value) => clock(Number(value))}
              contentStyle={{ background: 'var(--panel)', borderRadius: 12, borderColor: 'var(--line)' }}
            />
            <Line
              dataKey="solar"
              name="Sol"
              unit="°"
              stroke="#ed991c"
              strokeWidth={3}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="lunar"
              name="Luna"
              unit="°"
              stroke="#4280ef"
              strokeWidth={2.5}
              dot={false}
              isAnimationActive={false}
            />
            {other && (
              <Line
                name={'Luna · ' + compare}
                dataKey="compareMoon"
                unit="°"
                stroke="#4280ef"
                strokeDasharray="5 3"
                dot={false}
                isAnimationActive={false}
              />
            )}
            {other && (
              <Line
                name={'Sol · ' + compare}
                dataKey="compare"
                unit="°"
                stroke="#ed991c"
                strokeDasharray="5 3"
                dot={false}
                isAnimationActive={false}
              />
            )}
            <ReferenceLine y={0} stroke="var(--muted)" />
            <TimeMarker daily={daily} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {other && (
        <small>
          Luz diurna · {duration(daily.daylight)} frente a {duration(other.daylight)} el {compare}. Líneas
          discontinuas: comparación a la misma hora local.
        </small>
      )}
    </section>
  )
})
