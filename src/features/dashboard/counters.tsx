import type { ReactNode } from 'react'
import { useCollection } from '@/data/hooks'
import { iconOf, pageIconColor, useGlobalTokens } from '@/design-system/theme/decor'
import { pageByKey } from '@/config/navigation'
import { effectiveStatus } from '@/domain/statuses'
import { isOpen, useHabitsForDay } from '@/domain/hooks'
import { isOwnModuleRoutine, useEventsForDay, useRoutineForDay, useSpiritualForDay } from '@/domain/day'
import type { TaskArea } from '@/domain/entities'
import { addDaysISO, todayISO, toISODateInTZ } from '@/lib/format'
import { useHouseToday } from '@/features/house/HouseToday'
import { useBeautyToday } from './widgets/BeautyToday'
import type { StatItem } from '@/features/common/StatStrip'
import { blockLabel, genericPages, pageSummary, useSummaryData } from './pageBlocks'

/** Um número do topo: o contador e a contagem que o bloco usa no jeito "Só o número". */
export interface Counter extends StatItem {
  id: string
  count: number
  unit: string
}

/** Números que aparecem quando ela ainda não escolheu (os de antes da página nova). */
export const DEFAULT_COUNTERS = ['rotina', 'minicalendario', 'pendencias', 'casa', 'beleza', 'habitos', 'page:espiritualidade']
/** Esses só aparecem sozinhos quando têm algo (lembrete das avaliações). */
const WHEN_ANY = ['page:assistir-avaliacoes', 'page:biblioteca-avaliacoes']

/**
 * Todos os números possíveis da página principal, de todas as páginas.
 * Calculados das mesmas coleções das páginas — nada é copiado.
 */
export function useDashCounters() {
  const today = todayISO()
  const tokens = useGlobalTokens()
  const data = useSummaryData()
  const { tasks } = data
  const routineAll = useRoutineForDay(today)
  // a Rotina geral não conta a Rotina da casa nem a de beleza (elas contam nos números da Casa e da Beleza)
  const routine = { items: routineAll.items.filter((i) => !isOwnModuleRoutine(i.block)) }
  const routineBlocks = useCollection('routine_blocks').data ?? []
  const { events } = useEventsForDay(today)
  const { items: habits } = useHabitsForDay(today)
  const { items: spiritual } = useSpiritualForDay(today)
  const house = useHouseToday()
  const beauty = useBeautyToday()
  const habitLogs = useCollection('habit_logs').data ?? []
  const routineLogs = useCollection('routine_logs').data ?? []

  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(today, i - 6))
  const weekOf = (count: (iso: string) => number) => days.map(count)
  const completedOn = (areas: TaskArea[]) => (iso: string) => tasks.filter((t) => areas.includes(t.area) && t.completedAt && toISODateInTZ(new Date(t.completedAt)) === iso).length
  const openIn = (area: TaskArea) => tasks.filter((t) => t.area === area && isOpen(t))
  /** Casa e Beleza: só o que é de hoje (prazo hoje), como nos blocos */
  const TODAY_ONLY: TaskArea[] = ['casa', 'beleza']
  const pendingIn = (area: TaskArea) => (TODAY_ONLY.includes(area) ? openIn(area).filter((t) => t.dueDate === today) : openIn(area))
  const lateIn = (area: TaskArea) => openIn(area).filter((t) => effectiveStatus(t, today) === 'atrasado').length
  const late = (n: number) => (n > 0 ? <strong className="text-[color:var(--v-status-atrasado)]">{n} {n === 1 ? 'atrasada' : 'atrasadas'}</strong> : null)
  const doneTxt = (n: number) => `${n} ${n === 1 ? 'concluída' : 'concluídas'}`

  const look = (pageKey: string) => {
    const p = pageByKey(pageKey)!
    return { icon: iconOf(p, tokens), color: pageIconColor(p, tokens), to: p.path }
  }
  const make = (id: string, pageKey: string, label: string, count: number, unit: string, extra: ReactNode, more: Partial<StatItem> = {}): Counter => ({
    id,
    key: id,
    label,
    value: count,
    count,
    unit,
    ariaLabel: `${label}: ${count} ${unit}`,
    sub: (
      <>
        {unit}
        {extra && <> · {extra}</>}
      </>
    ),
    ...look(pageKey),
    ...more,
  })
  const taskCounter = (id: string, area: TaskArea, label: string, extraOpen = 0, extraLate = 0) => {
    const open = pendingIn(area).length + extraOpen
    const doneToday = completedOn([area])(today)
    const total = open + doneToday
    return make(id, id, label, open, 'pendentes', late(lateIn(area) + extraLate), { done: doneToday, total, pct: total ? (doneToday / total) * 100 : 0, week: weekOf(completedOn([area])) })
  }

  const rDone = routine.items.filter((i) => i.log?.done).length
  const hDone = habits.filter((i) => i.log?.done).length
  const housePending = house.items.filter((i) => !i.done).length
  const list: Counter[] = [
    make('rotina', 'rotina', 'Rotina', routine.items.length - rDone, 'pendentes', doneTxt(rDone), {
      search: { visao: 'dia' },
      to: '/calendario',
      done: rDone,
      total: routine.items.length,
      pct: routine.items.length ? (rDone / routine.items.length) * 100 : 0,
      week: weekOf((iso) => routineLogs.filter((l) => l.date === iso && l.done && !routineBlocks.some((b) => b.id === l.routineBlockId && isOwnModuleRoutine(b))).length),
    }),
    make('minicalendario', 'calendario', 'Agenda', events.length, events.length === 1 ? 'compromisso' : 'compromissos', null),
    taskCounter('pendencias', 'pendencias', 'Pendências'),
    taskCounter('casa', 'casa', 'Casa', housePending, house.late.length),
    taskCounter('beleza', 'beleza', 'Beleza', beauty.items.filter((i) => !i.log?.done).length),
    make('habitos', 'habitos', 'Hábitos', habits.length - hDone, 'a fazer', doneTxt(hDone), {
      done: hDone,
      total: habits.length,
      pct: habits.length ? (hDone / habits.length) * 100 : 0,
      week: weekOf((iso) => habitLogs.filter((l) => l.date === iso && l.done).length),
    }),
    taskCounter('inbox', 'inbox', 'Caixa de entrada'),
    // a Conexão espiritual conta os registros de hoje (o registro fica na vela)
    make('page:espiritualidade', 'espiritualidade', 'Conexão espiritual', spiritual.length, spiritual.length === 1 ? 'registro hoje' : 'registros hoje', null),
  ]
  for (const p of genericPages()) {
    const id = `page:${p.key}`
    if (list.some((c) => c.id === id)) continue
    const sum = pageSummary(p.key, data, today)
    if (sum.count == null) continue
    const pct = sum.rows.length && sum.rows.some((r) => r.pct != null) ? sum.rows.reduce((a, r) => a + (r.pct ?? 0), 0) / sum.rows.length : null
    // os lembretes das avaliações mantêm os nomes de antes
    const [label, unit] = id === 'page:biblioteca-avaliacoes' ? ['Livros', 'para avaliar'] : id === 'page:assistir-avaliacoes' ? ['Avaliações', 'para escrever'] : [blockLabel(p), sum.unit]
    list.push(make(id, p.key, label, sum.count, unit, null, { pct }))
  }
  const byId = new Map(list.map((c) => [c.id, c]))
  const defaults = [...DEFAULT_COUNTERS, ...WHEN_ANY.filter((id) => (byId.get(id)?.count ?? 0) > 0)]
  return { list, byId, defaults }
}
