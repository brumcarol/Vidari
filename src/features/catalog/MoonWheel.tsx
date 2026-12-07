import { useMemo, useState } from 'react'
import { Checkbox, Segmented } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { contrastRatio } from '@/design-system/theme/engine'
import type { CalendarItem } from '@/domain/calendar'
import { daysBetween, monthEndOf, monthStartOf } from '@/domain/habits'
import { formatTime, toISODateInTZ } from '@/lib/format'
import { moonDay, moonDayLabel, principalPhasesBetween, type MoonDay, type MoonPhaseName } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { PHASES, phaseColor, useMoonPrefs } from '../moon/MoonPanel'
import { capitalize, monthFmt, noon, itemStyle } from '../calendar/shared'
import { Nav } from '../habits/views'

/** Com 4 fases, cada fase principal vai até a próxima (nova, crescente, cheia, minguante). */
const FOUR: Record<MoonPhaseName, { name: MoonPhaseName; label: string; at: number }> = {
  'Lua nova': { name: 'Lua nova', label: 'Lua nova', at: 0 },
  'Lua crescente': { name: 'Lua nova', label: 'Lua nova', at: 0 },
  'Quarto crescente': { name: 'Quarto crescente', label: 'Lua crescente', at: 0.25 },
  'Crescente gibosa': { name: 'Quarto crescente', label: 'Lua crescente', at: 0.25 },
  'Lua cheia': { name: 'Lua cheia', label: 'Lua cheia', at: 0.5 },
  'Minguante gibosa': { name: 'Lua cheia', label: 'Lua cheia', at: 0.5 },
  'Quarto minguante': { name: 'Quarto minguante', label: 'Lua minguante', at: 0.75 },
  'Lua minguante': { name: 'Quarto minguante', label: 'Lua minguante', at: 0.75 },
}

/** Letra branca ou escura, a que ler melhor sobre a cor da fase. */
const inkOn = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) && contrastRatio(c, '#ffffff') < contrastRatio(c, '#2a2140') ? '#2a2140' : '#ffffff')

type Day = { iso: string; moon: MoonDay; items: CalendarItem[] }
type Block = { key: string; name: MoonPhaseName; label: string; at: number; days: Day[] }

/**
 * Roda lunar: o mês dividido nas fases da Lua, cada fase num bloco da cor escolhida para ela no painel da Lua.
 * Dentro do bloco, os dias da fase (tocar abre o dia) e o que está marcado neles, com o quadradinho.
 * Dá para ver as 8 fases ou só as 4 principais.
 */
