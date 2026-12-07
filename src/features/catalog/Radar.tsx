import { PILLAR_KEYS, PILLARS, pillarVar, type PillarKey } from '@/domain/pillars'

/**
 * Equilíbrio dos pilares: um anel por pilar, na cor dele, com a porcentagem no meio.
 * Com `planned`, a porcentagem é o que foi feito do que estava previsto; sem, é a parte de cada pilar no total feito.
 */
export function PillarRadar({ values, planned, label }: { values: Record<PillarKey, number>; planned?: Record<PillarKey, number>; label: string }) {
  const total = PILLAR_KEYS.reduce((a, k) => a + values[k], 0)
  const pct = (k: PillarKey) => {
    if (planned) return planned[k] ? Math.min(100, Math.round((values[k] / planned[k]) * 100)) : null
    return total ? Math.round((values[k] / total) * 100) : 0
  }
  const rows = PILLAR_KEYS.map((k) => ({ k, p: pct(k) }))
  const ranked = rows.filter((r) => r.p !== null).sort((a, b) => b.p! - a.p!)
  const most = ranked[0]
  const least = ranked[ranked.length - 1]
  const R = 22
  const C = 2 * Math.PI * R
  return (
    <div className="rings-wrap">
      <ul className="rings" aria-label={label}>
        {rows.map(({ k, p }) => {
          const v = p ?? 0
          const desc = planned ? (p === null ? 'nada previsto' : `${values[k]} de ${planned[k]} feitos`) : `${values[k]} feitos`
          return (
            <li key={k} className="pr-ring" style={{ '--p': pillarVar(k) } as React.CSSProperties} aria-label={`${PILLARS[k].name}: ${p === null ? 'nada previsto' : `${v}%`} (${desc})`}>
              <svg viewBox="0 0 60 60" aria-hidden="true">
                <circle cx="30" cy="30" r={R} className="pr-ring-track" />
                {v > 0 && <circle cx="30" cy="30" r={R} className="pr-ring-bar" strokeDasharray={`${(C * v) / 100} ${C}`} transform="rotate(-90 30 30)" />}
                <text x="30" y="34" textAnchor="middle" className="pr-ring-num">
                  {p === null ? '—' : `${v}%`}
                </text>
              </svg>
              <b>{PILLARS[k].name}</b>
              <small>{desc}</small>
            </li>
          )
        })}
      </ul>
      {most && least && most.k !== least.k && most.p! > 0 && (
        <p className="m-0 text-center text-xs text-muted">
          Mais cuidado: <b className="text-ink">{PILLARS[most.k].name}</b>. Menos: <b className="text-ink">{PILLARS[least.k].name}</b>.
        </p>
      )}
    </div>
  )
}
