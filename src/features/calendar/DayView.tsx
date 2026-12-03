import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react'
import { Checkbox } from '@/design-system/components'
import { calendarItemsOn, conflictsOf, durationLabel, freeSlots, fromMinutes, layoutDay, toMinutes, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { addDaysISO, formatTime, toISODateInTZ } from '@/lib/format'
import { moonDay, principalPhasesBetween } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { capitalize, longDayFmt, MoonMark, noon, pillarStyle } from './shared'

/** Altura de uma hora na linha do tempo, em px. */
const HOUR = 56
const HOURS = Array.from({ length: 25 }, (_, h) => h)

function useNowMinutes() {
  const read = () => toMinutes(formatTime(new Date()))
  const [now, setNow] = useState(read)
  useEffect(() => {
    const t = setInterval(() => setNow(read()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

/**
 * Visão diária: o dia hora a hora, com os horários livres e os conflitos.
 * O "dia" (início e fim) é escolhido pela usuária e fica salvo.
 */
export function DayView({
  data,
  date,
  today,
  dayStart,
  dayEnd,
  onChangeWindow,
  onDate,
  onOpenMoon,
  onToggle,
  onOpenItem,
  onNewAt,
}: {
  data: CalendarData
  date: string
  today: string
  dayStart: number
  dayEnd: number
  onChangeWindow: (start: number, end: number) => void
  onDate: (iso: string) => void
  onOpenMoon: (at: Date) => void
  onToggle: (item: CalendarItem, date: string, done: boolean) => void
  onOpenItem: (item: CalendarItem, date: string) => void
  onNewAt: (time: string) => void
}) {
  const items = useMemo(() => calendarItemsOn(data, date, 'dia'), [data, date])
  const timed = useMemo(() => layoutDay(items), [items])
  const untimed = items.filter((i) => !i.start)
  const conflicts = useMemo(() => conflictsOf(timed), [timed])
  const free = useMemo(() => freeSlots(timed, dayStart, dayEnd), [timed, dayStart, dayEnd])
  const freeTotal = free.reduce((s, f) => s + f.to - f.from, 0)
  const exact = useMemo(() => principalPhasesBetween(date, date, toISODateInTZ), [date])
  const moon = moonDay(date, exact)
  const now = useNowMinutes()

  // a linha do tempo mostra o seu dia, e se estica se houver algo antes ou depois dele
  const first = Math.min(dayStart, ...timed.map((t) => t.start))
  const last = Math.max(dayEnd, ...timed.map((t) => t.end))
  const fromH = Math.floor(first / 60)
  const toH = Math.min(24, Math.ceil(last / 60))
  const y = (min: number) => ((min - fromH * 60) / 60) * HOUR

  return (
    <div className="cal-layout">
      <section className="card min-w-0">
        <div className="cal-nav">
          <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(date, -1))} aria-label="Dia anterior">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h2 className="cal-title" aria-live="polite">
            {capitalize(longDayFmt.format(noon(date)))}
          </h2>
          <button type="button" className="icon-btn" onClick={() => onDate(addDaysISO(date, 1))} aria-label="Próximo dia">
            <ChevronRight className="h-5 w-5" />
          </button>
          <span className="cal-nav-extra inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
            <MoonMark moon={moon} size="md" onOpen={() => onOpenMoon(moon.exact?.at ?? new Date(date + 'T12:00:00-03:00'))} />
            {moon.exact ? `${moon.exact.name} às ${formatTime(moon.exact.at)}` : moon.name} · {moon.illumination}%
          </span>
          {date !== today && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onDate(today)}>
              Hoje
            </button>
          )}
        </div>

        {conflicts.map((c, i) => (
          <p key={i} role="alert" className="conflict-alert">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Conflito das {fromMinutes(c.from)} às {fromMinutes(c.to)}: “{c.a.title}” e “{c.b.title}” no mesmo horário.
          </p>
        ))}

        <div className="timeline" style={{ height: (toH - fromH) * HOUR }}>
          {HOURS.filter((h) => h >= fromH && h <= toH).map((h) => (
            <div key={h} className="tl-hour" style={{ top: y(h * 60) }}>
              <span>{String(h).padStart(2, '0')}:00</span>
            </div>
          ))}
          {HOURS.filter((h) => h >= fromH && h < toH).map((h) => (
            <button
              key={`n${h}`}
              type="button"
              className="tl-slot"
              style={{ top: y(h * 60), height: HOUR }}
              onClick={() => onNewAt(`${String(h).padStart(2, '0')}:00`)}
              aria-label={`Novo compromisso às ${h}h`}
              tabIndex={-1}
            />
          ))}
          {free.map((f) => (
            <div key={f.from} className="tl-free" style={{ top: y(f.from) + 2, height: y(f.to) - y(f.from) - 4 }}>
              Livre · {fromMinutes(f.from)}–{fromMinutes(f.to)} ({durationLabel(f.to - f.from)})
            </div>
          ))}
          {timed.map((t) => {
            const it = t.item
            const h = Math.max(y(t.end) - y(t.start) - 3, 30)
            return (
              <div
                key={it.key}
                className={cn('tl-item', it.done && 'is-done', t.conflict && 'is-conflict', h < 44 && 'is-short')}
                style={{
                  ...pillarStyle(it.pillar),
                  top: y(t.start) + 1,
                  height: h,
                  left: `calc(var(--tl-left) + (100% - var(--tl-left)) * ${t.col} / ${t.cols})`,
                  width: `calc((100% - var(--tl-left)) / ${t.cols} - 4px)`,
                }}
              >
                {it.checkable && <Checkbox checked={it.done} onChange={(v) => onToggle(it, date, v)} label={`Concluir: ${it.title}`} />}
                <span className="flex min-w-0 flex-col">
                  <button type="button" className="tl-item-title text-left" onClick={() => onOpenItem(it, date)}>
                    {it.title}
                  </button>
                  <span className="tl-item-meta">
                    {fromMinutes(t.start)}
                    {it.end ? `–${it.end}` : ''} · {it.origin}
                  </span>
                </span>
              </div>
            )
          })}
          {date === today && now >= fromH * 60 && now <= toH * 60 && (
            <div className="tl-now" style={{ top: y(now) }} aria-label={`Agora, ${fromMinutes(now)}`}>
              <i />
            </div>
          )}
        </div>
      </section>

      <aside className="flex min-w-0 flex-col gap-5">
        <section className="card">
          <header className="card-head">
            <h2 className="card-title">Resumo do dia</h2>
          </header>
          <div className="grid grid-cols-2 gap-2">
            <Stat value={durationLabel(freeTotal)} label="livres" />
            <Stat value={String(conflicts.length)} label={conflicts.length === 1 ? 'conflito' : 'conflitos'} tone={conflicts.length ? 'late' : undefined} />
            <Stat value={String(timed.length)} label="com horário" />
            <Stat value={String(untimed.length)} label="sem horário" />
          </div>
          <DayWindow start={dayStart} end={dayEnd} onChange={onChangeWindow} />
        </section>
        <section className="card">
          <header className="card-head">
            <h2 className="card-title">Sem horário</h2>
          </header>
          {untimed.length === 0 ? (
            <p className="m-0 text-sm text-muted">Tudo de hoje tem horário.</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {untimed.map((it) => (
                <div key={it.key} className={cn('week-item', it.done && 'is-done')} style={pillarStyle(it.pillar)}>
                  {it.checkable ? <Checkbox checked={it.done} onChange={(v) => onToggle(it, date, v)} label={`Concluir: ${it.title}`} /> : <span className="week-item-dot" aria-hidden="true" />}
                  <span className="flex min-w-0 flex-col">
                    <button type="button" className="week-item-title text-left" onClick={() => onOpenItem(it, date)}>
                      {it.title}
                    </button>
                    <span className="text-[0.6875rem] text-muted">{it.origin}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
        <p className="m-0 text-xs text-muted">
          A visão diária junta compromissos, rotina, hábitos de dias fixos e tarefas de todas as páginas marcadas para aparecer no diário. Itens sem horário de fim contam como {30} minutos. Toque num
          horário vazio para criar um compromisso.
        </p>
      </aside>
    </div>
  )
}

function Stat({ value, label, tone }: { value: string; label: string; tone?: 'late' }) {
  return (
    <div className="stat-box">
      <b className={cn('text-xl tabular-nums', tone === 'late' && 'text-[color:var(--v-status-atrasado)]')}>{value}</b>
      <span className="text-xs text-muted">{label}</span>
    </div>
  )
}

const HOUR_OPTIONS = Array.from({ length: 25 }, (_, h) => h)

function DayWindow({ start, end, onChange }: { start: number; end: number; onChange: (s: number, e: number) => void }) {
  const opt = (h: number) => (
    <option key={h} value={h * 60}>
      {String(h).padStart(2, '0')}h
    </option>
  )
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
      <span>Horários livres contados das</span>
      <select className="select-sm" aria-label="Início do seu dia" value={start} onChange={(e) => onChange(Number(e.target.value), Math.max(end, Number(e.target.value) + 60))}>
        {HOUR_OPTIONS.filter((h) => h < 24).map(opt)}
      </select>
      <span>às</span>
      <select className="select-sm" aria-label="Fim do seu dia" value={end} onChange={(e) => onChange(start, Number(e.target.value))}>
        {HOUR_OPTIONS.filter((h) => h * 60 > start).map(opt)}
      </select>
    </div>
  )
}
