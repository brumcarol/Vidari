import { Pentagram } from '@/design-system/icons/ornaments'
import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { Card, Checkbox, EmptyState, Segmented } from '@/design-system/components'
import { lateLabel, roomLabel, routineLate } from '@/domain/house'
import { LateToggle, useLateShown } from '@/features/common/LateToggle'
import { calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { isOwnModuleRoutine, useRoutineForDay, useToggleRoutine } from '@/domain/day'
import { monthEndOf, monthStartOf, weekStartOf } from '@/domain/habits'
import { pillarVar } from '@/domain/pillars'
import { useCollection } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { addDaysISO, formatTime, todayISO } from '@/lib/format'
import { newId, nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { emptyConfig } from '@/views/types'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { DayDialog } from '@/features/day/DayDialog'
import { DragHandle, useDragReorder } from '@/features/common/Reorder'
import { useDayPeriods } from '@/features/calendar/useDayPeriods'
import { placeAt, slotOfAnchor, sortPlaced } from '@/domain/day-order'
import { toast } from '@/design-system/components/Toaster'

type Filter = 'todas' | 'espiritual'
type Period = 'day' | 'week' | 'month'
const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Diária' },
  { value: 'week', label: 'Semanal' },
  { value: 'month', label: 'Mensal' },
]
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WD_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** A escolha Diária/Semanal/Mensal fica salva (tabela `views`, página "dashboard-rotina"), em todos os aparelhos. */
function useRoutinePeriod(): [Period, (p: Period) => void] {
  const q = useCollection('views')
  const row = (q.data ?? []).find((v) => v.pageKey === 'dashboard-rotina' && !v.deletedAt)
  const value: Period = row && (['day', 'week', 'month'] as string[]).includes(row.type) ? (row.type as Period) : 'day'
  const set = (p: Period) => {
    if (row) return enqueue('views', 'update', row.id, { type: p, name: p, updatedAt: nowISO() })
    const id = newId()
    const now = nowISO()
    enqueue('views', 'insert', id, { id, pageKey: 'dashboard-rotina', source: 'routine', type: p, name: p, position: 0, config: emptyConfig(), createdAt: now, updatedAt: now })
  }
  return [value, set]
}

/** Só a rotina geral do Calendário (a Rotina da casa fica no bloco Casa). */
function routineOn(data: CalendarData, iso: string, filter: Filter) {
  return calendarItemsOn(data, iso, null).filter((i) => {
    if (i.kind !== 'routine') return false
    const b = data.routine.find((x) => x.id === i.id)
    return !!b && !isOwnModuleRoutine(b) && (filter === 'todas' || b.spiritual)
  })
}

/** Semanal: uma linha por atividade, um quadradinho por dia (com check até hoje). */
function RoutineWeek({ data, filter, today }: { data: CalendarData; filter: Filter; today: string }) {
  const toggle = useToggleCalendarItem(data.tasks)
  const start = weekStartOf(today)
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
  const byDay = useMemo(() => days.map((d) => routineOn(data, d, filter)), [data, filter, start]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows: { id: string; title: string; pillar: CalendarItem['pillar']; color?: string | null }[] = []
  for (const list of byDay) for (const it of list) if (!rows.some((r) => r.id === it.id)) rows.push({ id: it.id, title: it.title, pillar: it.pillar, color: it.color })
  if (!rows.length) return <EmptyState title="Nada na rotina desta semana" />
  return (
    <div className="rt-week" role="table" aria-label="Rotina da semana">
      <div className="rt-week-row rt-week-head" role="row">
        <span role="columnheader" />
        {days.map((d, i) => (
          <span key={d} role="columnheader" className={cn(d === today && 'is-today')} aria-label={WD_NAMES[i]}>
            {WD[i]}
          </span>
        ))}
      </div>
      {rows.map((r) => (
        <div key={r.id} className="rt-week-row" role="row" style={{ '--p': r.color ?? (r.pillar ? pillarVar(r.pillar) : 'var(--v-brand)') } as React.CSSProperties}>
          <span role="rowheader" className="truncate text-sm">
            {r.title}
          </span>
          {days.map((d, i) => {
            const it = byDay[i]!.find((x) => x.id === r.id)
            return (
              <span key={d} role="cell">
                {it && (
                  <button type="button" className={cn('rt-cell', it.done && 'is-on')} disabled={d > today} aria-pressed={it.done} aria-label={`${r.title}, ${WD_NAMES[i]}: ${it.done ? 'feita' : 'a fazer'}`} onClick={() => toggle(it, d, !it.done)}>
                    {it.done && <Check className="h-3 w-3" strokeWidth={3} />}
                  </button>
                )}
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Mensal: o mês em quadradinhos; quanto mais da rotina feita, mais forte a cor. Tocar abre o dia. */
function RoutineMonth({ data, filter, today }: { data: CalendarData; filter: Filter; today: string }) {
  const [open, setOpen] = useState<string | null>(null)
  const first = monthStartOf(today)
  const last = monthEndOf(today)
  const lead = new Date(first + 'T12:00:00Z').getUTCDay()
  const days: string[] = []
  for (let d = first; d <= last; d = addDaysISO(d, 1)) days.push(d)
  const stats = useMemo(() => days.map((d) => { const l = routineOn(data, d, filter); return { total: l.length, done: l.filter((x) => x.done).length } }), [data, filter, first]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="rt-month" aria-label="Rotina do mês">
        {WD.map((w, i) => (
          <span key={i} className="rt-month-wd" aria-hidden>
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {days.map((d, i) => {
          const s = stats[i]!
          const pct = s.total ? s.done / s.total : 0
          return (
            <button key={d} type="button" className={cn('rt-day', d === today && 'is-today', d > today && 'is-future')} style={{ '--f': `${Math.round(pct * 55)}%` } as React.CSSProperties} onClick={() => setOpen(d)} aria-label={`Dia ${Number(d.slice(8))}: ${s.done} de ${s.total} feitas. Abrir o dia`}>
              {Number(d.slice(8))}
            </button>
          )
        })}
      </div>
      <DayDialog date={open} onOpenChange={(o) => !o && setOpen(null)} />
    </>
  )
}

/** Rotina de hoje: atividades da rotina diária, com conclusão direto no Dashboard. */
export function RoutineWidget() {
  const today = todayISO()
  const { items: dayItems, isLoading } = useRoutineForDay(today)
  // a Rotina da casa aparece no bloco Casa, não aqui
  const items = dayItems.filter((i) => !isOwnModuleRoutine(i.block))
  const toggle = useToggleRoutine()
  const [filter, setFilter] = useState<Filter>('todas')
  const [period, setPeriod] = useRoutinePeriod()
  const { data } = useCalendarData()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const [showLate, setShowLate] = useLateShown('inicio-rotina', false)
  const late = routineLate(data.routine.filter((b) => !isOwnModuleRoutine(b) && (filter === 'todas' || b.spiritual)), data.routineLogs, today).filter((l) => !items.some((i) => i.block.id === l.block.id))
  const now = formatTime(new Date())
  const periods = useDayPeriods()
  const keyed = (filter === 'espiritual' ? items.filter((i) => i.block.spiritual) : items).map((i) => ({ ...i, key: `r:${i.block.id}`, start: i.block.startTime ?? null, position: i.block.position }))
  // a mesma ordem da Diária do Calendário: as sem horário ficam onde você arrastou, entre as com horário
  const list = sortPlaced(keyed, periods.after)
  const currentIdx = list.findLastIndex((i) => !!i.block.startTime && i.block.startTime <= now && !i.log?.done)
  const done = list.filter((i) => i.log?.done).length
  const blocks = list.map((i) => i.block)
  const reorder = useDragReorder('routine_blocks', blocks, {
    onMove: (id, to) => {
      const item = list.find((x) => x.block.id === id)
      if (!item) return
      if (item.start) return toast({ message: 'As atividades com horário seguem o relógio. Para mudar, troque o horário em Editar.' })
      const { anchor, positions } = placeAt(list.filter((x) => x !== item), item, to, periods.after)
      const cal = (x: typeof item): CalendarItem => ({ key: x.key, kind: 'routine', id: x.block.id, title: x.block.title, pillar: x.block.pillar ?? null, start: x.start, end: null, origin: '', checkable: true, done: false, logId: null, position: x.block.position })
      const slot = slotOfAnchor(anchor)
      periods.apply({ item: cal(item), slot: slot && slot !== (periods.items[item.key] ?? null) ? slot : null, anchor, positions: positions.map((p) => ({ item: cal(p.item), position: p.position })) }, data)
    },
  })
  /** tarefa da Rotina da casa: o cômodo (nome e cor) */
  const roomOf = (houseTaskId: string | null | undefined) => {
    const roomId = houseTaskId ? data.houseTasks?.find((t) => t.id === houseTaskId)?.roomId : null
    return (roomId && data.houseRooms?.find((r) => r.id === roomId)) || null
  }

  return (
    <Card
      icon="sunrise"
      title={period === 'day' && list.length ? <>Rotina <span className="card-count">{done}/{list.length}</span></> : 'Rotina'}
      action={{ label: 'Ver rotina', to: '/calendario', search: { visao: period === 'day' ? 'dia' : period === 'week' ? 'semana' : 'mes' } }}
      tools={
        <div className="filter-seg flex flex-wrap items-center gap-1.5">
          <Segmented<Period> label="Período da rotina" value={period} onChange={setPeriod} options={PERIODS} />
          <button type="button" className="chip chip-icon" aria-pressed={filter === 'espiritual'} aria-label="Espiritual" title="Espiritual" onClick={() => setFilter(filter === 'espiritual' ? 'todas' : 'espiritual')}>
            <Pentagram className="h-4 w-4" />
          </button>
        </div>
      }
    >
      {period === 'week' ? (
        <RoutineWeek data={data} filter={filter} today={today} />
      ) : period === 'month' ? (
        <RoutineMonth data={data} filter={filter} today={today} />
      ) : isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : list.length === 0 ? (
        <EmptyState ornament={filter === 'espiritual' ? 'moon' : 'laurel'} title={filter === 'espiritual' ? 'Nenhuma atividade espiritual na rotina de hoje' : 'Nenhuma atividade na rotina de hoje'} />
      ) : (
        <div className="flex flex-col gap-1.5" {...reorder.listProps}>
          {list.map(({ block, log }, i) => {
            const room = roomOf(block.houseTaskId)
            const meta = [block.startTime, room && roomLabel(room), block.spiritual && filter === 'todas' ? '✦ espiritual' : null].filter(Boolean).join(' · ')
            return (
              <div key={block.id} data-reorder-id={block.id} className={cn('week-item house-item rt-item', !!log?.done && 'is-done', i === currentIdx && 'is-now', reorder.rowProps(block.id).className)} style={{ '--p': room?.color ?? (block.pillar ? pillarVar(block.pillar) : 'var(--v-no-pillar)'), ...(block.pillar ? { '--pc': pillarVar(block.pillar) } : {}) } as React.CSSProperties}>
                <DragHandle {...reorder.handleProps(block.id, block.title)} />
                <Checkbox checked={!!log?.done} onChange={(v) => toggle(block.id, today, log?.id ?? null, v)} label={`Concluir: ${block.title}`} />
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <button type="button" className="week-item-title text-left" onClick={() => setTarget({ kind: 'routine', id: block.id, date: today })}>
                    {block.title}
                  </button>
                  {meta && <span className="house-item-meta">{meta}</span>}
                </div>
                {i === currentIdx && <span className="text-xs font-semibold text-strong">agora</span>}
              </div>
            )
          })}
        </div>
      )}
      {period === 'day' && <LateToggle count={late.length} shown={showLate} onChange={setShowLate} />}
      {period === 'day' && showLate && (
        <div className="mt-1.5 flex flex-col gap-1.5" role="group" aria-label="Atrasadas da rotina">
          {late.map((l) => (
            <div key={l.block.id} className="week-item house-item rt-item is-late" style={{ '--p': l.block.pillar ? pillarVar(l.block.pillar) : 'var(--v-brand)' } as React.CSSProperties}>
              <Checkbox checked={false} onChange={(v) => toggle(l.block.id, today, null, v)} label={`Concluir: ${l.block.title}`} />
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <button type="button" className="week-item-title text-left" onClick={() => setTarget({ kind: 'routine', id: l.block.id, date: today })}>
                  {l.block.title}
                </button>
                <span className="house-item-meta">atrasada · {lateLabel(l)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </Card>
  )
}
