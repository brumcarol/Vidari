import { useMemo, useState } from 'react'
import { Check, Play } from 'lucide-react'
import { Card, Checkbox, EmptyState, Segmented } from '@/design-system/components'
import { lateLabel, roomLabel, routineLate } from '@/domain/house'
import { LateToggle, useLateShown } from '@/features/common/LateToggle'
import { calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { hasOwnBlock, inBeautyBlock, inSpiritBlock, useToggleRoutine } from '@/domain/day'
import { monthEndOf, monthStartOf, weekStartOf } from '@/domain/habits'
import { pillarVar } from '@/domain/pillars'
import { useCollection } from '@/data/hooks'
import { enqueue } from '@/data/write-queue'
import { addDaysISO, formatHM, formatTime, todayISO } from '@/lib/format'
import { newId, nowISO } from '@/lib/id'
import { cn } from '@/lib/cn'
import { emptyConfig } from '@/views/types'
import { ItemDialog, type ItemTarget } from '@/features/calendar/ItemDialog'
import { DayDialog } from '@/features/day/DayDialog'
import { DragHandle, useDragReorder } from '@/features/common/Reorder'
import { useDayPeriods } from '@/features/calendar/useDayPeriods'
import { canMoveInDay, placeAt, slotOfAnchor, sortPlaced } from '@/domain/day-order'
import type { RoutineBlock } from '@/domain/entities'
import { useOpenItem } from '@/features/item/useOpenItem'
import { loadRun, startWorkout } from '@/features/health/runStore'
import { toast } from '@/design-system/components/Toaster'

type Period = 'day' | 'week' | 'month'
const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Diária' },
  { value: 'week', label: 'Semanal' },
  { value: 'month', label: 'Mensal' },
]
const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WD_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** A escolha Diária/Semanal/Mensal fica salva (tabela `views`, página "dashboard-<bloco>"), em todos os aparelhos. */
function useRoutinePeriod(area: AreaKey): [Period, (p: Period) => void] {
  const q = useCollection('views')
  const row = (q.data ?? []).find((v) => v.pageKey === `dashboard-${area}` && !v.deletedAt)
  const value: Period = row && (['day', 'week', 'month'] as string[]).includes(row.type) ? (row.type as Period) : 'day'
  const set = (p: Period) => {
    if (row) return enqueue('views', 'update', row.id, { type: p, name: p, updatedAt: nowISO() })
    const id = newId()
    const now = nowISO()
    enqueue('views', 'insert', id, { id, pageKey: `dashboard-${area}`, source: 'routine', type: p, name: p, position: 0, config: emptyConfig(), createdAt: now, updatedAt: now })
  }
  return [value, set]
}

/** O que entra em cada bloco (28/12): cada coisa só no seu, com a rotina e as tarefas daquela página. */
type AreaKey = 'rotina' | 'casa' | 'beleza' | 'espiritualidade' | 'treinos'
const ofArea = (data: CalendarData, i: CalendarItem, area: AreaKey) => {
  if (i.kind === 'workout') return area === 'treinos'
  if (i.kind === 'task') return data.tasks.find((t) => t.id === i.id)?.area === area
  if (i.kind !== 'routine') return false
  const b = data.routine.find((x) => x.id === i.id)
  return !!b && blockIn(b, area)
}
const blockIn = (b: RoutineBlock, area: AreaKey) =>
  area === 'rotina' ? !hasOwnBlock(b) : area === 'casa' ? !!b.houseTaskId : area === 'beleza' ? inBeautyBlock(b) : area === 'espiritualidade' ? inSpiritBlock(b) : false
const areaOn = (data: CalendarData, iso: string, area: AreaKey) => calendarItemsOn(data, iso, null).filter((i) => ofArea(data, i, area))

