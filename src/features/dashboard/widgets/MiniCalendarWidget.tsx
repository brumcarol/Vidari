import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { Card } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { LOCALE } from '@/config/locale'
import { eventsOn } from '@/domain/day'
import { addDaysISO, todayISO, toISODateInTZ, weekdayOfISO } from '@/lib/format'
import { moonIllumination, moonPhase, moonPhaseName, principalPhasesBetween } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { DayDialog } from '@/features/day/DayDialog'
import { MoonDialog } from '@/features/moon/MoonDialog'

const monthFmt = new Intl.DateTimeFormat(LOCALE.language, { month: 'long', year: 'numeric', timeZone: 'UTC' })
const longFmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const PHASE_FRACTION = { 'Lua nova': 0, 'Quarto crescente': 0.25, 'Lua cheia': 0.5, 'Quarto minguante': 0.75 } as const

/** Mini calendário mensal: dias com compromissos, fase da Lua em todos os dias (principais em destaque) e acesso à mini página do dia. */
export function MiniCalendarWidget() {
  const today = todayISO()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [moonAt, setMoonAt] = useState<Date | null>(null)
  const eventsData = useCollection('events').data

  const first = `${month}-01`
  const [y, m] = month.split('-').map(Number) as [number, number]
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const last = `${month}-${String(daysInMonth).padStart(2, '0')}`
  const lead = weekdayOfISO(first)
  const phases = useMemo(() => principalPhasesBetween(first, last, toISODateInTZ), [first, last])
  const busy = useMemo(() => {
    const events = eventsData ?? []
    const s = new Set<string>()
    for (let d = 0; d < daysInMonth; d++) {
      const iso = addDaysISO(first, d)
      if (eventsOn(events, iso, 'mes').length) s.add(iso) // o mini calendário é uma visão mensal
    }
    return s
  }, [eventsData, first, daysInMonth])

  const shift = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1))
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <Card icon="moon-star" title="Calendário" action={{ label: 'Abrir', to: '/calendario' }}>
      <div className="mb-1.5 flex items-center justify-between">
        <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Mês anterior">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold first-letter:uppercase" aria-live="polite">
          {monthFmt.format(new Date(first + 'T12:00:00Z'))}
        </span>
        <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label="Próximo mês">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-[0.6875rem] text-muted" role="row">
        {WEEK.map((w, i) => (
          <span key={i} aria-hidden="true">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5" role="grid" aria-label="Dias do mês">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const iso = addDaysISO(first, i)
          const principal = phases.get(iso)
          const noon = new Date(iso + 'T12:00:00Z')
          const frac = principal ? PHASE_FRACTION[principal.name] : moonPhase(noon)
          const moonName = principal?.name ?? moonPhaseName(frac)
          const moonLabel = `${moonName}, ${Math.round(moonIllumination(frac) * 100)}% iluminada`
          return (
            <div key={iso} className="minical-cell">
              <button
                type="button"
                onClick={() => setOpenDay(iso)}
                className={cn('minical-day', iso === today && 'is-today')}
                aria-label={`${longFmt.format(new Date(iso + 'T12:00:00Z'))}${busy.has(iso) ? ', com compromissos' : ''}${principal ? `, ${principal.name}` : ''}`}
                aria-current={iso === today ? 'date' : undefined}
              >
                {i + 1}
                {busy.has(iso) && <span className="minical-dot" aria-hidden="true" />}
              </button>
              <button
                type="button"
                className={cn('minical-moon', principal && 'is-principal')}
                onClick={() => setMoonAt(principal?.at ?? noon)}
                aria-label={`${moonLabel}: ver detalhes`}
                title={moonLabel}
              >
                <MoonPhaseIcon phase={frac} />
              </button>
            </div>
          )
        })}
      </div>
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
      {moonAt && <MoonDialog open onOpenChange={(o) => !o && setMoonAt(null)} date={moonAt} />}
    </Card>
  )
}
