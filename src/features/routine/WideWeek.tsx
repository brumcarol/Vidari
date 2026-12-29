import { useRef, useState, type CSSProperties, type DragEvent, type HTMLAttributes, type ReactNode } from 'react'
import { ChevronDown, Pencil, Plus, Repeat, Undo2, X } from 'lucide-react'
import type { Slot } from '@/domain/practices'
import { levelOf, loadLabel, loadOf, suggestDays } from '@/domain/week-load'
import { cn } from '@/lib/cn'
import { formatHM } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { WEEKDAY_NAMES } from '../calendar/shared'
import { SearchBox } from '../common/SearchBox'
import type { Pick, WeekItem, WeekSource } from './WeekPlanner'

const WEEK = [0, 1, 2, 3, 4, 5, 6]
const TURNS: { slot: Slot; label: string }[] = [
  { slot: 'manha', label: 'Manhã' },
  { slot: 'tarde', label: 'Tarde' },
  { slot: 'noite', label: 'Noite' },
  { slot: 'sem', label: 'Qualquer hora' },
]
type Row = { s: WeekSource; it: WeekItem }
const LEVEL_CLASS = { leve: 'is-leve', médio: 'is-medio', pesado: 'is-pesado' } as const
const color = (c: string) => ({ '--p': c }) as CSSProperties

/**
 * O Montar a rotina geral (29/12, prévia aprovada): o que falta fica parado de um lado, por área e com busca, e a semana inteira do outro,
 * com o peso de cada dia e as tarefas em linhas finas. Tocar no dia mostra tudo dele, maior.
 */
