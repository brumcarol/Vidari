import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Check, Repeat, Shirt, Shuffle } from 'lucide-react'
import { Button, Checkbox, Dialog } from '@/design-system/components'
import { CardMenu } from '../common/CardMenu'
import { planState, PLAN_STATE_LABELS, type PlanState } from '@/domain/wardrobe'
import { addDaysISO, todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { LookCanvas } from './lookView'
import { ItemPhoto } from './parts'
import { WARDROBE_PATH } from './search'
import { useWardrobe, useWardrobeActions } from './useWardrobe'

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

/**
 * Quadro “Look de hoje” ao lado da visão Dia do Calendário (A1, 20/12): o look em destaque, com “Usei” e “Trocar” ali mesmo;
 * sem look, “Escolher um look” ou “Sortear um look”. O “Mostrar no Calendário” fica no menu ⋯.
 */
export function DayLookCard({ date, today }: { date: string; today: string }) {
  const pref = useLooksInCalendar()
  const { list, w } = useDayLooks(date)
  const act = useWardrobeActions()
  const navigate = useNavigate()
  const [pick, setPick] = useState<{ planId: string | null } | null>(null)
  if (!pref.show) return null
  const aliveIds = new Set(w.items.map((i) => i.id))
  const planOf = (id: string) => w.plans.find((p) => p.id === id)
  const choose = (lookId: string) => {
    if (pick?.planId) act.updatePlan(pick.planId, { lookId, status: 'planejado' })
    else act.insertPlan({ date, lookId, period: null, purpose: null, status: 'planejado', notes: null, position: w.plans.filter((p) => p.date === date).length })
    setPick(null)
  }
  const draw = () => {
    if (!w.looks.length) return
    const usedRecently = new Set(w.plans.filter((p) => p.date < date && p.date >= addDaysISO(date, -14)).map((p) => p.lookId))
    const pool = w.looks.filter((l) => !usedRecently.has(l.id))
    const list2 = pool.length ? pool : w.looks
    choose(list2[Math.floor(Math.random() * list2.length)]!.id)
  }
  return (
    <section className="card day-card" aria-label="Look do dia">
      <div className="day-card-head">
        <h2 className="card-title m-0 flex items-center gap-2">
          <Shirt className="size-4" aria-hidden /> {date === today ? 'Look de hoje' : 'Look do dia'}
        </h2>
        <CardMenu label="Opções do look do dia">
          <label className="day-card-show">
            <Checkbox checked={pref.show} onChange={pref.setShow} label="Mostrar looks no Calendário" />
            <span aria-hidden>Mostrar no Calendário</span>
          </label>
          <button type="button" className="link-btn text-sm" onClick={() => openWardrobeDay(navigate, date)}>
            Abrir no Guarda-roupa
          </button>
        </CardMenu>
      </div>
      {list.length === 0 ? (
        <div className="day-look-empty">
          <p className="m-0 text-sm text-muted">Nenhum look planejado para este dia.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={!w.looks.length} onClick={() => setPick({ planId: null })}>
              Escolher um look
            </Button>
            <Button size="sm" variant="ghost" disabled={!w.looks.length} onClick={draw}>
              <Shuffle /> Sortear um look
            </Button>
          </div>
          {!w.looks.length && (
            <button type="button" className="link-btn text-sm self-start" onClick={() => openWardrobeDay(navigate, date)}>
              Criar looks no Guarda-roupa
            </button>
          )}
        </div>
      ) : (
        <ul className="day-looks">
          {list.map((l) => {
            const plan = planOf(l.id)
            return (
              <li key={l.id} className="day-look-big">
                <button type="button" className="day-look-photo" onClick={() => openWardrobeDay(navigate, date)} aria-label={`Abrir ${l.name} no Guarda-roupa`}>
                  {l.look ? <LookCanvas look={l.look} itemById={w.itemById} o={w.o} className="day-look-canvas" label={l.name} /> : <Shirt aria-hidden />}
                </button>
                <div className="min-w-0 flex-1">
                  <b className="block">{l.name}</b>
                  {(l.purpose || l.period) && <small className="block text-muted">{[l.period, l.purpose].filter(Boolean).join(' · ')}</small>}
                  <small className="day-look-state">
                    <i style={{ background: l.color }} aria-hidden /> {l.stateLabel}
                  </small>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {plan && l.state !== 'usado' ? (
                      <Button size="sm" onClick={() => act.confirmPlan(plan, l.look, w.wears, aliveIds)}>
                        <Check /> Usei
                      </Button>
                    ) : (
                      plan && (
                        <Button size="sm" variant="ghost" onClick={() => act.undoPlan(plan, w.wears)}>
                          Desfazer “Usei”
                        </Button>
                      )
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setPick({ planId: l.id })}>
                      <Repeat /> Trocar
                    </Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <Dialog open={!!pick} onOpenChange={(o) => !o && setPick(null)} title={pick?.planId ? 'Trocar o look' : 'Escolher um look'} eyebrow="Guarda-roupa">
        {pick && (
          <div className="flex flex-col gap-3">
            <Button size="sm" variant="ghost" className="self-start" onClick={draw}>
              <Shuffle /> Sortear
            </Button>
            <ul className="day-look-pick" aria-label="Seus looks">
              {w.looks.map((lk) => (
                <li key={lk.id}>
                  <button type="button" onClick={() => choose(lk.id)}>
                    <LookCanvas look={lk} itemById={w.itemById} o={w.o} className="day-look-canvas" label={lk.name || 'Look sem nome'} />
                    <span className="truncate">{lk.name?.trim() || 'Look sem nome'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Dialog>
    </section>
  )
}

/** Look de hoje na Beleza: as peças em fotos, com “Usei”; sem look, leva a escolher. */
export function TodayLook() {
  const today = todayISO()
  const { list, w } = useDayLooks(today)
  const act = useWardrobeActions()
  const navigate = useNavigate()
  const it = list[0]
  const plan = it && w.plans.find((p) => p.id === it.id)
  const pieces = (it?.look?.itemIds ?? []).map((id) => w.itemById.get(id)).filter((x) => !!x)
  if (!it)
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="m-0 text-sm text-muted">Nenhum look planejado para hoje.</p>
        <Button size="sm" variant="secondary" onClick={() => openWardrobeDay(navigate, today)}>
          <Shirt /> Escolher um look
        </Button>
      </div>
    )
  return (
    <div className="bh-look">
      <ul aria-label={`Peças de ${it.name}`}>
        {pieces.slice(0, 5).map((p) => (
          <li key={p.id}>
            <ItemPhoto item={p} o={w.o} />
          </li>
        ))}
      </ul>
      <p>
        <button type="button" className="pend-title" onClick={() => openWardrobeDay(navigate, today)}>
          {it.name}
        </button>
        <small>{[it.period, it.purpose, it.look?.climates[0], it.stateLabel.toLowerCase()].filter(Boolean).join(' · ')}</small>
        {plan && it.state !== 'usado' && (
          <Button size="sm" variant="secondary" onClick={() => act.confirmPlan(plan, it.look, w.wears, new Set(w.items.map((i) => i.id)))}>
            <Check /> Usei
          </Button>
        )}
      </p>
    </div>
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
