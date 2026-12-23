import { Fragment, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { Check, GripVertical, Pencil, Plus, Undo2, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { durationLabel } from '@/domain/calendar'
import { cn } from '@/lib/cn'
import { todayISO, weekdayOfISO } from '@/lib/format'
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
  /** versão curta do `sub`, para o Montar a rotina geral */
  brief?: string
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
  /** pode ir a quantos dias ela quiser: não conta como “falta” */
  optional?: boolean
  /** abre a janela de editar */
  onEdit?: () => void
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
  /** caixa própria, ao lado do “Para encaixar”, com “Nova” */
  box?: boolean
  onNew?: () => void
  /** abre e fecha os cartões completos, embaixo */
  more?: { open: boolean; toggle: () => void }
  /** escolher mais itens da página (ex.: “Escolher dos Estudos”), no pé do “Para encaixar” */
  adder?: ReactNode
  /** texto quando não há nada (ex.: “Marque um tópico como Em andamento”) */
  empty?: ReactNode
}

const WEEK = [0, 1, 2, 3, 4, 5, 6]
/** quantas aparecem em “Para encaixar” antes do “Mostrar mais” */
const POOL_MAX = 4
type Pick = { src: string; id: string; from: number | null }
const sorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b)

export function WeekPlanner({ sources, label = 'Montar a rotina', note, head, filter, byItem }: { /** no lugar dos filtros por página */ filter?: ReactNode; /** cada item na sua cor (ex.: a do cômodo), não na da página */ byItem?: boolean; sources: WeekSource[]; label?: string; note?: ReactNode; /** o título da página, na mesma linha dos botões */ head?: ReactNode }) {
  const [picked, setPicked] = useState<Pick | null>(null)
  const [only, setOnly] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const shown = sources.filter((s) => !only || s.box || s.key === only)
  const find = (p: Pick) => {
    const s = sources.find((x) => x.key === p.src)
    const it = s?.items.find((x) => x.id === p.id)
    return s && it ? { s, it } : null
  }
  const dirty = sources.reduce((n, s) => n + s.dirty, 0)
  const left = shown.reduce((n, s) => n + s.items.filter((i) => !i.daily && !i.optional).reduce((m, i) => m + Math.max(0, i.times - i.days.length), 0), 0)
  const colorOf = (s: WeekSource, it: WeekItem) => (sources.length > 1 ? s.color : (it.color ?? s.color))

  /** a cor da página; a mini rotina usa a do pilar dela */
  const tint = (s: WeekSource, it: WeekItem) => (s.box || byItem ? (it.color ?? s.color) : s.color)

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

  /** as que têm caixa própria (mini rotinas) ficam ao lado do “Para encaixar” */
  const main = shown.filter((s) => !s.box)
  const boxes = shown.filter((s) => s.box)
  const wdToday = weekdayOfISO(todayISO())
  const source = (s: WeekSource) => {
            const weekly = s.items.filter((i) => !i.daily)
            const dailies = s.items.filter((i) => i.daily)
            return (
              <div key={s.key} className="wk-src" style={{ '--p': s.color } as CSSProperties}>
                {s.items.length === 0 && <p className="m-0 text-xs text-muted">{s.empty ?? 'Nada para encaixar.'}</p>}
                {weekly.map((it) => {
                  const need = it.optional ? 1 : Math.max(0, it.times - it.days.length)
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
                            <span className={cn('plan-count', it.optional && 'is-ok')}>{it.optional ? (it.days.length ? `${it.days.length}×` : 'pôr') : it.times > 1 ? `${it.days.length + i + 1} de ${it.times}` : 'falta 1'}</span>
                            {it.onEdit && (
                              <button type="button" className="icon-btn pencil-btn" aria-label={`Editar ${it.title}`} onClick={it.onEdit}>
                                <Pencil aria-hidden />
                              </button>
                            )}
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
  }

  const actions = (
    <span className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" disabled={!sources.some((s) => s.hasDraft)} onClick={() => (sources.forEach((s) => s.reset()), setPicked(null))}>
        <Undo2 /> Desfazer mudanças
      </Button>
      <Button size="sm" disabled={!dirty} onClick={confirm}>
        <Check /> Confirmar rotina
      </Button>
    </span>
  )

  // várias páginas juntas: o desenho da prévia do item 10 (só o que falta encaixar, na cor da página; a semana num cartão só)
  if (sources.length > 1) {
    const needOf = (it: WeekItem) => Math.max(0, it.times - it.days.length)
    // uma de cada página por vez, para nenhuma ficar escondida no “Mostrar mais”
    const longest = Math.max(0, ...main.map((s) => s.items.length))
    const turns = (keep: (s: WeekSource, it: WeekItem) => boolean) => {
      const by = main.map((s) => s.items.filter((it) => keep(s, it)).map((it) => ({ s, it })))
      return Array.from({ length: longest }, (_, i) => by.flatMap((l) => l.slice(i, i + 1))).flat()
    }
    // primeiro o que falta; o que é de todo dia e está fora da rotina fica atrás do “Mostrar mais”
    const needed = turns((_, it) => !it.daily && (!!it.optional || needOf(it) > 0))
    const missing = [...needed, ...turns((s, it) => !!it.daily && !!s.toggleDaily && !it.dailyOn)]
    const top = Math.min(needed.length, Math.max(POOL_MAX, main.filter((s) => needed.some((x) => x.s === s)).length))
    const listed = more ? missing : missing.slice(0, top)
    const alone = only ? main.find((s) => s.key === only) : undefined
    const row = (s: WeekSource, it: WeekItem) => {
      const p = { src: s.key, id: it.id, from: null }
      const on = isPicked(p)
      const need = needOf(it)
      const state = it.daily ? 'todo dia · fora da rotina' : it.optional ? (it.days.length ? `em ${it.days.length} ${it.days.length === 1 ? 'dia' : 'dias'}` : 'ainda não usada') : need === 1 ? 'falta 1' : `faltam ${need}`
      const text = [it.brief ?? it.sub, state].filter(Boolean).join(' · ')
      return (
        <li key={`${s.key}-${it.id}`} className={cn('rw-item', on && 'is-picked', it.daily && 'is-fixed')} style={{ '--p': tint(s, it) } as CSSProperties} {...(it.daily ? {} : dragProps(p))}>
          <button type="button" className="rw-item-name" aria-pressed={it.daily ? undefined : on} aria-label={it.daily ? `Pôr ${it.title} todo dia` : `Escolher ${it.title} para pôr num dia`} onClick={() => (it.daily ? s.toggleDaily!(it.id) : setPicked(on ? null : p))}>
            <b>{it.title}</b>
            <small>{text}</small>
          </button>
          {it.onEdit && (
            <button type="button" className="icon-btn pencil-btn" aria-label={`Editar ${it.title}`} onClick={it.onEdit}>
              <Pencil aria-hidden />
            </button>
          )}
          {it.daily && <Plus className="h-4 w-4 flex-none" aria-hidden />}
          {on && it.extra}
        </li>
      )
    }
    return (
      <section className="rw" aria-label={label}>
        <div className="rw-top">
          {head}
          <div className="rw-actions">
            <small role="status">{dirty ? `${dirty} ${dirty === 1 ? 'mudança' : 'mudanças'}` : 'Tudo confirmado'}</small>
            <button type="button" className="rw-pill" disabled={!sources.some((s) => s.hasDraft)} onClick={() => (sources.forEach((s) => s.reset()), setPicked(null))}>
              Desfazer
            </button>
            <button type="button" className="rw-pill is-main" disabled={!dirty} onClick={confirm}>
              Confirmar rotina
            </button>
          </div>
        </div>
        {filter ?? (
          <div className="rw-filter" role="group" aria-label="Mostrar">
            <button type="button" className="rw-pill" aria-pressed={!only} onClick={() => setOnly(null)}>
              Tudo
            </button>
            {sources
              .filter((s) => !s.box)
              .map((s) => (
                <button key={s.key} type="button" className="rw-pill" style={{ '--p': s.color } as CSSProperties} aria-pressed={only === s.key} onClick={() => setOnly(only === s.key ? null : s.key)}>
                  <i aria-hidden /> {s.label}
                </button>
              ))}
          </div>
        )}
        <div className={cn('rw-pools', (!main.length || !boxes.length) && 'is-one')}>
          {main.length > 0 && (
            <section className="card rw-pool" aria-label="Para encaixar">
              <header>
                <h2>Para encaixar</h2>
                <small>{left ? `${left} faltando` : 'nada faltando'}</small>
              </header>
              {listed.length > 0 ? <ul>{listed.map(({ s, it }) => row(s, it))}</ul> : <p className="m-0 text-sm text-muted">{alone && !alone.items.length ? (alone.empty ?? 'Nada para encaixar.') : 'Tudo já está num dia da semana.'}</p>}
              {missing.length > top && (
                <button type="button" className="rw-more" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                  {more ? 'Mostrar menos' : needed.length > top ? `Mostrar mais ${missing.length - top}` : `${missing.length - top} de todo dia fora da rotina`}
                </button>
              )}
              {main.map((s) => s.adder && <Fragment key={s.key}>{s.adder}</Fragment>)}
            </section>
          )}
          {boxes.map((s) => (
            <section key={s.key} className="card rw-pool" aria-label={s.label}>
              <header>
                <h2>{s.label}</h2>
                {s.onNew && (
                  <button type="button" className="text-add" onClick={s.onNew}>
                    <Plus aria-hidden /> Nova
                  </button>
                )}
              </header>
              {s.items.length > 0 ? <ul>{s.items.map((it) => row(s, it))}</ul> : <p className="m-0 text-sm text-muted">{s.empty ?? 'Nenhuma ainda.'}</p>}
              {s.more && s.items.length > 0 && (
                <button type="button" className="rw-more" aria-expanded={s.more.open} onClick={s.more.toggle}>
                  {s.more.open ? 'Fechar os cartões' : 'Ver em cartões, com os passos'}
                </button>
              )}
            </section>
          ))}
        </div>
        <section className="card rw-week" aria-label="A semana">
          {daily.length > 0 && (
            <div className="rw-daily" aria-label="Todo dia">
              <b>Todo dia</b>
              {daily.map(({ s, it }) => (
                <span key={`${s.key}-${it.id}`} className="rw-tag" style={{ '--p': tint(s, it) } as CSSProperties}>
                  {it.title}
                  {s.toggleDaily && (
                    <button type="button" onClick={() => s.toggleDaily!(it.id)} aria-label={`Tirar ${it.title} de todo dia`}>
                      <X aria-hidden />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
          <div className="rw-days">
            {WEEK.map((d) => (
              <section key={d} className={cn('rw-day', picked && 'is-target', d === wdToday && 'is-today')} aria-label={WEEKDAY_NAMES[d]} onDragOver={(e) => e.preventDefault()} onDrop={onDrop(d)}>
                <b>{WEEKDAY_NAMES[d]!.slice(0, 3)}</b>
                {shown.flatMap((s) =>
                  s.items
                    .filter((i) => !i.daily && i.days.includes(d))
                    .map((it) => {
                      const p = { src: s.key, id: it.id, from: d }
                      return (
                        <span key={`${s.key}-${it.id}`} className={cn('rw-chip', isPicked(p) && 'is-picked')} style={{ '--p': tint(s, it) } as CSSProperties} {...dragProps(p)}>
                          <button type="button" className="rw-chip-name" onClick={() => setPicked(isPicked(p) ? null : p)} aria-pressed={isPicked(p)} aria-label={`Mudar de dia: ${it.title}`}>
                            {it.title}
                          </button>
                          <button type="button" className="rw-chip-x" onClick={() => s.setDays(it.id, it.days.filter((x) => x !== d))} aria-label={`Tirar ${it.title} de ${WEEKDAY_NAMES[d]}`}>
                            <X aria-hidden />
                          </button>
                        </span>
                      )
                    }),
                )}
                <button type="button" className="rw-here" onClick={() => (picked ? drop(d, picked) : toast({ message: 'Toque primeiro no que você quer pôr (em Para encaixar ou Mini rotinas) e depois no dia.' }))}>
                  + pôr aqui
                </button>
              </section>
            ))}
          </div>
        </section>
        {note && <p className="m-0 text-xs text-muted">{note}</p>}
      </section>
    )
  }

  return (
    <section className="card plan wk-plan min-w-0" aria-label={label}>
      <div className={cn('plan-bar', dirty > 0 && 'is-dirty')} role="status">
        <span>
          {dirty ? <b>Rascunho</b> : <b>Tudo confirmado</b>}
          {dirty ? ` · ${dirty} ${dirty === 1 ? 'mudança ainda não confirmada' : 'mudanças ainda não confirmadas'}` : ''}
          {left ? ` · ${left === 1 ? 'falta 1' : `faltam ${left}`} para encaixar` : ''}
        </span>
        {actions}
      </div>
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
        <div className="plan-pools">
        {main.length > 0 && (
        <aside className="plan-pool" aria-label="Para encaixar">
          <h3 className="plan-h">Para encaixar</h3>
          <div className="wk-srcs">{main.map(source)}</div>
          {main.map((s) => s.adder && <Fragment key={s.key}>{s.adder}</Fragment>)}
        </aside>
        )}
        {boxes.map((s) => (
          <aside key={s.key} className="plan-pool" aria-label={s.label}>
            <div className="plan-pool-h">
              <h3 className="plan-h">{s.label}</h3>
              {s.onNew && (
                <button type="button" className="text-add" onClick={s.onNew}>
                  <Plus aria-hidden /> Nova
                </button>
              )}
            </div>
            {source(s)}
          </aside>
        ))}
        </div>
        <div className="plan-week">
          {WEEK.map((d) => {
            const here = shown.flatMap((s) => s.items.filter((i) => !i.daily && i.days.includes(d)).map((it) => ({ s, it })))
            const minutes = [...daily, ...here].reduce((n, x) => n + (x.it.minutes ?? 0), 0)
            return (
              <section key={d} className={cn('plan-day', picked && 'is-target', d === wdToday && 'is-today')} aria-label={WEEKDAY_NAMES[d]} onDragOver={(e) => e.preventDefault()} onDrop={onDrop(d)}>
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
      {note && <p className="m-0 mt-2 text-xs text-muted">{note}</p>}
    </section>
  )
}
