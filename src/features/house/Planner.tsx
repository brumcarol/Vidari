import { useState, type CSSProperties, type DragEvent } from 'react'
import { Check, GripVertical, Undo2, X } from 'lucide-react'
import { Button, Segmented } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { durationLabel } from '@/domain/calendar'
import { roomLabel } from '@/domain/house'
import { currentDraft, draftDays, missing, moveDay, placeIn, planChanges, takeFrom, type PlanDraft, type PlanTask } from '@/domain/plan'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import { WEEKDAY_NAMES } from '../calendar/shared'
import { roomColor } from './HouseItem'
import type { Space, SpaceTask } from './space'

/** Ordem dos dias como no resto do app (domingo primeiro). */
const WEEK = [0, 1, 2, 3, 4, 5, 6]
const MONTH = Array.from({ length: 31 }, (_, i) => i + 1)
const EMPTY: PlanDraft = { week: {}, month: {}, daily: {} }
type Pick = { taskId: string; from: number | null }

/**
 * Montar a rotina (Casa e Beleza): as atividades do Catálogo à esquerda, com quantas faltam;
 * os dias à direita. Arrastar (computador) ou tocar na atividade e depois no dia (celular).
 * Tudo é rascunho, guardado na preferência `montar-<espaço>`, até "Confirmar rotina".
 */
