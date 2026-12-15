import { useMemo, useState, type CSSProperties } from 'react'
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Copy, ListChecks, Trash2, Undo2 } from 'lucide-react'
import { Button, Dialog, Segmented, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import type { WardrobePlan } from '@/domain/entities'
import { fold, itemText, itemTitle, planState, PLAN_STATE_LABELS, type PlanState } from '@/domain/wardrobe'
import { addDaysISO, dateWithWeekday, todayISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { SearchBox } from '../common/SearchBox'
import { VHead } from '../visual/parts'
import { Empty, ItemPhoto } from './parts'
import { LookCanvas } from './lookView'
import { LooksInCalendarToggle, STATE_COLORS } from './DayLook'
import { useWardrobeActions, useWardrobeNav, type Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const PERIODS = ['Dia todo', 'Manhã', 'Tarde', 'Noite']
type View = 'mes' | 'semana' | 'dia'

const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`
const addMonths = (iso: string, n: number) => {
  const y = Number(iso.slice(0, 4))
  const m = Number(iso.slice(5, 7)) - 1 + n
  const d = new Date(Date.UTC(y, m, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`
}
const weekStart = (iso: string) => addDaysISO(iso, -weekdayOfISO(iso))
const dayNum = (iso: string) => Number(iso.slice(8, 10))

/** O mesmo “ids das peças que existem” em todo lugar (as excluídas não ganham uso). */
const useAlive = (w: Wardrobe) => useMemo(() => new Set(w.items.map((i) => i.id)), [w.items])

/** Calendário de looks: mês, semana e dia; vários looks por dia; Usei/Desfazer; usos à mão. */
export function CalendarPart({ w }: { w: Wardrobe }) {
  const nav = useWardrobeNav()
  const ui = useWardrobeUI()
  const today = todayISO()
  const day = nav.dia ?? today
  const view: View = nav.aba === 'semana' || nav.aba === 'dia' ? nav.aba : 'mes'
  const byDay = useMemo(() => {
    const m = new Map<string, WardrobePlan[]>()
    for (const p of w.plans) m.set(p.date, [...(m.get(p.date) ?? []), p])
    return m
  }, [w.plans])
  const wearDays = useMemo(() => new Set(w.wears.map((x) => x.date)), [w.wears])
  const pending = w.plans.filter((p) => planState(p, today) === 'nao-confirmado')
  const step = (n: number) => nav.setSub({ dia: view === 'mes' ? addMonths(day, n) : addDaysISO(day, n * (view === 'semana' ? 7 : 1)) })
  const title = view === 'mes' ? `${MONTHS[Number(day.slice(5, 7)) - 1]} de ${day.slice(0, 4)}` : view === 'semana' ? `semana de ${dateWithWeekday(weekStart(day), today)}` : dateWithWeekday(day, today)

  return (
    <div className="gr-cal">
      <div className="page-toolbar">
        <Segmented
          label="Visualização do calendário"
          value={view}
          onChange={(v) => nav.setSub({ aba: v === 'mes' ? undefined : v })}
          options={[
            { value: 'mes', label: 'Mês' },
            { value: 'semana', label: 'Semana' },
            { value: 'dia', label: 'Dia' },
          ]}
        />
        <div className="gr-cal-nav">
          <Button size="sm" variant="ghost" aria-label="Anterior" onClick={() => step(-1)}>
            <ChevronLeft aria-hidden />
          </Button>
          <b className="gr-cal-title">{title}</b>
          <Button size="sm" variant="ghost" aria-label="Próximo" onClick={() => step(1)}>
            <ChevronRight aria-hidden />
          </Button>
          {day !== today && (
            <Button size="sm" variant="secondary" onClick={() => nav.setSub({ dia: undefined })}>
              Hoje
            </Button>
          )}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => ui.openWear({ date: day <= today ? day : today })}>
            <ListChecks aria-hidden /> Registrar uso
          </Button>
          <Button size="sm" onClick={() => ui.openPlan({ date: day })}>
            <CalendarPlus aria-hidden /> Planejar look
          </Button>
        </div>
      </div>

      {pending.length > 0 && (
        <button type="button" className="gr-pending-note" onClick={() => nav.setSub({ dia: pending[pending.length - 1]!.date, aba: 'dia' })}>
          {pending.length === 1 ? '1 look planejado ficou sem confirmação' : `${pending.length} looks planejados ficaram sem confirmação`}: confirme se usou ou tire do calendário.
        </button>
      )}

      <LooksInCalendarToggle />

      <ul className="gr-cal-legend" aria-label="Legenda">
        {(Object.keys(STATE_COLORS) as PlanState[]).map((s) => (
          <li key={s}>
            <i style={{ background: STATE_COLORS[s] }} aria-hidden /> {PLAN_STATE_LABELS[s]}
          </li>
        ))}
      </ul>

      {view === 'mes' && <Month w={w} day={day} today={today} byDay={byDay} wearDays={wearDays} onPick={(d) => nav.setSub({ dia: d })} />}
      {view === 'semana' && <Week w={w} day={day} today={today} byDay={byDay} onPick={(d) => nav.setSub({ dia: d, aba: 'dia' })} />}
      <DayPanel w={w} day={day} today={today} plans={byDay.get(day) ?? []} />
    </div>
  )
}

function Month({ w, day, today, byDay, wearDays, onPick }: { w: Wardrobe; day: string; today: string; byDay: Map<string, WardrobePlan[]>; wearDays: Set<string>; onPick: (d: string) => void }) {
  const first = monthStart(day)
  const start = weekStart(first)
  const month = day.slice(0, 7)
  const cells = Array.from({ length: 42 }, (_, i) => addDaysISO(start, i))
  const rows = cells[35]!.slice(0, 7) === month ? 6 : 5
  return (
    <div className="gr-month" role="grid" aria-label="Mês">
      {WD.map((d) => (
        <span key={d} className="gr-month-wd" role="columnheader">
          {d}
        </span>
      ))}
      {cells.slice(0, rows * 7).map((d) => {
        const plans = byDay.get(d) ?? []
        return (
          <button key={d} type="button" role="gridcell" className={cn('gr-month-day', d.slice(0, 7) !== month && 'is-out', d === today && 'is-today', d === day && 'is-sel')} aria-selected={d === day} aria-label={`${dateWithWeekday(d, today)}: ${plans.length ? `${plans.length} ${plans.length === 1 ? 'look' : 'looks'}` : 'nenhum look'}`} onClick={() => onPick(d)}>
            <span className="gr-month-n">{dayNum(d)}</span>
            <span className="gr-month-looks">
              {plans.slice(0, 2).map((p) => {
                const l = p.lookId ? w.lookById.get(p.lookId) : undefined
                return (
                  <span key={p.id} className="gr-month-look" style={{ '--c': STATE_COLORS[planState(p, today)] } as CSSProperties}>
                    {l ? <LookCanvas look={l} itemById={w.itemById} o={w.o} /> : <span className="gr-canvas" />}
                  </span>
                )
              })}
              {plans.length > 2 && <small>+{plans.length - 2}</small>}
            </span>
            {!plans.length && wearDays.has(d) && <i className="gr-month-wear" title="Uso registrado" aria-hidden />}
          </button>
        )
      })}
    </div>
  )
}

function Week({ w, day, today, byDay, onPick }: { w: Wardrobe; day: string; today: string; byDay: Map<string, WardrobePlan[]>; onPick: (d: string) => void }) {
  const start = weekStart(day)
  return (
    <div className="gr-week">
      {Array.from({ length: 7 }, (_, i) => addDaysISO(start, i)).map((d) => {
        const plans = byDay.get(d) ?? []
        return (
          <button key={d} type="button" className={cn('gr-week-day', d === today && 'is-today', d === day && 'is-sel')} onClick={() => onPick(d)}>
            <span className="gr-week-head">
              {WD[weekdayOfISO(d)]} <b>{dayNum(d)}</b>
            </span>
            {plans.map((p) => {
              const l = p.lookId ? w.lookById.get(p.lookId) : undefined
              return (
                <span key={p.id} className="gr-week-look" style={{ '--c': STATE_COLORS[planState(p, today)] } as CSSProperties}>
                  {l ? <LookCanvas look={l} itemById={w.itemById} o={w.o} /> : <span className="gr-canvas" />}
                  <small>{[p.period, l?.name ?? 'look excluído'].filter(Boolean).join(' · ')}</small>
                </span>
              )
            })}
            {!plans.length && <small className="text-muted">—</small>}
          </button>
        )
      })}
    </div>
  )
}

/** O dia escolhido: cada look com estado e ações, e os usos registrados naquele dia. */
function DayPanel({ w, day, today, plans }: { w: Wardrobe; day: string; today: string; plans: WardrobePlan[] }) {
  const ui = useWardrobeUI()
  const act = useWardrobeActions()
  const alive = useAlive(w)
  const [dup, setDup] = useState<string | null>(null)
  const [dupDate, setDupDate] = useState(addDaysISO(day, 7))
  const wears = w.wears.filter((x) => x.date === day)
  const change = (p: WardrobePlan, lookId: string) => {
    if (p.status === 'usado') {
      // usado: os usos acompanham a troca (tira os do look antigo, põe os do novo)
      const others = w.wears.filter((x) => x.planId !== p.id)
      act.undoPlan(p, w.wears)
      act.updatePlan(p.id, { lookId })
      act.confirmPlan({ ...p, lookId }, w.lookById.get(lookId), others, alive)
    } else act.updatePlan(p.id, { lookId })
  }
  return (
    <section className="vi-card gr-day">
      <VHead title={dateWithWeekday(day, today)} level={3} text={day > today ? 'Planeje com antecedência; no dia, marque “Usei”.' : undefined}>
        <Button size="sm" variant="secondary" onClick={() => ui.openPlan({ date: day })}>
          <CalendarPlus aria-hidden /> Planejar
        </Button>
      </VHead>
      {plans.length === 0 && <p className="m-0 text-sm text-muted">Nenhum look neste dia.</p>}
      <ul className="gr-day-list">
        {plans.map((p) => {
          const l = p.lookId ? w.lookById.get(p.lookId) : undefined
          const st = planState(p, today)
          return (
            <li key={p.id} className="gr-day-plan" style={{ '--c': STATE_COLORS[st] } as CSSProperties}>
              <button type="button" className="gr-day-pic" disabled={!l} onClick={() => l && ui.openLook(l.id)} aria-label={l ? `Abrir o look ${l.name}` : 'Look excluído'}>
                {l ? <LookCanvas look={l} itemById={w.itemById} o={w.o} /> : <span className="gr-canvas" />}
              </button>
              <div className="gr-day-info">
                <span className="gr-state" style={{ '--c': STATE_COLORS[st] } as CSSProperties}>
                  {PLAN_STATE_LABELS[st]}
                </span>
                <b>{l?.name ?? 'Look excluído'}</b>
                <small className="text-muted">{[p.period, p.purpose].filter(Boolean).join(' · ') || 'sem período'}</small>
                <label className="gr-inline-select">
                  <span className="sr-only">Trocar o look</span>
                  <select value={p.lookId ?? ''} onChange={(e) => e.target.value && change(p, e.target.value)}>
                    {!l && <option value="">Escolher outro look…</option>}
                    {w.looks.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.id === p.lookId ? `Look: ${x.name}` : `Trocar por: ${x.name}`}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-wrap gap-1">
                  {st === 'usado' ? (
                    <Button size="sm" variant="secondary" onClick={() => act.undoPlan(p, w.wears)}>
                      <Undo2 aria-hidden /> Desfazer “Usei”
                    </Button>
                  ) : (
                    <Button size="sm" disabled={!l || day > today} title={day > today ? 'Dá para confirmar no dia' : undefined} onClick={() => act.confirmPlan(p, l, w.wears, alive)}>
                      <Check aria-hidden /> Usei
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setDup(dup === p.id ? null : p.id)}>
                    <Copy aria-hidden /> Repetir em outro dia
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Tirar do calendário" onClick={() => act.removePlan(p, w.wears)}>
                    <Trash2 aria-hidden /> Tirar
                  </Button>
                </div>
                {dup === p.id && (
                  <div className="gr-dup">
                    <TextField label="Repetir em" type="date" value={dupDate} onChange={(e) => setDupDate(e.target.value)} />
                    <Button
                      size="sm"
                      disabled={!dupDate}
                      onClick={() => {
                        act.insertPlan({ date: dupDate, lookId: p.lookId ?? null, period: p.period ?? null, purpose: p.purpose ?? null, status: 'planejado', notes: null, position: Date.now() })
                        setDup(null)
                        toast({ message: `Look planejado para ${dateWithWeekday(dupDate, today)}.` })
                      }}
                    >
                      Planejar
                    </Button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <div className="gr-day-wears">
        <VHead title="Peças usadas neste dia" level={3}>
          {day <= today && (
            <Button size="sm" variant="ghost" onClick={() => ui.openWear({ date: day })}>
              <ListChecks aria-hidden /> Registrar
            </Button>
          )}
        </VHead>
        {wears.length ? (
          <ul className="gr-wear-list">
            {wears.map((x) => {
              const it = w.itemById.get(x.itemId)
              if (!it) return null
              return (
                <li key={x.id}>
                  <button type="button" className="gr-mini-open" onClick={() => ui.openItem(it.id)}>
                    <ItemPhoto item={it} o={w.o} className="gr-mini-pic" />
                    <span className="truncate">{itemTitle(it, w.o)}</span>
                  </button>
                  <small className="text-muted">{x.source === 'calendario' ? 'pelo “Usei”' : 'à mão'}</small>
                  <button type="button" className="gr-icon-btn" aria-label={`Apagar o uso de ${itemTitle(it, w.o)}`} onClick={() => act.removeWear(x)}>
                    <Trash2 aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">Nenhum uso registrado.</p>
        )}
      </div>
    </section>
  )
}

/** Planejar um look num dia (com período ou finalidade). */
export type PlanSeed = { date?: string; lookId?: string | null; purpose?: string; placeId?: string }
export function PlanDialog({ w, seed, onClose }: { w: Wardrobe; seed: PlanSeed; onClose: () => void }) {
  const act = useWardrobeActions()
  const ui = useWardrobeUI()
  const [date, setDate] = useState(seed.date ?? todayISO())
  const [lookId, setLookId] = useState<string | null>(seed.lookId ?? null)
  const [period, setPeriod] = useState<string | null>(null)
  const [purpose, setPurpose] = useState(seed.purpose ?? '')
  const [q, setQ] = useState('')
  const link = useInsert('entity_links')
  const list = w.looks.filter((l) => !q.trim() || fold(l.name).includes(fold(q.trim())))
  const save = () => {
    if (!lookId || !date) return
    act.insertPlan({ date, lookId, period, purpose: purpose.trim() || null, status: 'planejado', notes: null, position: Date.now() })
    if (seed.placeId) link.mutate({ fromType: 'look', fromId: lookId, toType: 'lugar', toId: seed.placeId, relation: 'para ir a' })
    toast({ message: `Look planejado para ${dateWithWeekday(date)}.` })
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Planejar look" description="O mesmo dia pode ter vários looks (manhã, noite, academia…).">
      <div className="gr-form">
        <TextField label="Dia" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <div className="gr-field">
          <span className="field-label">Período</span>
          <div className="gr-chips" role="group" aria-label="Período">
            {PERIODS.map((p) => (
              <button key={p} type="button" className="chip gr-chip" aria-pressed={period === p} onClick={() => setPeriod(period === p ? null : p)}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <TextField label="Para quê (opcional)" list="gr-purposes" placeholder="Ex.: reunião, aniversário" value={purpose} maxLength={60} onChange={(e) => setPurpose(e.target.value)} />
        <datalist id="gr-purposes">{w.o.ocasiao.map((o) => <option key={o.key} value={o.name} />)}</datalist>
        <span className="field-label">Look</span>
        {w.looks.length === 0 ? (
          <Empty
            action={
              <Button size="sm" onClick={() => (onClose(), ui.openLook('novo'))}>
                Montar um look
              </Button>
            }
          >
            Você ainda não tem looks salvos.
          </Empty>
        ) : (
          <>
            {w.looks.length > 6 && <SearchBox value={q} onChange={setQ} label="Buscar look" />}
            <ul className="gr-look-pick">
              {list.map((l) => (
                <li key={l.id}>
                  <button type="button" className={cn('gr-look-mini', lookId === l.id && 'is-on')} aria-pressed={lookId === l.id} onClick={() => setLookId(l.id)}>
                    <LookCanvas look={l} itemById={w.itemById} o={w.o} />
                    <b>{l.name}</b>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="gr-dialog-foot">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!lookId || !date} onClick={save}>
            Planejar
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** Registrar uso à mão: as peças (ou um look, que já marca as peças dele) num dia. Sem repetir o que já está registrado. */
export function WearDialog({ w, seed, onClose }: { w: Wardrobe; seed: { itemIds?: string[]; lookId?: string | null; date?: string }; onClose: () => void }) {
  const act = useWardrobeActions()
  const alive = useAlive(w)
  const today = todayISO()
  const [date, setDate] = useState(seed.date ?? today)
  const [lookId, setLookId] = useState<string>(seed.lookId ?? '')
  const [ids, setIds] = useState<string[]>(seed.itemIds ?? (seed.lookId ? (w.lookById.get(seed.lookId)?.itemIds ?? []) : []))
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const needle = fold(q.trim())
    return w.items.filter((i) => !i.archived && (!needle || itemText(i, w.o).includes(needle)))
  }, [w.items, w.o, q])
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])
  const save = () => {
    const n = act.addWears(ids, date, lookId || null, w.wears, alive)
    const skipped = ids.filter((id) => alive.has(id)).length - n
    toast({ message: `${n} ${n === 1 ? 'uso registrado' : 'usos registrados'}${skipped > 0 ? ` (${skipped} já ${skipped === 1 ? 'estava' : 'estavam'} nesse dia)` : ''}.` })
    onClose()
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Registrar uso" description="Marque as peças que você usou. O mesmo dia conta uma vez por peça.">
      <div className="gr-form">
        <TextField label="Dia" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        {w.looks.length > 0 && (
          <label className="field">
            <span className="field-label">Look (opcional: marca as peças dele)</span>
            <select
              className="input"
              value={lookId}
              onChange={(e) => {
                setLookId(e.target.value)
                const l = w.lookById.get(e.target.value)
                if (l) setIds([...new Set([...ids, ...l.itemIds.filter((x) => alive.has(x))])])
              }}
            >
              <option value="">Sem look</option>
              {w.looks.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="field-label">Peças ({ids.length})</span>
        <SearchBox value={q} onChange={setQ} label="Buscar peça" />
        {list.length ? (
          <ul className="gr-pick-grid is-small">
            {list.map((it) => (
              <li key={it.id}>
                <button type="button" className={cn('gr-pick', ids.includes(it.id) && 'is-on')} aria-pressed={ids.includes(it.id)} onClick={() => toggle(it.id)}>
                  <ItemPhoto item={it} o={w.o} />
                  <span>{itemTitle(it, w.o)}</span>
                  {ids.includes(it.id) && (
                    <span className="gr-sugg-check" aria-hidden>
                      <Check />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">Nenhuma peça.</p>
        )}
        <div className="gr-dialog-foot">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!ids.length || !date || date > today} onClick={save}>
            Registrar {ids.length ? `${ids.length} ${ids.length === 1 ? 'peça' : 'peças'}` : ''}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
