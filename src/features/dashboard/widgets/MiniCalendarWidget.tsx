import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Card } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { LOCALE } from '@/config/locale'
import { calendarItemsOn } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import { addDaysISO, formatTime, inWeekOrder, todayISO, toISODateInTZ, weekLead } from '@/lib/format'
import { moonDay, moonDayLabel, principalPhasesBetween } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { DayDialog } from '@/features/day/DayDialog'
import { MoonDialog } from '@/features/moon/MoonDialog'
import { phaseColor, useMoonPrefs } from '@/features/moon/MoonPanel'

const monthFmt = new Intl.DateTimeFormat(LOCALE.language, {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const longFmt = new Intl.DateTimeFormat(LOCALE.language, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** Mini calendário mensal: dias com compromissos, fase da Lua em todos os dias, na cor escolhida para cada fase no painel da Lua (1º dia de cada fase com anel discreto) e acesso à mini página do dia. */
export function MiniCalendarWidget() {
  const today = todayISO()
  const [month, setMonth] = useState(today.slice(0, 7))
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [moonAt, setMoonAt] = useState<Date | null>(null)
  const { data } = useCalendarData()
  const moonPrefs = useMoonPrefs().value

  const first = `${month}-01`
  const [y, m] = month.split('-').map(Number) as [number, number]
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const last = `${month}-${String(daysInMonth).padStart(2, '0')}`
  const lead = weekLead(first)
  const phases = useMemo(() => principalPhasesBetween(first, last, toISODateInTZ), [first, last])
  const busy = useMemo(() => {
    const s = new Set<string>()
    for (let d = 0; d < daysInMonth; d++) {
      const iso = addDaysISO(first, d)
      if (calendarItemsOn(data, iso, 'mes').length) s.add(iso) // o mini calendário é uma visão mensal
    }
    return s
  }, [data, first, daysInMonth])

  const shift = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1))
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <Card icon="moon-star" title="Calendário" action={{ label: 'Abrir', to: '/calendario' }}>
      <div className="minical">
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
        {inWeekOrder(WEEK).map((w, i) => (
          <span key={i} aria-hidden="true">
            {w}
          </span>
        ))}
      </div>
      <div className="minical-grid grid grid-cols-7 gap-0.5" role="grid" aria-label="Dias do mês">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const iso = addDaysISO(first, i)
          const moon = moonDay(iso, phases)
          const moonLabel = moonDayLabel(moon, formatTime)
          return (
            <div key={iso} className="minical-cell">
              <button
                type="button"
                onClick={() => setOpenDay(iso)}
                className={cn('minical-day', iso === today && 'is-today')}
                aria-label={`${longFmt.format(new Date(iso + 'T12:00:00Z'))}${busy.has(iso) ? ', com compromissos' : ''}${moon.exact ? `, ${moon.exact.name} às ${formatTime(moon.exact.at)}` : ''}`}
                aria-current={iso === today ? 'date' : undefined}
              >
                {i + 1}
                {busy.has(iso) && <span className="minical-dot" aria-hidden="true" />}
              </button>
              <button
                type="button"
                className={cn('minical-moon', moon.exact && 'is-principal')}
                style={{ '--c': phaseColor(moonPrefs, moon.name) } as React.CSSProperties}
                onClick={() => setMoonAt(moon.exact?.at ?? new Date(iso + 'T12:00:00-03:00'))}
                aria-label={`${moonLabel}: ver detalhes`}
                title={moonLabel}
              >
                <MoonPhaseIcon phase={moon.phase} />
              </button>
            </div>
          )
        })}
      </div>
      </div>
      <DayDialog date={openDay} onOpenChange={(o) => !o && setOpenDay(null)} />
      {moonAt && <MoonDialog open onOpenChange={(o) => !o && setMoonAt(null)} date={moonAt} />}
    </Card>
  )
}