/** Semanal: uma linha por atividade, um quadradinho por dia (com check até hoje). */
function RoutineWeek({ data, today, area, empty }: { data: CalendarData; today: string; area: AreaKey; empty: string }) {
  const toggle = useToggleCalendarItem(data.tasks)
  const start = weekStartOf(today)
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i))
  const byDay = useMemo(() => days.map((d) => areaOn(data, d, area)), [data, start, area]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows: { id: string; title: string; pillar: CalendarItem['pillar']; color?: string | null }[] = []
  for (const list of byDay) for (const it of list) if (!rows.some((r) => r.id === it.id)) rows.push({ id: it.id, title: it.title, pillar: it.pillar, color: it.color })
  if (!rows.length) return <EmptyState title={empty} />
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
function RoutineMonth({ data, today, area }: { data: CalendarData; today: string; area: AreaKey }) {
  const [open, setOpen] = useState<string | null>(null)
  const first = monthStartOf(today)
  const last = monthEndOf(today)
  const lead = new Date(first + 'T12:00:00Z').getUTCDay()
  const days: string[] = []
  for (let d = first; d <= last; d = addDaysISO(d, 1)) days.push(d)
  const stats = useMemo(() => days.map((d) => { const l = areaOn(data, d, area); return { total: l.length, done: l.filter((x) => x.done).length } }), [data, first, area]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="rt-month" aria-label={area === 'rotina' ? 'Rotina do mês' : 'O mês deste bloco'}>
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
            <button key={d} type="button" className={cn('rt-day', d === today && 'is-today', d > today && 'is-future', area !== 'rotina' && s.total > 0 && 'has-any')} style={{ '--f': `${Math.round(pct * 55)}%` } as React.CSSProperties} onClick={() => setOpen(d)} aria-label={`Dia ${Number(d.slice(8))}: ${s.done} de ${s.total} feitas. Abrir o dia`}>
              {Number(d.slice(8))}
            </button>
          )
        })}
      </div>
      <DayDialog date={open} onOpenChange={(o) => !o && setOpen(null)} />
    </>
  )
}