export function RoutinePlanner({ space }: { space: Space }) {
  const W = space.w
  const pref = usePreference<{ draft: PlanDraft | null }>(`montar-${space.key}`, { draft: null })
  const [mode, setMode] = useState<'semana' | 'mes'>('semana')
  const [picked, setPicked] = useState<Pick | null>(null)
  const tasks = space.tasks as (SpaceTask & PlanTask)[]
  const isIn = (t: PlanTask) => space.inRoutine(t as SpaceTask)
  const base = currentDraft(tasks, isIn)
  const draft = pref.value.draft ?? EMPTY
  const changes = planChanges(tasks, isIn, draft)
  const save = (d: PlanDraft) => pref.save({ draft: d })
  const byId = (id: string) => tasks.find((t) => t.id === id)

  const weekly = tasks.filter((t) => t.frequency === 'semanal')
  const monthly = tasks.filter((t) => t.frequency === 'mensal')
  const daily = tasks.filter((t) => t.frequency === 'diario')
  const dailyOn = daily.filter((t) => draft.daily[t.id] ?? base.daily[t.id])
  const pool = mode === 'semana' ? weekly : monthly
  const left = [...weekly, ...monthly].reduce((n, t) => n + missing(t, draftDays(draft, base, t)), 0)

  const drop = (day: number, p: Pick | null) => {
    const t = p && byId(p.taskId)
    if (!t || !p) return
    save(p.from === null ? placeIn(draft, base, t, day) : moveDay(draft, base, t, p.from, day))
    setPicked(null)
  }
  const onDrop = (day: number) => (e: DragEvent) => {
    e.preventDefault()
    try {
      drop(day, JSON.parse(e.dataTransfer.getData('text/plain')) as Pick)
    } catch {
      /* algo que não é daqui */
    }
  }
  const dragProps = (p: Pick) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData('text/plain', JSON.stringify(p))
      e.dataTransfer.effectAllowed = 'move'
    },
  })
  const confirm = () => {
    space.applyPlan(changes)
    pref.save({ draft: null })
    setPicked(null)
    toast({ message: `Rotina confirmada. Já está na ${W.routine} e no Calendário.` })
  }
  const color = (t: SpaceTask) => roomColor(space.rooms, t) ?? 'var(--v-no-pillar, var(--v-brand))'
  const room = (t: SpaceTask) => roomLabel(space.rooms.find((r) => r.id === t.roomId), W.noRoom)

  const chip = (t: SpaceTask & PlanTask, day: number) => (
    <span key={t.id} className={cn('plan-chip', picked?.taskId === t.id && picked.from === day && 'is-picked')} style={{ '--p': color(t) } as CSSProperties} {...dragProps({ taskId: t.id, from: day })}>
      <button type="button" className="plan-chip-name" onClick={() => setPicked(picked?.taskId === t.id && picked.from === day ? null : { taskId: t.id, from: day })} aria-pressed={picked?.taskId === t.id && picked.from === day} aria-label={`Mudar de dia: ${t.title}`}>
        {t.title}
      </button>
      <button type="button" className="plan-chip-x" onClick={() => save(takeFrom(draft, base, t, day))} aria-label={`Tirar ${t.title} de ${mode === 'semana' ? WEEKDAY_NAMES[day] : `dia ${day}`}`}>
        <X className="h-3 w-3" />
      </button>
    </span>
  )


  return (
    <section className="card plan min-w-0" aria-label="Montar a rotina">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented
          label="Montar"
          value={mode}
          onChange={(m) => {
            setMode(m)
            setPicked(null)
          }}
          options={[
            { value: 'semana', label: 'Semana' },
            { value: 'mes', label: 'Mês' },
          ]}
        />
        <p className="m-0 text-xs text-muted">
          {mode === 'semana' ? 'Arraste da lista para um dia' : 'Arraste da lista para um dia do mês'} (ou toque {space.g('na', 'no')} {W.task} e depois no dia). O × tira.
        </p>
      </div>
      <div className="plan-grid">
        <aside className="plan-pool" aria-label="Para encaixar">
          <h3 className="plan-h">Para encaixar</h3>
          <p className="m-0 text-xs text-muted">Do {W.catalog}. {mode === 'semana' ? 'Aqui só as de toda semana' : 'Aqui só as de todo mês'}: cada vez vira um cartão.</p>
          <h4 className="plan-sub">{mode === 'semana' ? 'Toda semana' : 'Todo mês'}</h4>
          {pool.length === 0 && <p className="m-0 text-xs text-muted">{space.g('Nenhuma', 'Nenhum')} {W.task} {mode === 'semana' ? 'de toda semana' : 'de todo mês'} no Catálogo.</p>}
          {pool.map((t) => {
            const days = draftDays(draft, base, t)
            const need = missing(t, days)
            const total = days.length + need
            const sel = picked?.taskId === t.id && picked.from === null
            if (need === 0)
              return (
                <div key={t.id} className="plan-item is-done" style={{ '--p': color(t) } as CSSProperties}>
                  <span className="plan-item-name">
                    {t.title}
                    <small>{room(t)}</small>
                  </span>
                  <span className="plan-count is-ok">✓ {days.length}</span>
                </div>
              )
            // uma tarefa de "2 vezes no mês" vira 2 cartões para encaixar ("1 de 2", "2 de 2"); os já encaixados saem da lista
            return Array.from({ length: need }, (_, i) => (
              <div key={`${t.id}-${i}`} className={cn('plan-item', sel && i === 0 && 'is-picked')} style={{ '--p': color(t) } as CSSProperties} {...dragProps({ taskId: t.id, from: null })}>
                <GripVertical className="plan-grip h-4 w-4" aria-hidden />
                <button type="button" className="plan-item-name" aria-pressed={sel && i === 0} onClick={() => setPicked(sel ? null : { taskId: t.id, from: null })} aria-label={`Escolher ${t.title}${total > 1 ? ` (${days.length + i + 1} de ${total})` : ''} para pôr num dia`}>
                  {t.title}
                  <small>{room(t)}</small>
                </button>
                <span className="plan-count">{total > 1 ? `${days.length + i + 1} de ${total}` : 'falta 1'}</span>
              </div>
            ))
          })}
          {mode === 'semana' && daily.length > 0 && (
            <>
              <h4 className="plan-sub">Todo dia (vão em todos os dias)</h4>
              {daily.map((t) => {
                const on = draft.daily[t.id] ?? base.daily[t.id] ?? false
                return (
                  <div key={t.id} className="plan-item is-fixed" style={{ '--p': color(t) } as CSSProperties}>
                    <span className="plan-item-name">
                      {t.title}
                      <small>{room(t)}</small>
                    </span>
                    <button type="button" role="switch" aria-checked={on} className={cn('ct-switch', !on && 'is-off')} aria-label={`Na rotina: ${t.title}`} onClick={() => save({ ...draft, daily: { ...draft.daily, [t.id]: !on } })}>
                      <i aria-hidden />
                      {on ? 'na rotina' : 'fora'}
                    </button>
                  </div>
                )
              })}
            </>
          )}
        </aside>

        {mode === 'semana' ? (
          <div className="plan-week">
            {WEEK.map((d) => {
              const here = weekly.filter((t) => draftDays(draft, base, t).includes(d))
              const minutes = [...dailyOn, ...here].reduce((s, t) => s + (t.minutes ?? 0), 0)
              return (
                <section key={d} className={cn('plan-day', picked && 'is-target')} aria-label={WEEKDAY_NAMES[d]} onDragOver={(e) => e.preventDefault()} onDrop={onDrop(d)}>
                  <header className="plan-day-h">
                    <b>{WEEKDAY_NAMES[d]}</b>
                    <small>
                      {dailyOn.length + here.length}
                      {minutes ? ` · ${durationLabel(minutes)}` : ''}
                    </small>
                  </header>
                  {dailyOn.map((t) => (
                    <span key={t.id} className="plan-chip is-fixed" style={{ '--p': color(t) } as CSSProperties}>
                      {t.title}
                    </span>
                  ))}
                  {here.map((t) => chip(t, d))}
                  {picked && (
                    <button type="button" className="plan-here" onClick={() => drop(d, picked)}>
                      + pôr aqui
                    </button>
                  )}
                </section>
              )
            })}
          </div>
        ) : (
          <div className="plan-month" role="group" aria-label="Dias do mês">
            {MONTH.map((d) => {
              const here = monthly.filter((t) => draftDays(draft, base, t).includes(d))
              return (
                <section key={d} className={cn('plan-mday', picked && 'is-target')} aria-label={`Dia ${d}`} onDragOver={(e) => e.preventDefault()} onDrop={onDrop(d)}>
                  {picked ? (
                    <button type="button" className="plan-mnum is-here" onClick={() => drop(d, picked)} aria-label={`Pôr no dia ${d}`}>
                      {d}
                    </button>
                  ) : (
                    <b className="plan-mnum">{d}</b>
                  )}
                  {here.map((t) => chip(t, d))}
                </section>
              )
            })}
            <p className="m-0 text-xs text-muted" style={{ gridColumn: '1 / -1' }}>
              Nos meses mais curtos, o dia 29, 30 ou 31 vale no último dia do mês.
            </p>
          </div>
        )}
      </div>

      <div className={cn('plan-bar', changes.length > 0 && 'is-dirty')} role="status">
        <span>
          {changes.length ? <b>Rascunho</b> : <b>Tudo confirmado</b>}
          {changes.length ? ` · ${changes.length} ${changes.length === 1 ? 'mudança ainda não confirmada' : 'mudanças ainda não confirmadas'}` : ''}
          {left ? ` · ${left === 1 ? 'falta 1' : `faltam ${left}`} para encaixar` : ''}
        </span>
        <span className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={!pref.value.draft} onClick={() => (pref.save({ draft: null }), setPicked(null))}>
            <Undo2 /> Desfazer mudanças
          </Button>
          <Button size="sm" disabled={!changes.length} onClick={confirm}>
            <Check /> Confirmar rotina
          </Button>
        </span>
      </div>
      <p className="m-0 mt-2 text-xs text-muted">
        Enquanto não confirma, é só um rascunho (fica guardado; dá para sair e voltar). Ao confirmar, os dias ficam gravados em cada {W.task} e {space.g('ela', 'ele')} entra na {W.routine}, no Calendário e na página inicial. O que ficou sem nenhum dia sai da rotina ({space.g('a', 'o')} {W.task} continua no Catálogo). {space.g('As', 'Os')} que estão na rotina “X vezes, em qualquer dia” e não foram encaixad{space.g('as', 'os')} continuam assim.
      </p>
    </section>
  )
}
