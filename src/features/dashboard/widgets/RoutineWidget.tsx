import { useMemo, useState } from 'react'
import { Bike, ChevronDown, Dumbbell, Flower2, Footprints, Music, Play, StretchHorizontal, Waves, Wind } from 'lucide-react'
import { Card, Checkbox, EmptyState, Segmented } from '@/design-system/components'
import { lateLabel, perDayOf, roomLabel, routineLate, timesDone, timesLabel } from '@/domain/house'
import { isPastUndone, LateToggle, useLateShown } from '@/features/common/LateToggle'
import { calendarItemsAt, calendarItemsOn, type CalendarData, type CalendarItem } from '@/domain/calendar'
import { MONTH_LEVELS, routineLevel, WEEK_LEVELS } from '@/domain/calendar-rules'
import { routineIsFlexible, routinePeriodOf } from '@/domain/routine'
import { modalityColor } from '@/domain/health'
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
import { useTaskIcons } from '@/features/house/taskIcons'
import { DragHandle, useDragReorder } from '@/features/common/Reorder'
import { useDayPeriods } from '@/features/calendar/useDayPeriods'
import { canMoveInDay, placeAt, slotOfAnchor, sortPlaced } from '@/domain/day-order'
import type { FitSession, RoutineBlock } from '@/domain/entities'
import { useOpenItem } from '@/features/item/useOpenItem'
import { loadRun, startWorkout } from '@/features/health/runStore'
import { toast } from '@/design-system/components/Toaster'

type Period = 'day' | 'week' | 'month'
const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Diária' },
  { value: 'week', label: 'Semanal' },
  { value: 'month', label: 'Mensal' },
]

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
type AreaKey = 'rotina' | 'casa' | 'beleza' | 'espiritualidade' | 'bruxaria' | 'pombagira' | 'treinos'
const ofArea = (data: CalendarData, i: CalendarItem, area: AreaKey) => {
  if (i.kind === 'workout') return area === 'treinos'
  if (i.kind === 'task') return data.tasks.find((t) => t.id === i.id)?.area === area
  if (i.kind !== 'routine') return false
  const b = data.routine.find((x) => x.id === i.id)
  return !!b && blockIn(b, area)
}
const blockIn = (b: RoutineBlock, area: AreaKey) =>
  area === 'rotina' ? !hasOwnBlock(b) : area === 'casa' ? !!b.houseTaskId : area === 'beleza' ? inBeautyBlock(b) : area === 'espiritualidade' ? inSpiritBlock(b) : area === 'bruxaria' || area === 'pombagira' ? b.spiritArea === area : false
type Row = { i: CalendarItem; date: string }
const dedupe = (l: CalendarItem[]) => l.filter((x, n) => l.findIndex((y) => y.key === x.key) === n)
/** O dia inteiro: o que é de hoje em qualquer nível, inclusive as “X vezes” que ainda faltam. */
const areaDay = (data: CalendarData, iso: string, area: AreaKey) => dedupe([...calendarItemsOn(data, iso, 'dia'), ...calendarItemsOn(data, iso, null)]).filter((i) => ofArea(data, i, area))

/**
 * Semanal: o que é da semana e do mês; Mensal: só o que é do mês (28/12, a mesma regra do Calendário).
 * Uma linha para cada dia em que a coisa cai; as “X vezes na semana/no mês” entram uma vez só.
 */
function areaSpan(data: CalendarData, today: string, area: AreaKey, period: 'week' | 'month'): Row[] {
  const levels = period === 'week' ? WEEK_LEVELS : MONTH_LEVELS
  const from = period === 'week' ? weekStartOf(today) : monthStartOf(today)
  const to = period === 'week' ? addDaysISO(from, 6) : monthEndOf(today)
  const flexible = (id: string) => data.routine.some((b) => b.id === id && routineIsFlexible(b))
  const rows: Row[] = []
  for (let d = from; d <= to; d = addDaysISO(d, 1)) for (const i of calendarItemsAt(data, d, levels)) if (ofArea(data, i, area) && !(i.kind === 'routine' && flexible(i.id))) rows.push({ i, date: d })
  for (const b of data.routine) {
    if (!routineIsFlexible(b) || !blockIn(b, area) || !levels.includes(routineLevel(b))) continue
    const p = routinePeriodOf(b, today)
    const last = data.routineLogs.filter((l) => l.routineBlockId === b.id && l.done && l.date >= p.from && l.date <= p.to).map((l) => l.date).sort().at(-1)
    for (const date of [today, last]) {
      const i = date && calendarItemsOn(data, date, 'dia').find((x) => x.kind === 'routine' && x.id === b.id)
      if (i) {
        rows.push({ i, date })
        break
      }
    }
  }
  return rows.sort((x, y) => x.date.localeCompare(y.date) || (x.i.start ?? '99').localeCompare(y.i.start ?? '99'))
}

const dayFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
const dayLabel = (iso: string, today: string) => (iso === today ? 'hoje' : dayFmt.format(new Date(`${iso}T12:00:00Z`)).replace('.', ''))

const TRAIN_ICONS: [RegExp, typeof Dumbbell][] = [[/caminh|corrid/, Footprints], [/yoga|pilates/, Flower2], [/along|mobil|postur/, StretchHorizontal], [/danc/, Music], [/respir/, Wind], [/bike|cicl|bicic/, Bike], [/nat|hidro/, Waves]]
const trainIcon = (m?: string | null) => TRAIN_ICONS.find(([re]) => re.test((m ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()))?.[1] ?? Dumbbell

/** Um treino no bloco Treinos (28/12): uma faixa fina na cor da modalidade, para caberem vários; os exercícios abrem ao tocar. */
function TrainCard({ i, session: s, date, today, onToggle, onOpen, tag }: { i: CalendarItem; session?: FitSession; date: string; today: string; onToggle: (done: boolean) => void; onOpen: () => void; /** o dia, no Semanal */ tag?: string }) {
  const exercises = useCollection('fit_exercises').data ?? []
  const [open, setOpen] = useState(false)
  const names = (s?.items ?? []).flatMap((x) => exercises.find((e) => e.id === x.exerciseId)?.name ?? [])
  const n = s?.items.length ?? 0
  const facts = [tag, i.start && formatHM(i.start), n ? null : s?.durationMin ? `${s.durationMin} min` : s?.modality, n ? `${n} ${n === 1 ? 'exercício' : 'exercícios'}` : null].filter(Boolean).join(' · ')
  const Icon = trainIcon(s?.modality)
  const goes = loadRun()?.sessionId === i.id
  return (
    <div className={cn('trn', i.done && 'is-done')} style={{ '--p': s?.color ?? modalityColor(s?.modality) } as React.CSSProperties}>
      <span className="trn-ico" aria-hidden>
        <Icon />
      </span>
      <div className="trn-t">
        <button type="button" className="trn-name" onClick={onOpen}>
          {i.title}
        </button>
        {names.length > 0 ? (
          <button type="button" className="trn-facts" aria-expanded={open} aria-label={`${facts}. ${open ? 'Esconder' : 'Ver'} os exercícios de ${i.title}`} onClick={() => setOpen(!open)}>
            {facts} <ChevronDown aria-hidden />
          </button>
        ) : (
          facts && <small>{facts}</small>
        )}
      </div>
      {date === today && !i.done && (
        <button type="button" className="trn-go" onClick={() => startWorkout(i.id, today)} aria-label={`${goes ? 'Continuar' : 'Iniciar'} treino: ${i.title}`} title={goes ? 'Continuar o treino' : 'Iniciar o treino'}>
          <Play aria-hidden />
        </button>
      )}
      <Checkbox checked={i.done} disabled={date > today} onChange={onToggle} label={`Concluir: ${i.title}${tag ? `, ${tag}` : ''}`} />
      {open && (
        <ul aria-label={`Exercícios de ${i.title}`}>
          {names.map((x, k) => (
            <li key={k}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Um bloco de rotina da página inicial, igual em todas (28/12): Diária, Semanal e Mensal, com o check em cada linha. */
export function AreaRoutine({ area, title, icon, to, search, empty, emptyWeek, emptyMonth, ornament, bare }: { /** só o conteúdo, para dentro de um bloco que já tem título */ bare?: boolean; area: AreaKey; title: string; icon: string; to: string; search?: (p: Period) => Record<string, string>; empty: string; emptyWeek: string; emptyMonth: string; ornament: 'laurel' | 'moon' | 'sprig' | 'blossom' }) {
  const today = todayISO()
  const [period, setPeriod] = useRoutinePeriod(area)
  const { data, isLoading } = useCalendarData()
  const toggle = useToggleCalendarItem(data.tasks)
  const toggleRoutine = useToggleRoutine()
  const openItem = useOpenItem()
  const [target, setTarget] = useState<ItemTarget | null>(null)
  const [showLate, setShowLate] = useLateShown(`inicio-${area}`, false)
  const items = areaDay(data, today, area)
  const late = routineLate(data.routine.filter((b) => blockIn(b, area)), data.routineLogs, today).filter((l) => !items.some((i) => i.id === l.block.id))
  const now = formatTime(new Date())
  const periods = useDayPeriods()
  // a mesma ordem da Diária do Calendário: as sem horário ficam onde você arrastou, entre as com horário
  const list = sortPlaced(items, periods.after)
  const currentIdx = list.findLastIndex((i) => !!i.start && i.start <= now && !i.done)
  const span = useMemo(() => (period === 'day' ? [] : areaSpan(data, today, area, period)), [data, today, area, period])
  const rows: Row[] = period === 'day' ? list.map((i) => ({ i, date: today })) : span.filter((r) => showLate || !isPastUndone(r.date, r.i.done, today))
  const lateCount = period === 'day' ? late.length : span.filter((r) => isPastUndone(r.date, r.i.done, today)).length
  // sem nada para hoje, as atrasadas entram no lugar do desenho, no alto do bloco (28/12)
  const lateHere = period === 'day' && showLate && late.length > 0
  const done = rows.filter((r) => r.i.done).length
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
  const taskIcon = useTaskIcons()
  /** a tarefa da Casa e a da Beleza abrem o cartão delas; o treino, o do treino; o resto, o da atividade */
  const open = (i: Pick<CalendarItem, 'kind' | 'id'>, date: string) => {
    const b = i.kind === 'routine' ? data.routine.find((x) => x.id === i.id) : undefined
    if (i.kind === 'workout') openItem('treino', i.id)
    else if (b?.houseTaskId) openItem('casa', b.houseTaskId)
    else if (b?.beautyTaskId) openItem('beleza', b.beautyTaskId)
    else setTarget({ kind: i.kind, id: i.id, date })
  }
  /** as de várias vezes no dia: “1 de 3 vezes” */
  const timesOf = (id: string, date: string) => {
    const b = data.routine.find((x) => x.id === id)
    const per = b ? perDayOf(b) : 1
    return timesLabel(per, timesDone(data.routineLogs.find((l) => l.routineBlockId === id && l.date === date), per))
  }
  const tools = (
    <div className="filter-seg flex flex-wrap items-center gap-1.5">
      <Segmented<Period> label={`Período: ${title}`} value={period} onChange={setPeriod} options={PERIODS} />
      {!isLoading && <LateToggle count={lateCount} shown={showLate} onChange={setShowLate} word={area === 'beleza' ? 'atrasados' : undefined} />}
    </div>
  )
  const body = (
    <>
      {isLoading ? (
        <p className="text-sm text-muted">Carregando…</p>
      ) : rows.length === 0 ? (
        !lateHere && <EmptyState ornament={ornament} title={period === 'day' ? empty : period === 'week' ? emptyWeek : emptyMonth} />
      ) : (
        <div className="flex flex-col gap-1.5 px-0.5 pt-1" role="group" aria-label={`${title}: ${period === 'day' ? 'hoje' : period === 'week' ? 'esta semana' : 'este mês'}`} {...(period === 'day' ? reorder.listProps : {})}>
          {rows.map(({ i, date }, n) => {
            const day = period === 'day'
            const tag = day ? undefined : dayLabel(date, today)
            if (i.kind === 'workout') return <TrainCard key={`${date}:${i.key}`} i={i} date={date} today={today} tag={tag} session={data.fitSessions?.find((w) => w.id === i.id)} onToggle={(v) => toggle(i, date, v)} onOpen={() => open(i, date)} />
            const room = i.kind === 'routine' ? roomOf(i.id) : null
            const icon = i.kind === 'routine' ? taskIcon(data.routine.find((x) => x.id === i.id)?.houseTaskId) : null
            const now = day && n === currentIdx
            const drag = day ? reorder.rowProps(i.id).className : undefined
            const meta = [tag, i.start && formatHM(i.start), room && roomLabel(room), i.kind === 'routine' ? timesOf(i.id, date) : null, i.kind === 'task' ? (day ? 'tarefa de hoje' : 'tarefa') : null].filter(Boolean).join(' · ')
            return (
              <div key={`${date}:${i.key}`} data-reorder-id={day ? i.id : undefined} className={cn('week-item house-item rt-item', i.done && 'is-done', now && 'is-now', drag)} style={{ '--p': room?.color ?? i.color ?? (i.pillar ? pillarVar(i.pillar) : 'var(--v-brand)') } as React.CSSProperties}>
                {day && <DragHandle {...reorder.handleProps(i.id, i.title)} />}
                {icon && <span className="rd-e" aria-hidden>{icon}</span>}
                <Checkbox checked={i.done} disabled={date > today} onChange={(v) => toggle(i, date, v)} label={`Concluir: ${i.title}${tag ? `, ${tag}` : ''}`} />
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <button type="button" className="week-item-title text-left" onClick={() => open(i, date)}>
                    {i.title}
                  </button>
                  {meta && <span className="house-item-meta">{meta}</span>}
                </div>
                {now && <span className="text-xs font-semibold text-strong">agora</span>}
              </div>
            )
          })}
        </div>
      )}
      {!isLoading && lateHere && (
        <div className="mt-1.5 flex flex-col gap-1.5" role="group" aria-label={`Atrasadas: ${title}`}>
          <p className="late-head">{area === 'beleza' ? 'Atrasados' : 'Atrasadas'}</p>
          {late.map((l) => (
            <div key={l.block.id} className="week-item house-item rt-item is-late" style={{ '--p': l.block.pillar ? pillarVar(l.block.pillar) : 'var(--v-brand)' } as React.CSSProperties}>
              <Checkbox checked={false} onChange={(v) => toggleRoutine(l.block.id, today, null, v)} label={`Concluir: ${l.block.title}`} />
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <button type="button" className="week-item-title text-left" onClick={() => open({ kind: 'routine', id: l.block.id }, today)}>
                  {l.block.title}
                </button>
                <span className="house-item-meta">{area === 'beleza' ? 'atrasado' : 'atrasada'} · {lateLabel(l)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
      <ItemDialog target={target} onClose={() => setTarget(null)} />
    </>
  )
  if (bare)
    return (
      <>
        <div className="rt-tools">{tools}</div>
        {body}
      </>
    )
  return (
    <Card
      icon={icon}
      title={rows.length ? <>{title} <span className="card-count">{done}/{rows.length}</span></> : title}
      action={{ label: 'Ver tudo', to, search: search?.(period) }}
      tools={tools}
    >
      {body}
    </Card>
  )
}

/** Rotina: só o que não é de Casa, Beleza, Espiritualidade ou Treinos. */
export const RoutineWidget = () => <AreaRoutine area="rotina" title="Rotina" icon="sunrise" to="/calendario" search={(p) => ({ visao: p === 'day' ? 'dia' : p === 'week' ? 'semana' : 'mes' })} empty="Nenhuma atividade na rotina de hoje" emptyWeek="Nada na rotina desta semana" emptyMonth="Nada só do mês na rotina" ornament="laurel" />
export const HouseWidget = () => <AreaRoutine area="casa" title="Casa" icon="house" to="/casa/rotina" empty="Nada da casa para hoje" emptyWeek="Nada da casa nesta semana" emptyMonth="Nada mensal da casa neste mês" ornament="sprig" />
export const BeautyWidget = () => <AreaRoutine area="beleza" title="Beleza" icon="sparkles" to="/pilares/beleza" empty="Nenhum cuidado para hoje" emptyWeek="Nenhum cuidado nesta semana" emptyMonth="Nenhum cuidado mensal neste mês" ornament="blossom" />
export const SpiritWidget = () => <AreaRoutine area="espiritualidade" title="Espiritualidade" icon="moon-star" to="/pilares/espiritualidade" empty="Nada da espiritualidade para hoje" emptyWeek="Nada da espiritualidade nesta semana" emptyMonth="Nada mensal da espiritualidade neste mês" ornament="moon" />
export const TrainingWidget = () => <AreaRoutine area="treinos" title="Treinos" icon="dumbbell" to="/corpo/treinos" empty="Nenhum treino marcado para hoje" emptyWeek="Nenhum treino nesta semana" emptyMonth="Nenhum treino mensal neste mês" ornament="laurel" />