/** Um bloco de rotina da página inicial, igual em todas (28/12): Diária, Semanal e Mensal, com o check em cada linha. */
function AreaRoutine({ area, title, icon, to, search, empty, emptyWeek, ornament }: { area: AreaKey; title: string; icon: string; to: string; search?: (p: Period) => Record<string, string>; empty: string; emptyWeek: string; ornament: 'laurel' | 'moon' | 'sprig' | 'blossom' }) {
  const today = todayISO()
  const [period, setPeriod] = useRoutinePeriod(area)
  const { data, isLoading } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const toggleRoutine = useToggleRoutine()
  const openItem = useOpenItem()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const [showLate, setShowLate] = useLateShown(`inicio-${area}`, false)
  const items = areaOn(data, today, area)
  const late = routineLate(data.routine.filter((b) => blockIn(b, area)), data.routineLogs, today).filter((l) => !items.some((i) => i.id === l.block.id))
  const now = formatTime(new Date())
  const periods = useDayPeriods()
  // a mesma ordem da Diária do Calendário: as sem horário ficam onde você arrastou, entre as com horário
  const list = sortPlaced(items, periods.after)
  const currentIdx = list.findLastIndex((i) => !!i.start && i.start <= now && !i.done)
  const done = list.filter((i) => i.done).length
  const reorder = useDragReorder('routine_blocks', list.map((i) => ({ id: i.id, position: i.position ?? 0 })), {
    onMove: (id, to) => {
      const item = list.find((x) => x.id === id)
      if (!item) return
      if (!canMoveInDay(item)) return toast({ message: 'As atividades com horário seguem o relógio. Para mudar, troque o horário em Editar.' })
      const { anchor, positions } = placeAt(list.filter((x) => x !== item), item, to, periods.after)
      const slot = slotOfAnchor(anchor)
      periods.apply({ item, slot: slot && slot !== (periods.items[item.key] ?? null) ? slot : null, anchor, positions }, data)
    },
  })
  /** tarefa da Rotina da casa: o cômodo (nome e cor) */
  const roomOf = (id: string) => {
    const taskId = data.routine.find((b) => b.id === id)?.houseTaskId
    const roomId = taskId ? data.houseTasks?.find((t) => t.id === taskId)?.roomId : null
    return (roomId && data.houseRooms?.find((r) => r.id === roomId)) || null
  }
  const open = (i: CalendarItem) => (i.kind === 'workout' ? openItem('treino', i.id) : setTarget({ kind: i.kind, id: i.id, date: today }))
  return (
    <Card
      icon={icon}
      title={period === 'day' && list.length ? <>{title} <span className="card-count">{done}/{list.length}</span></> : title}
      action={{ label: 'Ver tudo', to, search: search?.(period) }}
      tools={
        <div className="filter-seg flex flex-wrap items-center gap-1.5">
          <Segmented<Period> label={`Período: ${title}`} value={period} onChange={setPeriod} options={PERIODS} />
        </div>
      }
    >
      {period === 'week' ? (
        <RoutineWeek data={data} area={area} today={today} empty={emptyWeek} />
      ) : period === 'month' ? (
        <RoutineMonth data={data} area={area} today={today} />
      ) : isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : list.length === 0 ? (
        <EmptyState ornament={ornament} title={empty} />
      ) : (
        <div className="flex flex-col gap-1.5 px-0.5 pt-1" {...reorder.listProps}>
          {list.map((i, n) => {
            const room = i.kind === 'routine' ? roomOf(i.id) : null
            const s = i.kind === 'workout' ? data.fitSessions?.find((w) => w.id === i.id) : undefined
            const meta = [i.start && formatHM(i.start), room && roomLabel(room), i.kind === 'task' ? 'tarefa de hoje' : null, s?.modality, s?.durationMin ? `${s.durationMin} min` : null].filter(Boolean).join(' · ')
            return (
              <div key={i.key} data-reorder-id={i.id} className={cn('week-item house-item rt-item', area === 'treinos' && 'is-treino', i.done && 'is-done', n === currentIdx && 'is-now', reorder.rowProps(i.id).className)} style={{ '--p': room?.color ?? i.color ?? (i.pillar ? pillarVar(i.pillar) : 'var(--v-brand)') } as React.CSSProperties}>
                <DragHandle {...reorder.handleProps(i.id, i.title)} />
                <Checkbox checked={i.done} onChange={(v) => toggle(i, today, v)} label={`Concluir: ${i.title}`} />
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <button type="button" className="week-item-title text-left" onClick={() => open(i)}>
                    {i.title}
                  </button>
                  {meta && <span className="house-item-meta">{meta}</span>}
                </div>
                {i.kind === 'workout' && !i.done ? (
                  <button type="button" className="hb-mini" onClick={() => startWorkout(i.id, today)} aria-label={`Iniciar treino: ${i.title}`}>
                    <Play aria-hidden /> {loadRun()?.sessionId === i.id ? 'Continuar' : 'Iniciar'}
                  </button>
                ) : (
                  n === currentIdx && <span className="text-xs font-semibold text-strong">agora</span>
                )}
              </div>
            )
          })}
        </div>
      )}
      {period === 'day' && <LateToggle count={late.length} shown={showLate} onChange={setShowLate} word={area === 'beleza' ? 'atrasados' : undefined} />}
      {period === 'day' && showLate && (
        <div className="mt-1.5 flex flex-col gap-1.5" role="group" aria-label={`Atrasadas: ${title}`}>
          {late.map((l) => (
            <div key={l.block.id} className="week-item house-item rt-item is-late" style={{ '--p': l.block.pillar ? pillarVar(l.block.pillar) : 'var(--v-brand)' } as React.CSSProperties}>
              <Checkbox checked={false} onChange={(v) => toggleRoutine(l.block.id, today, null, v)} label={`Concluir: ${l.block.title}`} />
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <button type="button" className="week-item-title text-left" onClick={() => setTarget({ kind: 'routine', id: l.block.id, date: today })}>
                  {l.block.title}
                </button>
                <span className="house-item-meta">{area === 'beleza' ? 'atrasado' : 'atrasada'} · {lateLabel(l)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </Card>
  )
}

/** Rotina: só o que não é de Casa, Beleza, Espiritualidade ou Treinos. */
export const RoutineWidget = () => <AreaRoutine area="rotina" title="Rotina" icon="sunrise" to="/calendario" search={(p) => ({ visao: p === 'day' ? 'dia' : p === 'week' ? 'semana' : 'mes' })} empty="Nenhuma atividade na rotina de hoje" emptyWeek="Nada na rotina desta semana" ornament="laurel" />
export const HouseWidget = () => <AreaRoutine area="casa" title="Casa" icon="house" to="/casa/rotina" empty="Nada da casa para hoje" emptyWeek="Nada da casa nesta semana" ornament="sprig" />
export const BeautyWidget = () => <AreaRoutine area="beleza" title="Beleza" icon="sparkles" to="/pilares/beleza" empty="Nenhum cuidado para hoje" emptyWeek="Nenhum cuidado nesta semana" ornament="blossom" />
export const SpiritWidget = () => <AreaRoutine area="espiritualidade" title="Espiritualidade" icon="moon-star" to="/espiritualidade" empty="Nada da espiritualidade para hoje" emptyWeek="Nada da espiritualidade nesta semana" ornament="moon" />
export const TrainingWidget = () => <AreaRoutine area="treinos" title="Treinos" icon="dumbbell" to="/corpo/treinos" empty="Nenhum treino marcado para hoje" emptyWeek="Nenhum treino nesta semana" ornament="laurel" />
