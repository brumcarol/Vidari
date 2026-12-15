import { useNavigate } from '@tanstack/react-router'
import { Shirt } from 'lucide-react'
import { Checkbox } from '@/design-system/components'
import { planState, PLAN_STATE_LABELS, type PlanState } from '@/domain/wardrobe'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { LookCanvas } from './lookView'
import { WARDROBE_PATH } from './search'
import { useWardrobe } from './useWardrobe'

/** Cor de cada estado no calendário (usado, planejado, não confirmado). */
export const STATE_COLORS: Record<PlanState, string> = { usado: '#2a9d8f', planejado: '#5b3f94', 'nao-confirmado': '#c9a227' }

/**
 * Os looks planejados no Guarda-roupa aparecem no Calendário principal (visão Dia) e na Agenda de hoje (16/12).
 * Ela desliga em qualquer um dos dois lugares; a preferência vale para todos os aparelhos.
 */
export function useLooksInCalendar() {
  const { value, save } = usePreference<{ show: boolean }>('calendario:looks', { show: true })
  return { show: value.show !== false, setShow: (show: boolean) => save({ show }) }
}

/** Os looks de um dia, com o nome e o estado. */
export function useDayLooks(date: string) {
  const w = useWardrobe()
  const today = todayISO()
  const list = w.plans
    .filter((p) => p.date === date)
    .map((p) => {
      const look = p.lookId ? w.lookById.get(p.lookId) : undefined
      const state = planState(p, today)
      return { id: p.id, look, name: look?.name?.trim() || (look ? 'Look sem nome' : 'Look (apagado)'), purpose: p.purpose, period: p.period, state, stateLabel: PLAN_STATE_LABELS[state], color: STATE_COLORS[state] }
    })
  return { list, w }
}

export const openWardrobeDay = (navigate: ReturnType<typeof useNavigate>, date: string) => void navigate({ to: WARDROBE_PATH as never, search: { parte: 'calendario', aba: 'dia', dia: date } as never })

/** Quadro "Look do dia" ao lado da visão Dia do Calendário. */
export function DayLookCard({ date, today }: { date: string; today: string }) {
  const pref = useLooksInCalendar()
  const { list, w } = useDayLooks(date)
  const navigate = useNavigate()
  if (!pref.show) return null
  return (
    <section className="card" aria-label="Look do dia">
      <h2 className="card-title mb-2 flex items-center gap-2">
        <Shirt className="size-4" aria-hidden /> {date === today ? 'Look de hoje' : 'Look do dia'}
      </h2>
      {list.length === 0 ? (
        <p className="text-sm text-muted">Nenhum look planejado para este dia.</p>
      ) : (
        <ul className="day-looks">
          {list.map((l) => (
            <li key={l.id}>
              <button type="button" className="day-look" onClick={() => openWardrobeDay(navigate, date)}>
                {l.look && <LookCanvas look={l.look} itemById={w.itemById} o={w.o} className="day-look-canvas" label={l.name} />}
                <span className="min-w-0 flex-1">
                  <b>{l.name}</b>
                  {(l.purpose || l.period) && <small>{[l.period, l.purpose].filter(Boolean).join(' · ')}</small>}
                  <small className="day-look-state">
                    <i style={{ background: l.color }} aria-hidden /> {l.stateLabel}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="link-btn text-sm" onClick={() => openWardrobeDay(navigate, date)}>
          {list.length ? 'Ver no Guarda-roupa' : 'Planejar no Guarda-roupa'}
        </button>
        <label className="day-card-show">
          <Checkbox checked={pref.show} onChange={pref.setShow} label="Mostrar looks no Calendário" />
          <span aria-hidden>Mostrar aqui</span>
        </label>
      </div>
    </section>
  )
}

/** Caixinha no Calendário do Guarda-roupa: liga e desliga os looks no Calendário principal. */
export function LooksInCalendarToggle() {
  const pref = useLooksInCalendar()
  return (
    <label className="gr-cal-sync">
      <Checkbox checked={pref.show} onChange={pref.setShow} label="Mostrar os looks no Calendário principal e na Agenda de hoje" />
      <span>Mostrar os looks no Calendário principal e na Agenda de hoje</span>
    </label>
  )
}
