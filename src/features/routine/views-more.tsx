import { Pentagram } from '@/design-system/icons/ornaments'
import { formatHM } from '@/lib/format'
import { Check } from 'lucide-react'
import type { RoutineBlock, RoutineFrequency, RoutineLog } from '@/domain/entities'
import { monthEndOf, monthStartOf } from '@/domain/habits'
import { PILLARS } from '@/domain/pillars'
import { describeRoutine, routineDoneDates, routineDueOn, routineFrequencyOf, routineIsFlexible } from '@/domain/routine'
import { cn } from '@/lib/cn'
import { pillarStyle } from '../calendar/shared'
import { RoutineChips } from '../common/EditChips'
import { ItemPencil } from '../calendar/ItemPencil'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { useUpdate } from '@/data/hooks'
import { pillarPick } from '../common/pillarPick'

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
const timeOf = (b: RoutineBlock) => (b.startTime ? `${formatHM(b.startTime)}${b.endTime ? `–${formatHM(b.endTime)}` : ''}` : 'sem horário')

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
                    <RoutineChips block={b} />
                  </span>
                  <ItemPencil item={{ kind: 'routine', id: b.id, title: b.title }} date={today} className="ml-auto" />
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
  const update = useUpdate('routine_blocks')
  const first = monthStartOf(today)
  const last = monthEndOf(today)
  const doneIn = (b: RoutineBlock) => [...routineDoneDates(logs, b.id)].filter((d) => d >= first && d <= last).length
  const columns: NCol<RoutineBlock>[] = [
    textCol('title', 'Atividade', (b) => b.title, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (b) => (
        <>
          <span className="flex items-center gap-1.5">
            <button type="button" className="pend-title text-left" onClick={() => onEdit(b)}>
              {b.title}
            </button>
            <ItemPencil item={{ kind: 'routine', id: b.id, title: b.title }} date={today} />
          </span>
          <RoutineChips block={b} />
        </>
      ),
    }),
    { key: 'today', label: 'Hoje', cell: (b) => <TodayCheck b={b} logs={logs} today={today} onToggle={onToggle} /> },
    textCol('time', 'Horário', (b) => timeOf(b), { group: undefined, filter: undefined, className: 'tabular-nums' }),
    textCol('freq', 'Frequência', (b) => FREQ_LABEL[routineFrequencyOf(b)]),
    textCol('when', 'Quando', (b) => describeRoutine(b), { group: undefined }),
    textCol('pillar', 'Pilar', (b) => (b.pillar ? PILLARS[b.pillar].name : ''), { pick: pillarPick<RoutineBlock>((b) => b.pillar, (b, pillar) => update.mutate({ id: b.id, patch: { pillar } })) }),
    textCol('spiritual', 'Espiritual', (b) => (b.spiritual ? 'Espiritual' : 'Não espiritual'), { cell: (b) => (b.spiritual ? <Pentagram className="inline h-4 w-4 text-brand" aria-label="sim" /> : '—') }),
    textCol('month', 'Feita no mês', doneIn, { group: undefined, filter: undefined, className: 'tabular-nums', cell: (b) => `${doneIn(b)} ${doneIn(b) === 1 ? 'vez' : 'vezes'}` }),
  ]
  return (
    <NotionTable
      props="atividade"
      label="Rotina"
      rows={blocks.filter((b) => !b.onlyDate)}
      columns={columns}
      rowKey={(b) => b.id}
      rowStyle={(b) => pillarStyle(b.pillar)}
      searchText={(b) => `${b.title} ${b.pillar ? PILLARS[b.pillar].name : ''}`}
      countLabel={(n) => (n === 1 ? '1 atividade' : `${n} atividades`)}
    />
  )
}
