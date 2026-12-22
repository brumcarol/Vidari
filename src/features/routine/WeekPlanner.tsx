import { useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { Check, GripVertical, Undo2, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { durationLabel } from '@/domain/calendar'
import { cn } from '@/lib/cn'
import { WEEKDAY_NAMES } from '../calendar/shared'

/**
 * Montar a rotina da semana com coisas de várias páginas (22/12, prévia aprovada):
 * no Calendário de Estudos (só os estudos) e no Calendário geral (Rotina, Casa, Beleza, Estudos e Treinos, cada um na cor da sua página).
 * Cada página é uma “fonte”: ela diz o que tem para encaixar, guarda o rascunho e grava ao confirmar (na própria página de origem).
 */
export type WeekItem = {
  id: string
  title: string
  sub?: string
  /** a cor do cartão (sem ela, a da página) */
  color?: string
  /** os dias em que está (no rascunho ou como está hoje) */
  days: number[]
  /** quantas vezes na semana */
  times: number
  minutes?: number | null
  /** de todo dia: vai na faixa de cima */
  daily?: boolean
  dailyOn?: boolean
  /** controles próprios (ex.: vezes, duração e horário do estudo) */
  extra?: ReactNode
}
export type WeekSource = {
  key: string
  label: string
  color: string
  items: WeekItem[]
  setDays: (id: string, days: number[]) => void
  toggleDaily?: (id: string) => void
  /** quantas mudanças ainda não confirmadas */
  dirty: number
  hasDraft: boolean
  confirm: () => void
  reset: () => void
  /** texto quando não há nada (ex.: “Marque um tópico como Em andamento”) */
  empty?: ReactNode
}

const WEEK = [0, 1, 2, 3, 4, 5, 6]
type Pick = { src: string; id: string; from: number | null }
const sorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b)

export function WeekPlanner({ sources, label = 'Montar a rotina', note }: { sources: WeekSource[]; label?: string; note?: ReactNode }) {
  const [picked, setPicked] = useState<Pick | null>(null)
  const [only, setOnly] = useState<string | null>(null)
  const shown = sources.filter((s) => !only || s.key === only)
  const find = (p: Pick) => {
    const s = sources.find((x) => x.key === p.src)
    const it = s?.items.find((x) => x.id === p.id)
    return s && it ? { s, it } : null
  }
  const dirty = sources.reduce((n, s) => n + s.dirty, 0)
  const left = shown.reduce((n, s) => n + s.items.filter((i) => !i.daily).reduce((m, i) => m + Math.max(0, i.times - i.days.length), 0), 0)
  const colorOf = (s: WeekSource, it: WeekItem) => (sources.length > 1 ? s.color : (it.color ?? s.color))

  const drop = (day: number, p: Pick | null) => {
    const f = p && find(p)
    if (!f || !p) return
    const cur = f.it.days.filter((d) => d !== p.from)
    if (!cur.includes(day)) f.s.setDays(f.it.id, sorted([...cur, day]))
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
  const isPicked = (p: Pick) => picked?.src === p.src && picked.id === p.id && picked.from === p.from
  const confirm = () => {
    for (const s of sources) if (s.dirty) s.confirm()
    setPicked(null)
    toast({ message: sources.length > 1 ? 'Rotina confirmada. Cada coisa mudou também na sua página.' : 'Rotina confirmada. Já está no Calendário.' })
  }
  const daily = shown.flatMap((s) => s.items.filter((i) => i.daily && i.dailyOn).map((it) => ({ s, it })))

  return (
    <section className="card plan wk-plan min-w-0" aria-label={label}>
      {sources.length > 1 && (
        <div className="wk-filter" role="group" aria-label="Mostrar">
          <button type="button" className="chip chip-sm" aria-pressed={!only} onClick={() => setOnly(null)}>
            Tudo
          </button>
          {sources.map((s) => (
            <button key={s.key} type="button" className="chip chip-sm wk-filter-chip" style={{ '--p': s.color } as CSSProperties} aria-pressed={only === s.key} onClick={() => setOnly(only === s.key ? null : s.key)}>
              <i aria-hidden /> {s.label}
            </button>
          ))}
        </div>
      )}
      {daily.length > 0 && (
        <div className="wk-daily" aria-label="Todo dia">
          <b>Todo dia</b>
          {daily.map(({ s, it }) => (
            <span key={`${s.key}-${it.id}`} className="plan-chip is-fixed" style={{ '--p': colorOf(s, it) } as CSSProperties}>
              {it.title}
            </span>
          ))}
        </div>
      )}
      <p className="m-0 mb-3 text-xs text-muted">Arraste da lista para um dia (ou toque no cartão e depois no dia). O × tira.</p>
      <div className="plan-grid">
        <aside className="plan-pool" aria-label="Para encaixar">
          <h3 className="plan-h">Para encaixar</h3>
          {shown.map((s) => {
            const weekly = s.items.filter((i) => !i.daily)
            const dailies = s.items.filter((i) => i.daily)
            return (
              <div key={s.key} className="wk-src" style={{ '--p': s.color } as CSSProperties}>
                {sources.length > 1 && <h4 className="plan-sub wk-src-h">{s.label}</h4>}
                {s.items.length === 0 && <p className="m-0 text-xs text-muted">{s.empty ?? 'Nada para encaixar.'}</p>}
                {weekly.map((it) => {
                  const need = Math.max(0, it.times - it.days.length)
                  const p = { src: s.key, id: it.id, from: null }
                  const c = colorOf(s, it)
                  return (
                    <div key={it.id} className="wk-pool-item">
                      {need === 0 ? (
                        <div className="plan-item is-done" style={{ '--p': c } as CSSProperties}>
                          <span className="plan-item-name">
                            {it.title}
                            {it.sub && <small>{it.sub}</small>}
                          </span>
                          <span className="plan-count is-ok">✓ {it.days.length}</span>
                        </div>
                      ) : (
                        Array.from({ length: need }, (_, i) => (
                          <div key={i} className={cn('plan-item', isPicked(p) && i === 0 && 'is-picked')} style={{ '--p': c } as CSSProperties} {...dragProps(p)}>
                            <GripVertical className="plan-grip h-4 w-4" aria-hidden />
                            <button type="button" className="plan-item-name" aria-pressed={isPicked(p) && i === 0} onClick={() => setPicked(isPicked(p) ? null : p)} aria-label={`Escolher ${it.title}${it.times > 1 ? ` (${it.days.length + i + 1} de ${it.times})` : ''} para pôr num dia`}>
                              {it.title}
                              {it.sub && <small>{it.sub}</small>}
                            </button>
                            <span className="plan-count">{it.times > 1 ? `${it.days.length + i + 1} de ${it.times}` : 'falta 1'}</span>
                          </div>
                        ))
                      )}
                      {it.extra}
                    </div>
                  )
                })}
                {dailies.length > 0 && (
                  <>
                    <h4 className="plan-sub">Todo dia</h4>
                    {dailies.map((it) => (
                      <div key={it.id} className="plan-item is-fixed" style={{ '--p': colorOf(s, it) } as CSSProperties}>
                        <span className="plan-item-name">
                          {it.title}
                          {it.sub && <small>{it.sub}</small>}
                        </span>
                        {s.toggleDaily ? (
                          <button type="button" role="switch" aria-checked={!!it.dailyOn} className={cn('ct-switch', !it.dailyOn && 'is-off')} aria-label={`Na rotina: ${it.title}`} onClick={() => s.toggleDaily!(it.id)}>
                            <i aria-hidden />
                            {it.dailyOn ? 'na rotina' : 'fora'}
                          </button>
                        ) : (
                          <small className="text-muted">todo dia</small>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </div>
            )
          })}
        </aside>
        <div className="plan-week">
          {WEEK.map((d) => {
            const here = shown.flatMap((s) => s.items.filter((i) => !i.daily && i.days.includes(d)).map((it) => ({ s, it })))
            const minutes = [...daily, ...here].reduce((n, x) => n + (x.it.minutes ?? 0), 0)
            return (
              <section key={d} className={cn('plan-day', picked && 'is-target')} aria-label={WEEKDAY_NAMES[d]} onDragOver={(e) => e.preventDefault()} onDrop={onDrop(d)}>
                <header className="plan-day-h">
                  <b>{WEEKDAY_NAMES[d]}</b>
                  <small>
                    {daily.length + here.length}
                    {minutes ? ` · ${durationLabel(minutes)}` : ''}
                  </small>
                </header>
                {here.map(({ s, it }) => {
                  const p = { src: s.key, id: it.id, from: d }
                  return (
                    <span key={`${s.key}-${it.id}`} className={cn('plan-chip', isPicked(p) && 'is-picked')} style={{ '--p': colorOf(s, it) } as CSSProperties} {...dragProps(p)}>
                      <button type="button" className="plan-chip-name" onClick={() => setPicked(isPicked(p) ? null : p)} aria-pressed={isPicked(p)} aria-label={`Mudar de dia: ${it.title}`}>
                        {it.title}
                      </button>
                      <button type="button" className="plan-chip-x" onClick={() => s.setDays(it.id, it.days.filter((x) => x !== d))} aria-label={`Tirar ${it.title} de ${WEEKDAY_NAMES[d]}`}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  )
                })}
                {picked && (
                  <button type="button" className="plan-here" onClick={() => drop(d, picked)}>
                    + pôr aqui
                  </button>
                )}
              </section>
            )
          })}
        </div>
      </div>
      <div className={cn('plan-bar', dirty > 0 && 'is-dirty')} role="status">
        <span>
          {dirty ? <b>Rascunho</b> : <b>Tudo confirmado</b>}
          {dirty ? ` · ${dirty} ${dirty === 1 ? 'mudança ainda não confirmada' : 'mudanças ainda não confirmadas'}` : ''}
          {left ? ` · ${left === 1 ? 'falta 1' : `faltam ${left}`} para encaixar` : ''}
        </span>
        <span className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={!sources.some((s) => s.hasDraft)} onClick={() => (sources.forEach((s) => s.reset()), setPicked(null))}>
            <Undo2 /> Desfazer mudanças
          </Button>
          <Button size="sm" disabled={!dirty} onClick={confirm}>
            <Check /> Confirmar rotina
          </Button>
        </span>
      </div>
      {note && <p className="m-0 mt-2 text-xs text-muted">{note}</p>}
    </section>
  )
}
