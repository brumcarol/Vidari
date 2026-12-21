import { useMemo, useState } from 'react'
import { Star } from 'lucide-react'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { countdownLabel, daysUntil } from '@/domain/catalog'
import { pillarVar, type PillarKey } from '@/domain/pillars'
import { PRINCIPAL_PHASES, upcomingPhases } from '@/lib/moon'
import { formatTime, toISODateInTZ, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { pillarStyle } from '../calendar/shared'
import { inkOn, phaseColor, useMoonPrefs } from '../moon/MoonPanel'
import { agendaDay, dayWithMonth, shortDay } from './shared'
import { EditPencil } from '../common/EditPencil'

export interface CountdownCandidate {
  /** "e:<id>" (compromisso) ou "t:<id>" (tarefa) */
  key: string
  title: string
  /** próxima data em que acontece */
  date: string
  pillar: PillarKey | null
  origin: string
}

/**
 * Contagem regressiva: os próximos acontecimentos que ela marcar com a estrela,
 * com quantos dias faltam. As fases principais da Lua podem aparecer também.
 */
export function CountdownView({
  candidates,
  marked,
  onMarked,
  showMoon,
  onShowMoon,
  today,
  onOpen, onEdit}: {
  candidates: CountdownCandidate[]
  marked: string[]
  onMarked: (keys: string[]) => void
  showMoon: boolean
  onShowMoon?: (v: boolean) => void
  today: string
  onOpen: (c: CountdownCandidate) => void
  /** o lápis: abre direto o editar */
  onEdit?: (c: CountdownCandidate) => void
}) {
  const [picking, setPicking] = useState(false)
  const { value: moonPrefs } = useMoonPrefs()
  const moon = useMemo(() => {
    if (!showMoon) return []
    const angle = Object.fromEntries(PRINCIPAL_PHASES.map((p) => [p.name, p.angle]))
    return upcomingPhases(new Date()).map((p) => ({ ...p, iso: toISODateInTZ(p.at), phase: (angle[p.name] ?? 0) / 360 }))
  }, [showMoon])
  const chosen = candidates.filter((c) => marked.includes(c.key))
  type Row = { key: string; date: string; node: React.ReactNode; time?: string; style: React.CSSProperties }
  const rows: Row[] = [
    ...chosen.map((c) => ({
      key: c.key,
      date: c.date,
      style: { '--p': c.pillar ? pillarVar(c.pillar) : 'var(--v-brand)' } as React.CSSProperties,
      node: (
        <span className="inline-flex items-center gap-1.5">
          <button type="button" className="cd-title" onClick={() => onOpen(c)}>
            {c.title}
          </button>
          {onEdit && <EditPencil title={c.title} onClick={() => onEdit(c)} />}
        </span>
      ),
    })),
    ...moon.map((m) => ({
      key: `moon-${m.name}`,
      date: m.iso,
      time: formatTime(m.at),
      style: { '--p': phaseColor(moonPrefs, m.name), '--cd-ink': inkOn(phaseColor(moonPrefs, m.name)) } as React.CSSProperties,
      node: (
        <span className="cd-title inline-flex items-center gap-1.5">
          <MoonPhaseIcon phase={m.phase} className="cd-moon" /> {m.name}
        </span>
      ),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const toggle = (key: string) => onMarked(marked.includes(key) ? marked.filter((k) => k !== key) : [...marked, key])

  return (
    <section className="flex min-w-0 flex-col gap-3">
      {rows.length === 0 ? (
        <p className="m-0 py-4 text-center text-sm text-muted">Nada marcado ainda. Toque em “Escolher acontecimentos” e marque com a estrela o que quer acompanhar.</p>
      ) : (
        <ol className="cd-list" aria-label="Contagem regressiva">
          {rows.map((r) => {
            const n = daysUntil(today, r.date)
            return (
              <li key={r.key} className={cn('cd-item', n <= 0 && 'is-today')} style={r.style}>
                <span className="cd-num" aria-hidden="true">
                  <b>{Math.max(0, n)}</b>
                  <span>{n === 1 ? 'dia' : 'dias'}</span>
                </span>
                <span className="flex min-w-0 flex-col">
                  {r.node}
                  <span className="cd-when">
                    {dayWithMonth(r.date)}
                    {r.time ? ` · ${formatHM(r.time)}` : ''} · <b>{countdownLabel(n)}</b>
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-secondary btn-sm" aria-expanded={picking} onClick={() => setPicking((v) => !v)}>
          <Star /> {picking ? 'Fechar a escolha' : 'Escolher acontecimentos'}
        </button>
        {onShowMoon && (
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showMoon} onChange={(e) => onShowMoon(e.target.checked)} /> Mostrar as fases da Lua
          </label>
        )}
      </div>
      {picking && (
        <div className="cd-pick">
          {candidates.length === 0 ? (
            <p className="m-0 text-sm text-muted">Nada com data pela frente.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {candidates.map((c) => {
                const on = marked.includes(c.key)
                return (
                  <li key={c.key} className="agenda-item" style={pillarStyle(c.pillar)}>
                    <button type="button" className={cn('cd-star', on && 'is-on')} aria-pressed={on} aria-label={`${on ? 'Tirar da contagem' : 'Acompanhar na contagem'}: ${c.title}`} onClick={() => toggle(c.key)}>
                      <Star className="h-4 w-4" />
                    </button>
                    <span className="agenda-time">{agendaDay(c.date)}</span>
                    <span className="flex min-w-0 flex-col">
                      <b className="text-sm font-semibold">{c.title}</b>
                      <span className="text-[0.6875rem] text-muted">
                        {shortDay(c.date)} · {c.origin}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