export function WideWeek({ sources, only, picked, setPicked, drop, dragProps, slotAt, needOf, stateOf, tint, dailyOn, today, details }: {
  sources: WeekSource[]
  only: string | null
  picked: Pick | null
  setPicked: (p: Pick | null) => void
  drop: (day: number, slot: Slot, p: Pick | null) => void
  dragProps: (p: Pick) => HTMLAttributes<HTMLElement>
  slotAt: (it: WeekItem, d: number) => Slot
  needOf: (it: WeekItem) => number
  stateOf: (it: WeekItem) => string
  tint: (s: WeekSource, it: WeekItem) => string
  dailyOn: Row[]
  /** o dia da semana de hoje */
  today: number
  /** editar, vezes, duração e horário do que está escolhido */
  details: ReactNode
}) {
  const [q, setQ] = useState('')
  const [view, setView] = useState<'tarefas' | 'peso'>('tarefas')
  const [shut, setShut] = useState<Record<string, boolean>>({})
  const [placed, setPlaced] = useState(false)
  const [near, setNear] = useState(today)
  const [before, setBefore] = useState<{ s: string; days: Record<string, number[]> }[] | null>(null)
  const week = useRef<HTMLElement>(null)
  const dayRef = useRef<HTMLElement>(null)
  const phone = () => window.matchMedia('(max-width: 640px)').matches

  const itemsOf = (s: WeekSource) => s.items.filter((i) => !i.month)
  const every: Row[] = sources.flatMap((s) => itemsOf(s).filter((i) => !i.daily).map((it) => ({ s, it })))
  const onDay = (d: number) => every.filter(({ it }) => it.days.includes(d))
  // o que entra sozinho pela Lua não é de toda semana: aparece, mas não pesa
  const weight = (d: number) => loadOf(onDay(d).filter((x) => !x.it.auto).map((x) => x.it))
  const visible = ({ s }: Row) => s.box || !only || s.key === only
  const isPicked = (p: Pick) => picked?.src === p.src && picked.id === p.id && picked.from === p.from
  const choose = (p: Pick) => {
    const off = isPicked(p)
    setPicked(off ? null : p)
    // no celular a lista e a semana não cabem juntas: vai para a semana
    if (!off && p.from === null && phone()) setTimeout(() => week.current?.scrollIntoView({ block: 'start' }))
  }
  const target = (d: number, slot: Slot | null) => ({
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      try {
        drop(d, slot ?? 'sem', JSON.parse(e.dataTransfer.getData('text/plain')) as Pick)
      } catch {
        /* algo que não é daqui */
      }
    },
  })

  const missing = every.filter(({ s, it }) => !s.box && !it.optional && needOf(it) > 0)
  const setMany = (s: WeekSource, days: Record<string, number[]>) => (s.setMany ? s.setMany(days) : Object.entries(days).forEach(([id, d]) => s.setDays(id, d)))
  const suggest = () => {
    const r = suggestDays(missing.map(({ s, it }) => ({ key: `${s.key}|${it.id}`, minutes: it.minutes, days: it.days, times: it.times })), WEEK.map(weight))
    const old: { s: string; days: Record<string, number[]> }[] = []
    for (const s of sources) {
      const mine = missing.filter((x) => x.s.key === s.key && r.has(`${s.key}|${x.it.id}`))
      if (!mine.length) continue
      old.push({ s: s.key, days: Object.fromEntries(mine.map((x) => [x.it.id, x.it.days])) })
      setMany(s, Object.fromEntries(mine.map((x) => [x.it.id, r.get(`${s.key}|${x.it.id}`)!])))
    }
    setBefore(old)
    setPicked(null)
  }
  const unsuggest = () => {
    before?.forEach((b) => {
      const s = sources.find((x) => x.key === b.s)
      if (s) setMany(s, b.days)
    })
    setBefore(null)
  }

  const poolItem = ({ s, it }: Row) => {
    const p = { src: s.key, id: it.id, from: null }
    const n = needOf(it)
    const time = it.minutes ? loadLabel(it.minutes) : ''
    return (
      <li key={it.id}>
        {it.daily ? (
          <button type="button" className="rx-it is-out" style={color(tint(s, it))} aria-label={`Pôr ${it.title} todo dia`} title="De todo dia, fora da rotina: toque para pôr" onClick={() => s.toggleDaily!(it.id)}>
            <Plus aria-hidden /> <span>{it.title}</span>
            <small>todo dia</small>
          </button>
        ) : (
          <button type="button" className={cn('rx-it', !n && !it.optional && 'is-ok')} style={color(tint(s, it))} aria-pressed={isPicked(p)} aria-label={`Escolher ${it.title} para pôr num dia${n > 1 ? `, faltam ${n}` : ''}`} title={[it.sub, stateOf(it)].filter(Boolean).join(' · ')} onClick={() => choose(p)} {...dragProps(p)}>
            <span>{it.title}</span>
            <small>{[n > 1 ? `${n}×` : '', time].filter(Boolean).join(' · ')}</small>
          </button>
        )}
        {isPicked(p) && details}
      </li>
    )
  }
  const groups = [...sources.filter((s) => !s.box && (!only || s.key === only)), ...sources.filter((s) => s.box)].map((s) => {
    const all = itemsOf(s).filter((i) => !i.auto && !(i.daily && (i.dailyOn || !s.toggleDaily)))
    const open = all.filter((i) => i.daily || i.optional || needOf(i) > 0 || isPicked({ src: s.key, id: i.id, from: null }))
    return { s, all, ok: all.length - open.length, list: (placed ? all : open).filter((i) => !q.trim() || matchesQuery(`${i.title} ${i.sub ?? ''}`, q)) }
  })
  const okTotal = groups.reduce((n, g) => n + g.ok, 0)
  const left = groups.filter((g) => !g.s.box).reduce((n, g) => n + g.all.filter((i) => !i.optional).reduce((m, i) => m + needOf(i), 0), 0)
  const cur = picked ? every.find((x) => x.s.key === picked.src && x.it.id === picked.id) : null
  const nearRows = (slot: Slot) => onDay(near).filter(visible).filter(({ it }) => slotAt(it, near) === slot)

  return (
    <div className="rx">
      <div className="rx-tools">
        <div className="rw-seg" role="group" aria-label="Como ver a semana">
          <button type="button" className="rw-pill" aria-pressed={view === 'tarefas'} onClick={() => setView('tarefas')}>
            Tarefas
          </button>
          <button type="button" className="rw-pill" aria-pressed={view === 'peso'} onClick={() => setView('peso')}>
            Só o peso
          </button>
        </div>
        {before ? (
          <button type="button" className="rw-pill" onClick={unsuggest}>
            <Undo2 aria-hidden /> Desfazer a sugestão
          </button>
        ) : (
          <button type="button" className="rw-pill" disabled={!missing.length} onClick={suggest} title="Põe o que falta nos dias mais leves. Você confere antes de confirmar.">
            Sugerir os dias mais leves
          </button>
        )}
      </div>
      <div className="rx-two">
        <section className="card rx-pool" aria-label="Para encaixar">
          <header>
            <h2>Para encaixar</h2>
            <small>{left ? `${left} faltando` : 'nada faltando'}</small>
          </header>
          <SearchBox label="Buscar no que falta encaixar" value={q} onChange={setQ} className="rx-q" />
          {groups.map(({ s, all, list }) => {
            if (q.trim() && !list.length) return null
            const n = s.box ? all.length : all.filter((i) => !i.optional).reduce((m, i) => m + needOf(i), 0)
            const body = (
              <>
                <div className="rx-g">
                  <button type="button" className="rx-gt" aria-expanded={!shut[s.key]} style={color(s.color)} onClick={() => setShut({ ...shut, [s.key]: !shut[s.key] })}>
                    <i aria-hidden /> <b>{s.label}</b>
                    <small>{n || (all.length ? 'tudo no lugar' : '')}</small>
                    <ChevronDown aria-hidden />
                  </button>
                  {s.onNew && (
                    <button type="button" className="text-add" onClick={s.onNew}>
                      <Plus aria-hidden /> Nova
                    </button>
                  )}
                </div>
                {!shut[s.key] && (
                  <>
                    {list.length > 0 && <ul>{list.map((it) => poolItem({ s, it }))}</ul>}
                    {!all.length && (only === s.key || s.box) && <p className="m-0 text-sm text-muted">{s.empty ?? 'Nada aqui ainda.'}</p>}
                    {!q.trim() && s.adder}
                    {s.more && all.length > 0 && (
                      <button type="button" className="rw-more" aria-expanded={s.more.open} onClick={s.more.toggle}>
                        {s.more.open ? 'Fechar os cartões' : 'Ver em cartões, com os passos'}
                      </button>
                    )}
                  </>
                )}
              </>
            )
            return s.box ? (
              <section key={s.key} aria-label={s.label}>
                {body}
              </section>
            ) : (
              <div key={s.key}>{body}</div>
            )
          })}
          {q.trim() && groups.every((g) => !g.list.length) && <p className="m-0 text-sm text-muted">Nada com esse nome.</p>}
          {okTotal > 0 && (
            <button type="button" className="rw-more" aria-expanded={placed} onClick={() => setPlaced((v) => !v)}>
              {placed ? 'Esconder o que já tem lugar' : `Mostrar também o que já tem lugar (${okTotal})`}
            </button>
          )}
        </section>
        <div className="rx-right">
          <section ref={week} className="card rx-week" aria-label="A semana">
            {dailyOn.length > 0 && (
              <div className="rw-daily" aria-label="Todo dia">
                <b>Todo dia</b>
                {dailyOn.map(({ s, it }) => (
                  <span key={`${s.key}-${it.id}`} className="rx-daily" style={color(tint(s, it))}>
                    <i aria-hidden /> {it.title}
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
            <div className={cn('rx-days', picked && 'is-target', view === 'peso' && 'is-peso')}>
              {WEEK.map((d) => {
                const rows = onDay(d)
                const min = weight(d)
                const level = levelOf(min)
                const mine = rows.filter((x) => !x.it.auto)
                return (
                  <section key={d} className={cn('rx-d', d === today && 'is-today', d === near && 'is-near')} aria-label={WEEKDAY_NAMES[d]} {...target(d, null)}>
                    <button type="button" className="rx-dt" aria-pressed={d === near} aria-label={`Ver ${WEEKDAY_NAMES[d]} de perto: ${level}, ${mine.length} ${mine.length === 1 ? 'tarefa' : 'tarefas'}, ${loadLabel(min)}`} onClick={() => (setNear(d), phone() && setTimeout(() => dayRef.current?.scrollIntoView({ block: 'start' })))}>
                      <b>{WEEKDAY_NAMES[d]}</b>
                      <em className={LEVEL_CLASS[level]}>{mine.length ? level : 'livre'}</em>
                      <span className="rx-w" aria-hidden>
                        {sources.map((s) => {
                          const m = loadOf(mine.filter((x) => x.s.key === s.key).map((x) => x.it))
                          return m ? <i key={s.key} style={{ ...color(s.color), width: `${(m / Math.max(180, min)) * 100}%` }} /> : null
                        })}
                      </span>
                      <small>
                        {mine.length ? `${mine.length} ${mine.length === 1 ? 'tarefa' : 'tarefas'} · ${loadLabel(min)}` : 'nada ainda'}
                      </small>
                    </button>
                    {TURNS.map((t) => {
                      const list = rows.filter(visible).filter(({ it }) => slotAt(it, d) === t.slot)
                      if (!list.length && (!picked || t.slot === 'sem')) return null
                      return (
                        <section key={t.slot} className="rx-t" aria-label={`${WEEKDAY_NAMES[d]}, ${t.label.toLowerCase()}`} {...target(d, t.slot)}>
                          <small className="rx-tl">{t.label}</small>
                          {list.map(({ s, it }) => {
                            const p = { src: s.key, id: it.id, from: d }
                            return it.auto ? (
                              <span key={`${s.key}-${it.id}`} className="rx-l is-auto" style={color(tint(s, it))} title={it.sub}>
                                <Repeat aria-hidden /> <span>{it.title}</span>
                              </span>
                            ) : (
                              <button key={`${s.key}-${it.id}`} type="button" className="rx-l" style={color(tint(s, it))} aria-pressed={isPicked(p)} aria-label={`Mudar de dia: ${it.title}`} title={it.title} onClick={() => choose(p)} {...dragProps(p)}>
                                <i aria-hidden /> <span>{it.title}</span>
                              </button>
                            )
                          })}
                          {picked && t.slot !== 'sem' && (
                            <button type="button" className="rx-put" onClick={() => drop(d, t.slot, picked)}>
                              <span>+ pôr aqui</span>
                              <span aria-hidden>{t.label}</span>
                            </button>
                          )}
                        </section>
                      )
                    })}
                  </section>
                )
              })}
            </div>
          </section>
          <section ref={dayRef} className="card rx-near" aria-label={`${WEEKDAY_NAMES[near]}, de perto`}>
            <header>
              <h2>{WEEKDAY_NAMES[near]}, de perto</h2>
              <small>
                {onDay(near).some((x) => !x.it.auto) ? `${levelOf(weight(near))} · ${loadLabel(weight(near))}` : 'livre'}
              </small>
            </header>
            <div>
              {TURNS.filter((t) => t.slot !== 'sem' || nearRows('sem').length).map((t) => (
                <div key={t.slot}>
                  <b>{t.label}</b>
                  {nearRows(t.slot).map(({ s, it }) => (
                    <div key={`${s.key}-${it.id}`} className="rx-r" style={color(tint(s, it))}>
                      <i aria-hidden /> <span>{it.title}</span>
                      <small>{[it.at ? formatHM(it.at) : '', it.auto ? it.brief : it.minutes ? loadLabel(it.minutes) : ''].filter(Boolean).join(' · ')}</small>
                      {it.onEdit && (
                        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${it.title}`} onClick={it.onEdit}>
                          <Pencil aria-hidden />
                        </button>
                      )}
                      {!it.auto && (
                        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${it.title} de ${WEEKDAY_NAMES[near]}`} onClick={() => s.setDays(it.id, it.days.filter((x) => x !== near))}>
                          <X aria-hidden />
                        </button>
                      )}
                    </div>
                  ))}
                  {!nearRows(t.slot).length && <p className="m-0 text-sm text-muted">livre</p>}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
      <p className="m-0 text-xs text-muted">O peso soma os minutos: até 1h é leve, até 2h é médio, acima disso é pesado. O que não tem tempo anotado conta 15 minutos. O que é de todo dia não entra na soma.</p>
      {cur && (
        <div className="rx-bar">
          <span>
            <b>{cur.it.title}</b>: toque no lugar dela
          </span>
          <button type="button" onClick={() => setPicked(null)}>
            Cancelar
          </button>
        </div>
      )}
    </div>
  )
}
