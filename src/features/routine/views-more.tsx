import { Check } from 'lucide-react'
import type { RoutineBlock, RoutineFrequency, RoutineLog } from '@/domain/entities'
import { monthEndOf, monthStartOf } from '@/domain/habits'
import { PILLARS } from '@/domain/pillars'
import { describeRoutine, routineDoneDates, routineDueOn, routineFrequencyOf, routineIsFlexible } from '@/domain/routine'
import { cn } from '@/lib/cn'
import { pillarStyle } from '../calendar/shared'

interface Props {
  blocks: RoutineBlock[]
  logs: RoutineLog[]
  today: string
  onToggle: (b: RoutineBlock, iso: string, done: boolean) => void
  onEdit: (b: RoutineBlock) => void
}

const GROUPS: { f: RoutineFrequency; label: string }[] = [
  { f: 'diario', label: 'Todo dia' },
  { f: 'semanal', label: 'Toda semana' },
  { f: 'mensal', label: 'Todo mês' },
]
const FREQ_LABEL: Record<RoutineFrequency, string> = { diario: 'Diária', semanal: 'Semanal', mensal: 'Mensal' }
const timeOf = (b: RoutineBlock) => (b.startTime ? `${b.startTime}${b.endTime ? `–${b.endTime}` : ''}` : 'sem horário')

function TodayCheck({ b, logs, today, onToggle }: Pick<Props, 'logs' | 'today' | 'onToggle'> & { b: RoutineBlock }) {
  const due = routineIsFlexible(b) || routineDueOn(b, today)
  if (!due) return <span className="text-xs text-muted">não é hoje</span>
  const done = logs.some((l) => l.routineBlockId === b.id && l.date === today && l.done)
  return (
    <button type="button" role="checkbox" aria-checked={done} aria-label={`${b.title} hoje`} className={cn('h-check', done && 'is-on')} onClick={() => onToggle(b, today, !done)}>
      {done && <Check className="h-4 w-4" />}
    </button>
  )
}

/** Lista: todas as atividades, agrupadas por frequência, com o check de hoje. */
export function RoutineListView({ blocks, logs, today, onToggle, onEdit }: Props) {
  const repeating = blocks.filter((b) => !b.onlyDate)
  return (
    <section className="card flex min-w-0 flex-col gap-4">
      {GROUPS.map((g) => {
        const list = repeating.filter((b) => routineFrequencyOf(b) === g.f)
        if (!list.length) return null
        return (
          <div key={g.f}>
            <h2 className="mb-1.5 mt-0 text-sm font-bold">{g.label}</h2>
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {list.map((b) => (
                <li key={b.id} className="agenda-item" style={pillarStyle(b.pillar)}>
                  <TodayCheck b={b} logs={logs} today={today} onToggle={onToggle} />
                  <span className="agenda-time tabular-nums">{b.startTime ?? '—'}</span>
                  <span className="flex min-w-0 flex-col">
                    <button type="button" className="pend-title text-left" onClick={() => onEdit(b)}>
                      {b.title}
                    </button>
                    <span className="text-[0.6875rem] text-muted">
                      {[b.pillar ? PILLARS[b.pillar].name : null, describeRoutine(b)].filter(Boolean).join(' · ')}
                      {b.spiritual && <span className="routine-spiritual"> · ✦ espiritual</span>}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

/** Tabela: uma linha por atividade. */
export function RoutineTableView({ blocks, logs, today, onToggle, onEdit }: Props) {
  const first = monthStartOf(today)
  const last = monthEndOf(today)
  return (
    <section className="card min-w-0">
      <div className="overflow-x-auto">
        <table className="pend-table">
          <thead>
            <tr>
              <th scope="col">Atividade</th>
              <th scope="col">Hoje</th>
              <th scope="col">Horário</th>
              <th scope="col">Frequência</th>
              <th scope="col">Quando</th>
              <th scope="col">Pilar</th>
              <th scope="col">Espiritual</th>
              <th scope="col">Feita no mês</th>
            </tr>
          </thead>
          <tbody>
            {blocks
              .filter((b) => !b.onlyDate)
              .map((b) => {
                const done = [...routineDoneDates(logs, b.id)].filter((d) => d >= first && d <= last).length
                return (
                  <tr key={b.id} style={pillarStyle(b.pillar)}>
                    <td>
                      <button type="button" className="pend-title text-left" onClick={() => onEdit(b)}>
                        {b.title}
                      </button>
                    </td>
                    <td>
                      <TodayCheck b={b} logs={logs} today={today} onToggle={onToggle} />
                    </td>
                    <td className="tabular-nums">{timeOf(b)}</td>
                    <td>{FREQ_LABEL[routineFrequencyOf(b)]}</td>
                    <td>{describeRoutine(b)}</td>
                    <td>{b.pillar ? PILLARS[b.pillar].name : '—'}</td>
                    <td>{b.spiritual ? '✦ sim' : '—'}</td>
                    <td className="tabular-nums">
                      {done} {done === 1 ? 'vez' : 'vezes'}
                    </td>
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
