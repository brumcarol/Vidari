import { Fragment, useState, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { Check, Pencil, Plus, Repeat, X } from 'lucide-react'
import { toast } from '@/design-system/components/Toaster'
import { Icon } from '@/design-system/icons/Icon'
import type { DayPeriod } from '@/domain/entities'
import { slotKey, slotOfTime, type Slot } from '@/domain/practices'
import { cn } from '@/lib/cn'
import { formatHM, todayISO, weekdayOfISO } from '@/lib/format'
import { WEEKDAY_NAMES } from '../calendar/shared'
import { useDayPeriods } from '../calendar/useDayPeriods'
import { usePreference } from '../prefs/usePreference'
import { WideWeek } from './WideWeek'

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
  /** de todo mês: aparece na aba Mês, e `days` são os dias do mês */
  month?: boolean
  /** entra sozinha (dia da semana e Lua): só aparece na grade, sem arrastar */
  auto?: boolean
  /** o horário, se tiver: ela fica no turno dele */
  at?: string | null
  /** o turno guardado na própria página (tarefa da casa, treino) */
  period?: DayPeriod | null
  /** com que nome o turno escolhido fica guardado (o mesmo da visão Diária) */
  slot: string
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
  /** vários de uma vez, numa gravação só (o Sugerir do geral) */
  setMany?: (days: Record<string, number[]>) => void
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
const MONTH = Array.from({ length: 31 }, (_, i) => i + 1)
const TURNS: { slot: Slot; label: string; icon: string }[] = [
  { slot: 'manha', label: 'Manhã', icon: 'sunrise' },
  { slot: 'tarde', label: 'Tarde', icon: 'sun' },
  { slot: 'noite', label: 'Noite', icon: 'moon' },
  { slot: 'sem', label: 'Qualquer hora', icon: 'clock' },
]
/** quantas aparecem em “Para encaixar” antes do “Mostrar mais” */
const POOL_MAX = 14
export type Pick = { src: string; id: string; from: number | null }
const sorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b)
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * O mesmo desenho em todas as páginas (28/12, prévia aprovada): Semana (manhã, tarde e noite de cada dia) ou Mês (os dias 1 a 31).
 * O que tem horário vai sozinho para o turno dele; o turno do que não tem é o mesmo da visão Diária do Calendário.
 */
