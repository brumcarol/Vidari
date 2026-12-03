import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'

/**
 * Equilíbrio dos pilares: gráfico de 5 pontas (uma por pilar).
 * Quanto mais longe do centro, mais atenção o pilar recebeu. Os números ficam também na lista ao lado.
 */
export function PillarRadar({ values, label }: { values: Record<PillarKey, number>; label: string }) {
  const max = Math.max(1, ...PILLAR_KEYS.map((k) => values[k]))
  const C = 150
  const R = 100
  const point = (i: number, r: number) => {
    const a = (i / PILLAR_KEYS.length) * 2 * Math.PI - Math.PI / 2
    return [C + Math.cos(a) * r, C + Math.sin(a) * r] as const
  }
  const ring = (f: number) =>
    PILLAR_KEYS.map((_, i) => point(i, R * f))
      .map((p) => p.join(','))
      .join(' ')
  const shape = PILLAR_KEYS.map((k, i) => point(i, R * (values[k] / max)))
  return (
    <div className="radar-wrap">
      <svg viewBox="0 0 300 300" className="radar" role="img" aria-label={label}>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <polygon key={f} points={ring(f)} className="radar-grid" />
        ))}
        {PILLAR_KEYS.map((_, i) => {
          const [x, y] = point(i, R)
          return <line key={i} x1={C} y1={C} x2={x} y2={y} className="radar-grid" />
        })}
        <polygon points={shape.map((p) => p.join(',')).join(' ')} className="radar-shape" />
        {PILLAR_KEYS.map((k, i) => {
          const [x, y] = shape[i]!
          return <circle key={k} cx={x} cy={y} r={5} fill={pillarVar(k)} className="radar-dot" />
        })}
        {PILLAR_KEYS.map((k, i) => {
          const [x, y] = point(i, R + 24)
          return (
            <text key={k} x={x} y={y} textAnchor={x < C - 10 ? 'end' : x > C + 10 ? 'start' : 'middle'} dominantBaseline="middle" className="radar-label">
              {PILLARS[k].name}
            </text>
          )
        })}
      </svg>
      <ul className="radar-list">
        {PILLAR_KEYS.map((k) => (
          <li key={k}>
            <i style={{ background: pillarVar(k) }} aria-hidden="true" />
            <span className="flex-1">{PILLARS[k].name}</span>
            <b className="tabular-nums">{values[k]}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}
