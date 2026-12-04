import type { ReactNode } from 'react'
import { effectiveStatus } from '@/domain/statuses'
import { StatStrip, type StatItem } from '@/features/common/StatStrip'
import { isOpen, useHabitsForDay, useTasks } from '@/domain/hooks'
import { useEventsForDay, useRoutineForDay, useSpiritualForDay } from '@/domain/day'
import type { TaskArea } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { useHouseToday } from '@/features/house/HouseToday'
import { useCollection } from '@/data/hooks'
import { toWrite } from '@/domain/watch'
import { booksToReview } from '@/domain/books'

/**
 * Resumo numérico do dia. Todos os números são calculados das mesmas
 * coleções usadas pelas páginas — nada é copiado ou guardado à parte.
 */
export function DaySummary() {
  const today = todayISO()
  const routine = useRoutineForDay(today)
  const { events } = useEventsForDay(today)
  const { tasks } = useTasks()
  const { items: habits } = useHabitsForDay(today)
  const { items: spiritual } = useSpiritualForDay(today)
  // Casa = tarefas soltas da área Casa + o que falta da Rotina da casa hoje (e as atrasadas dela)
  const house = useHouseToday()
  const housePending = house.items.filter((i) => !i.done).length + house.late.length
  // lembrete das avaliações: só aparece quando há algo terminado para avaliar
  const titles = useCollection('titles').data ?? []
  const franchises = useCollection('franchises').data ?? []
  const reviews = useCollection('reviews').data ?? []
  const toReview = toWrite(titles, franchises, reviews).length
  const books = useCollection('books').data ?? []
  const booksToWrite = booksToReview(books, reviews).length

  const openIn = (area: TaskArea) => tasks.filter((t) => t.area === area && isOpen(t))
  const lateIn = (area: TaskArea) => openIn(area).filter((t) => effectiveStatus(t, today) === 'atrasado').length
  const rDone = routine.items.filter((i) => i.log?.done).length
  const hDone = habits.filter((i) => i.log?.done).length

  const late = (n: number) => (n > 0 ? <strong className="text-[color:var(--v-status-atrasado)]">{n} {n === 1 ? 'atrasada' : 'atrasadas'}</strong> : null)
  const done = (n: number) => `${n} ${n === 1 ? 'concluída' : 'concluídas'}`
  const item = (label: string, to: string, value: number, unit: string, extra: ReactNode, search?: Record<string, string>): StatItem => ({
    label,
    to,
    search,
    value,
    ariaLabel: `${label}: ${value} ${unit}`,
    sub: (
      <>
        {unit}
        {extra && <> · {extra}</>}
      </>
    ),
  })

  return (
    <div className="mb-5">
      <StatStrip
        label="Resumo do dia"
        items={[
          item('Rotina', '/calendario', routine.items.length - rDone, 'pendentes', done(rDone), { visao: 'dia' }),
          item('Agenda', '/calendario', events.length, events.length === 1 ? 'compromisso' : 'compromissos', null),
          item('Pendências', '/pendencias', openIn('pendencias').length, 'pendentes', late(lateIn('pendencias'))),
          item('Casa', '/casa', openIn('casa').length + housePending, 'pendentes', late(lateIn('casa') + house.late.length)),
          item('Beleza', '/pilares/beleza', openIn('beleza').length, 'pendentes', late(lateIn('beleza'))),
          item('Hábitos', '/habitos', habits.length - hDone, 'a fazer', done(hDone)),
          // o registro fica só na vela, ao lado da Lua
          item('Conexão espiritual', '/pilares/espiritualidade', spiritual.length, spiritual.length === 1 ? 'registro hoje' : 'registros hoje', null),
          ...(toReview > 0 ? [item('Avaliações', '/assistir/avaliacoes', toReview, 'para escrever', null)] : []),
          ...(booksToWrite > 0 ? [item('Livros', '/biblioteca/avaliacoes', booksToWrite, 'para avaliar', null)] : []),
        ]}
      />
    </div>
  )
}