export function WeekPlanner({ sources, label = 'Montar a rotina', note, head, byItem, foot }: { /** cada item na sua cor (ex.: a do cômodo), não na da página */ byItem?: boolean; sources: WeekSource[]; label?: string; note?: ReactNode; head?: ReactNode; /** embaixo da grade (ex.: as rotinas automáticas) */ foot?: ReactNode }) {
  const periods = useDayPeriods()
  const turns = usePreference<{ draft: Record<string, DayPeriod> }>('montar-turnos', { draft: {} })
  const [mode, setMode] = useState<'semana' | 'mes'>('semana')
  const [picked, setPicked] = useState<Pick | null>(null)
  const [only, setOnly] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const month = mode === 'mes'
  const main = sources.filter((s) => !s.box)
  // o geral, com todas as áreas juntas: a lista de um lado e a semana inteira do outro
  const wide = main.length > 1 && !month
  const boxes = month ? [] : sources.filter((s) => s.box)
  const shown = [...main.filter((s) => !only || s.key === only), ...boxes]
  const itemsOf = (s: WeekSource) => s.items.filter((i) => !!i.month === month)
  const find = (p: Pick) => {
    const s = sources.find((x) => x.key === p.src)
    const it = s?.items.find((x) => x.id === p.id)
    return s && it ? { s, it } : null
  }
  const saved = (it: WeekItem, d: number): Slot => (it.at ? slotOfTime(it.at) : (periods.items[slotKey(it.slot, d)] ?? periods.items[it.slot] ?? it.period ?? 'sem'))
  const slotAt = (it: WeekItem, d: number): Slot => (it.at ? slotOfTime(it.at) : (turns.value.draft[slotKey(it.slot, d)] ?? saved(it, d)))
  // só os turnos do que está nesta página e em dia marcado
  const moved = sources.flatMap((s) => s.items.filter((i) => !i.month && !i.daily && !i.at).flatMap((it) => it.days.map((d) => ({ it, d, key: slotKey(it.slot, d) })))).filter(({ it, d, key }) => turns.value.draft[key] && turns.value.draft[key] !== saved(it, d))
  const mine = (key: string) => sources.some((s) => s.items.some((i) => key.startsWith(`${i.slot}@`)))
  const keepOthers = () => turns.save({ draft: Object.fromEntries(Object.entries(turns.value.draft).filter(([k]) => !mine(k))) })
  const dirty = sources.reduce((n, s) => n + s.dirty, 0)
  const total = dirty + (dirty ? 0 : moved.length)
  const tint = (s: WeekSource, it: WeekItem) => (s.box || byItem || main.length === 1 ? (it.color ?? s.color) : s.color)
  const needOf = (it: WeekItem) => (it.auto || it.daily ? 0 : Math.max(0, it.times - it.days.length))
  const left = shown.reduce((n, s) => n + itemsOf(s).filter((i) => !i.optional).reduce((m, i) => m + needOf(i), 0), 0)

  const drop = (day: number, slot: Slot, p: Pick | null) => {
    const f = p && find(p)
    if (!f || !p || f.it.auto) return
    const { it, s } = f
    const cur = it.days.filter((d) => d !== p.from)
    const next = sorted([...cur, day])
    if (next.join() !== sorted(it.days).join()) s.setDays(it.id, next)
    if (!month) {
      if (it.at && slot !== slotOfTime(it.at)) toast({ message: `“${it.title}” tem horário (${formatHM(it.at)}), então fica no turno dele.` })
      else if (!it.at && slot !== 'sem') turns.save({ draft: { ...turns.value.draft, [slotKey(it.slot, day)]: slot } })
    }
    setPicked(null)
  }
  const onDrop = (day: number, slot: Slot) => (e: DragEvent) => {
    e.preventDefault()
    try {
      drop(day, slot, JSON.parse(e.dataTransfer.getData('text/plain')) as Pick)
    } catch {
      /* algo que não é daqui */
    }
  }
  const dragProps = (p: Pick) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData('text/plain', JSON.stringify(p))
      e.dataTransfer.effectAllowed = 'move'
      // depois do começo do arrasto: mudar a página na hora cancelaria
      if (wide) setTimeout(() => setPicked(p))
    },
    ...(wide ? { onDragEnd: () => setPicked(null) } : {}),
  })
  const isPicked = (p: Pick) => picked?.src === p.src && picked.id === p.id && picked.from === p.from
  const confirm = () => {
    if (moved.length) periods.assign(Object.fromEntries(moved.map((m) => [m.key, turns.value.draft[m.key]!])))
    for (const s of sources) if (s.dirty) s.confirm()
    keepOthers()
    setPicked(null)
    toast({ message: main.length > 1 ? 'Rotina confirmada. Cada coisa mudou também na sua página.' : 'Rotina confirmada. Já está no Calendário.' })
  }
  const undo = () => {
    sources.forEach((s) => s.reset())
    keepOthers()
    setPicked(null)
  }
  const hasDraft = sources.some((s) => s.hasDraft) || Object.keys(turns.value.draft).some(mine)

  const all = shown.filter((s) => !s.box).flatMap((s) => itemsOf(s).filter((it) => !it.auto).map((it) => ({ s, it })))
  const dailyOn = all.filter((x) => x.it.daily && x.it.dailyOn)
  // primeiro o que falta, depois o que é de todo dia e está fora, por fim o que já tem lugar
  const rank = ({ s, it }: { s: WeekSource; it: WeekItem }) => (it.daily ? (s.toggleDaily ? 1 : 3) : needOf(it) ? 0 : 2)
  const pool = all.filter((x) => !(x.it.daily && (x.it.dailyOn || !x.s.toggleDaily))).sort((a, b) => rank(a) - rank(b))
  const max = Math.max(POOL_MAX, pool.filter((x) => rank(x) === 0).length)
  const listed = more ? pool : pool.slice(0, max)
  const cur = picked && picked.from === null ? find(picked) : null
  const alone = only || main.length === 1 ? shown.find((s) => !s.box) : undefined
  const today = todayISO()

  const stateOf = (it: WeekItem) => {
    const n = needOf(it)
    return it.optional ? (it.days.length ? `em ${plural(it.days.length, 'dia', 'dias')}` : 'ainda não usada') : n ? (n === 1 ? 'falta 1' : `faltam ${n}`) : 'tudo no lugar'
  }
  const pill = (s: WeekSource, it: WeekItem) => {
    const p = { src: s.key, id: it.id, from: null }
    const done = !it.daily && !needOf(it)
    const n = needOf(it)
    return (
      <li key={`${s.key}-${it.id}`}>
        <button
          type="button"
          className={cn('rw-pz', done && 'is-done', it.daily && 'is-out')}
          style={{ '--p': tint(s, it) } as CSSProperties}
          aria-pressed={it.daily ? undefined : isPicked(p)}
          aria-label={it.daily ? `Pôr ${it.title} todo dia` : `Escolher ${it.title} para pôr num dia${n > 1 ? `, faltam ${n}` : ''}`}
          title={it.daily ? 'De todo dia, fora da rotina: toque para pôr' : [it.sub, stateOf(it)].filter(Boolean).join(' · ')}
          onClick={() => (it.daily ? s.toggleDaily!(it.id) : setPicked(isPicked(p) ? null : p))}
          {...(it.daily ? {} : dragProps(p))}
        >
          {done && <Check aria-hidden />}
          {it.daily && <Plus aria-hidden />}
          {it.title}
          {n > 1 && <small>{n}×</small>}
        </button>
      </li>
    )
  }
  const chip = (s: WeekSource, it: WeekItem, d: number, from: string) => {
    const p = { src: s.key, id: it.id, from: d }
    if (it.auto)
      return (
        <span key={`${s.key}-${it.id}`} className="rw-chip is-auto" style={{ '--p': tint(s, it) } as CSSProperties} title={it.sub}>
          <span className="rw-chip-name">
            {it.title}
            <small>
              <Repeat aria-hidden /> {it.brief}
            </small>
          </span>
        </span>
      )
    return (
      <span key={`${s.key}-${it.id}`} className={cn('rw-chip', isPicked(p) && 'is-picked')} style={{ '--p': tint(s, it) } as CSSProperties} {...dragProps(p)}>
        <button type="button" className="rw-chip-name" onClick={() => setPicked(isPicked(p) ? null : p)} aria-pressed={isPicked(p)} aria-label={`Mudar de dia: ${it.title}`}>
          {it.title}
          {it.at && <small>{formatHM(it.at)}</small>}
        </button>
        <button type="button" className="rw-chip-x" onClick={() => s.setDays(it.id, it.days.filter((x) => x !== d))} aria-label={`Tirar ${it.title} de ${from}`}>
          <X aria-hidden />
        </button>
      </span>
    )
  }
  const here = (d: number, slot?: Slot) => shown.flatMap((s) => itemsOf(s).filter((i) => !i.daily && i.days.includes(d) && (!slot || slotAt(i, d) === slot)).map((it) => ({ s, it })))
  const rows = TURNS.filter((t) => t.slot !== 'sem' || WEEK.some((d) => here(d, 'sem').length))
  const wdToday = weekdayOfISO(today)
  const ask = () => toast({ message: 'Toque primeiro no que você quer pôr (em Para encaixar ou Mini rotinas) e depois no lugar.' })

  const details = cur && (
    <div className="rw-picked" style={{ '--p': tint(cur.s, cur.it) } as CSSProperties}>
      <span>
        <b>{cur.it.title}</b>
        <small>{[cur.it.sub, stateOf(cur.it)].filter(Boolean).join(' · ')}</small>
      </span>
      {cur.it.onEdit && (
        <button type="button" className="icon-btn pencil-btn" aria-label={`Editar ${cur.it.title}`} onClick={cur.it.onEdit}>
          <Pencil aria-hidden />
        </button>
      )}
      {cur.it.extra}
      <em>Agora toque no lugar dela.</em>
    </div>
  )

  return (
    <section className="rw" aria-label={label}>
      <div className="rw-top">
        {head ?? <span />}
        <div className="rw-actions">
          <small role="status">{total ? (total === 1 ? '1 mudança ainda não confirmada' : `${total} mudanças ainda não confirmadas`) : 'Tudo confirmado'}</small>
          <button type="button" className="rw-pill" disabled={!hasDraft} onClick={undo}>
            Desfazer
          </button>
          <button type="button" className="rw-pill is-main" disabled={!total} onClick={confirm}>
            Confirmar rotina
          </button>
        </div>
      </div>
      <div className="rw-filters">
        <div className="rw-seg" role="radiogroup" aria-label="Montar">
          {(['semana', 'mes'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} className="rw-pill" onClick={() => (setMode(m), setPicked(null))}>
              {m === 'semana' ? 'Semana' : 'Mês'}
            </button>
          ))}
        </div>
        {main.length > 1 && (
          <div className="rw-seg" role="group" aria-label="Mostrar">
            <button type="button" className="rw-pill" aria-pressed={!only} onClick={() => setOnly(null)}>
              Tudo
            </button>
            {main.map((s) => (
              <button key={s.key} type="button" className="rw-pill" style={{ '--p': s.color } as CSSProperties} aria-pressed={only === s.key} onClick={() => setOnly(only === s.key ? null : s.key)}>
                <i aria-hidden /> {s.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {wide ? (
        <WideWeek sources={sources} only={only} picked={picked} setPicked={setPicked} drop={drop} dragProps={dragProps} slotAt={slotAt} needOf={needOf} stateOf={stateOf} tint={tint} dailyOn={dailyOn} today={wdToday} details={details} />
      ) : (
        <>
          <div className={cn('rw-pools', !boxes.length && 'is-one')}>
            <section className="card rw-pool" aria-label="Para encaixar">
              <header>
                <h2>Para encaixar</h2>
                <small>{left ? `${left} faltando` : 'nada faltando'}</small>
              </header>
              {listed.length > 0 ? <ul className="rw-pzs">{listed.map(({ s, it }) => pill(s, it))}</ul> : <p className="m-0 text-sm text-muted">{(alone?.items.length ? null : alone?.empty) ?? (month ? 'Nada de todo mês para encaixar.' : 'Nada para encaixar.')}</p>}
              {pool.length > max && (
                <button type="button" className="rw-more" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                  {more ? 'Mostrar menos' : `Mostrar mais ${pool.length - max}`}
                </button>
              )}
              {cur && !cur.s.box ? (
                details
              ) : (
                listed.length > 0 && <p className="rw-hint">Toque numa e depois no lugar dela, ou arraste.</p>
              )}
              {!month && main.map((s) => s.adder && (!only || only === s.key) && <Fragment key={s.key}>{s.adder}</Fragment>)}
            </section>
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
                {s.items.length > 0 ? (
                  <ul>
                    {s.items.map((it) => {
                      const p = { src: s.key, id: it.id, from: null }
                      return (
                        <li key={it.id} className={cn('rw-item', isPicked(p) && 'is-picked')} style={{ '--p': tint(s, it) } as CSSProperties} {...dragProps(p)}>
                          <button type="button" className="rw-item-name" aria-pressed={isPicked(p)} aria-label={`Escolher ${it.title} para pôr num dia`} onClick={() => setPicked(isPicked(p) ? null : p)}>
                            <b>{it.title}</b>
                            <small>{[it.brief ?? it.sub, stateOf(it)].filter(Boolean).join(' · ')}</small>
                          </button>
                          {it.onEdit && (
                            <button type="button" className="icon-btn pencil-btn" aria-label={`Editar ${it.title}`} onClick={it.onEdit}>
                              <Pencil aria-hidden />
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="m-0 text-sm text-muted">{s.empty ?? 'Nenhuma ainda.'}</p>
                )}
                {s.more && s.items.length > 0 && (
                  <button type="button" className="rw-more" aria-expanded={s.more.open} onClick={s.more.toggle}>
                    {s.more.open ? 'Fechar os cartões' : 'Ver em cartões, com os passos'}
                  </button>
                )}
              </section>
            ))}
          </div>
          {month ? (
            <section className="card rw-week" aria-label="O mês">
              <div className="rw-days is-month" role="group" aria-label="Dias do mês">
                {MONTH.map((d) => (
                  <section key={d} className={cn('rw-day', picked && 'is-target', d === Number(today.slice(8)) && 'is-today')} aria-label={`Dia ${d}`} onDragOver={(e) => e.preventDefault()} onDrop={onDrop(d, 'sem')}>
                    <b>{d}</b>
                    {here(d).map(({ s, it }) => chip(s, it, d, `dia ${d}`))}
                    {picked && (
                      <button type="button" className="rw-here" aria-label={`Pôr no dia ${d}`} onClick={() => drop(d, 'sem', picked)}>
                        + pôr
                      </button>
                    )}
                  </section>
                ))}
              </div>
              <p className="m-0 mt-3 text-xs text-muted">Nos meses mais curtos, o dia 29, 30 ou 31 vale no último dia do mês.</p>
            </section>
          ) : (
            <section className="card rw-week" aria-label="A semana">
              {dailyOn.length > 0 && (
                <div className="rw-daily" aria-label="Todo dia">
                  <b>Todo dia</b>
                  {dailyOn.map(({ s, it }) => (
                    <span key={`${s.key}-${it.id}`} className="rw-tag" style={{ '--p': tint(s, it) } as CSSProperties}>
                      <Repeat aria-hidden /> {it.title}
                      {it.at && <small>{formatHM(it.at)}</small>}
                      {s.toggleDaily && (
                        <button type="button" onClick={() => s.toggleDaily!(it.id)} aria-label={`Tirar ${it.title} de todo dia`}>
                          <X aria-hidden />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              <div className={cn('rw-grid', picked && 'is-target')} tabIndex={0} role="group" aria-label="Turnos da semana">
                <span />
                {WEEK.map((d) => (
                  <b key={d} className={cn('rw-dh', d === wdToday && 'is-today')}>
                    {WEEKDAY_NAMES[d]!.slice(0, 3)}
                  </b>
                ))}
                {rows.map((t) => (
                  <Fragment key={t.slot}>
                    <div className={`rw-turn is-${t.slot}`}>
                      <Icon name={t.icon} aria-hidden />
                      {t.label}
                    </div>
                    {WEEK.map((d) => (
                      <section key={d} className={cn('rw-cell', d === wdToday && 'is-today')} aria-label={`${WEEKDAY_NAMES[d]}, ${t.label.toLowerCase()}`} onDragOver={(e) => e.preventDefault()} onDrop={onDrop(d, t.slot)}>
                        {here(d, t.slot).map(({ s, it }) => chip(s, it, d, WEEKDAY_NAMES[d]!))}
                        {t.slot !== 'sem' && (
                          <button type="button" className="rw-here" onClick={() => (picked ? drop(d, t.slot, picked) : ask())}>
                            + pôr aqui
                          </button>
                        )}
                      </section>
                    ))}
                  </Fragment>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      {foot}
      {note && <p className="m-0 text-xs text-muted">{note}</p>}
    </section>
  )
}