export function MoonWheelView({
  date,
  today,
  onDate,
  itemsOn,
  onOpenDay,
  onOpenMoon,
  onOpenItem,
  onToggle,
  phases: phasesProp,
  onPhases,
}: {
  date: string
  today: string
  onDate: (iso: string) => void
  itemsOn: (iso: string) => CalendarItem[]
  onOpenDay: (iso: string) => void
  onOpenMoon: (at: Date) => void
  onOpenItem: (item: CalendarItem, iso: string) => void
  onToggle?: (item: CalendarItem, iso: string, done: boolean) => void
  phases?: 4 | 8
  onPhases?: (n: 4 | 8) => void
}) {
  const { value: prefs } = useMoonPrefs()
  const [localPhases, setLocalPhases] = useState<4 | 8>(8)
  const count = phasesProp ?? localPhases
  const setCount = (n: 4 | 8) => (onPhases ? onPhases(n) : setLocalPhases(n))
  const first = monthStartOf(date)
  const last = monthEndOf(date)
  const exact = useMemo(() => principalPhasesBetween(first, last, toISODateInTZ), [first, last])
  const days = useMemo<Day[]>(() => daysBetween(first, last).map((iso) => ({ iso, moon: moonDay(iso, exact), items: itemsOn(iso) })), [first, last, exact, itemsOn])
  const blocks = useMemo(() => {
    const out: Block[] = []
    for (const d of days) {
      const g = count === 4 ? FOUR[d.moon.name] : { name: d.moon.name, label: d.moon.name, at: PHASES.find((p) => p.name === d.moon.name)!.at }
      const prev = out[out.length - 1]
      if (prev && prev.name === g.name) prev.days.push(d)
      else out.push({ key: `${g.name}-${d.iso}`, ...g, days: [d] })
    }
    return out
  }, [days, count])
  const shift = (d: number) => {
    const [y, m] = first.split('-').map(Number) as [number, number]
    onDate(new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 10))
  }
  const range = (b: Block) => {
    const a = Number(b.days[0]!.iso.slice(8))
    const z = Number(b.days[b.days.length - 1]!.iso.slice(8))
    return a === z ? `dia ${a}` : `${a} a ${z}`
  }

  return (
    <section className="card min-w-0">
      <Nav
        label={capitalize(monthFmt.format(noon(first)))}
        onPrev={() => shift(-1)}
        onNext={() => shift(1)}
        prevLabel="Mês anterior"
        nextLabel="Próximo mês"
        extra={
          <span className="ml-auto flex items-center gap-2">
            {(today < first || today > last) && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDate(today)}>
                Este mês
              </button>
            )}
            <Segmented
              label="Fases da Lua"
              value={String(count) as '4' | '8'}
              options={[
                { value: '4', label: '4 fases' },
                { value: '8', label: 'Todas as 8' },
              ]}
              onChange={(v) => setCount(v === '4' ? 4 : 8)}
            />
          </span>
        }
      />
      <p className="mb-2 mt-1 text-xs text-muted">A cor de cada fase você escolhe no painel da Lua (toque na Lua do topo).</p>
      <div className={cn('phase-grid', count === 4 && 'is-four')} role="list" aria-label={`Fases da Lua em ${monthFmt.format(noon(first))}`}>
        {blocks.map((b) => {
          const c = phaseColor(prefs, b.name)
          const ink = inkOn(c)
          const hit = b.days.find((d) => d.moon.exact)?.moon.exact
          const items = b.days.flatMap((d) => d.items.map((it) => ({ it, iso: d.iso })))
          return (
            <div key={b.key} role="listitem" className="phase-block" style={{ '--ph': c, '--ph-ink': ink } as React.CSSProperties}>
              <div className="phase-head">
                <MoonPhaseIcon phase={b.at} className="phase-moon" />
                <span className="flex min-w-0 flex-col">
                  <b>{b.label}</b>
                  <small>{range(b)}</small>
                </span>
              </div>
              {hit && (
                <button type="button" className="phase-exact" onClick={() => onOpenMoon(hit.at)}>
                  {hit.name} {hit.name.startsWith('Lua') ? 'exata' : 'exato'} dia {toISODateInTZ(hit.at).slice(8).replace(/^0/, '')} às {formatTime(hit.at)}
                </button>
              )}
              <div className="phase-days">
                {b.days.map(({ iso, moon, items: its }) => {
                  const label = `Dia ${Number(iso.slice(8))}: ${moonDayLabel(moon, formatTime)}${its.length ? ` · ${its.length} ${its.length === 1 ? 'coisa marcada' : 'coisas marcadas'}` : ''}`
                  return (
                    <button key={iso} type="button" className={cn('wheel-day', iso === today && 'is-today', its.length > 0 && 'has-items')} title={label} aria-label={`${label}. Abrir o dia`} onClick={() => onOpenDay(iso)}>
                      {Number(iso.slice(8))}
                    </button>
                  )
                })}
              </div>
              {items.length > 0 && (
                <ul className="phase-items">
                  {items.map(({ it, iso }) => (
                    <li key={`${iso}-${it.key}`} className={cn('phase-it', it.done && 'is-done')} style={itemStyle(it)}>
                      {it.checkable && onToggle && <Checkbox checked={it.done} onChange={(v) => onToggle(it, iso, v)} label={`Concluir: ${it.title}`} />}
                      <button type="button" className="phase-it-title" onClick={() => onOpenItem(it, iso)}>
                        {it.title}
                        <small>
                          dia {Number(iso.slice(8))}
                          {it.start ? ` · ${it.start}` : ''}
                        </small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
