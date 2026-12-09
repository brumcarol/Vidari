import { useCallback, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { pillarAttention, pillarPlanned } from '@/domain/catalog'
import type { Habit } from '@/domain/entities'
import { HABIT_FREQUENCY_LABELS } from '@/domain/entities'
import { completion, describeHabit, doneDates, frequencyOf, habitDueOn, isFlexible, monthEndOf, monthStartOf, streakLabel, streakOf, weekStartOf } from '@/domain/habits'
import { PILLARS, pillarVar } from '@/domain/pillars'
import { addDaysISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { pillarStyle } from '../calendar/shared'
import { HabitChips } from '../common/EditChips'
import { ChainView } from '../catalog/Chain'
import { PillarRadar } from '../catalog/Radar'
import { rangeLabel } from '../catalog/shared'
import { HeatmapYear, YearView } from '../catalog/YearView'
import { Nav, type HabitViewProps } from './views'
import { ItemPencil } from '../calendar/ItemPencil'
import { usePeek } from '../item/peek'
import { NotionTable, textCol, type NCol } from '../common/NotionTable'
import { useUpdate } from '@/data/hooks'
import { pillarPick } from '../common/pillarPick'

function useDoneMap(props: HabitViewProps) {
  const { logs, habits } = props
  return useMemo(() => new Map(habits.map((h) => [h.id, doneDates(logs, h.id)])), [logs, habits])
}

/* ---------------- Mapa de calor do ano ---------------- */

export function HeatmapHabits(props: HabitViewProps) {
  const { habits, today } = props
  const done = useDoneMap(props)
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  return (
    <section className="card flex min-w-0 flex-col gap-5">
      <Nav
        label={String(year)}
        onPrev={() => setYear(year - 1)}
        onNext={() => setYear(year + 1)}
        prevLabel="Ano anterior"
        nextLabel="Próximo ano"
        extra={
          year !== Number(today.slice(0, 4)) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => setYear(Number(today.slice(0, 4)))}>
              Este ano
            </button>
          )
        }
      />
      {habits.map((h) => {
        const d = done.get(h.id)!
        const count = [...d].filter((iso) => iso.startsWith(String(year))).length
        return (
          <div key={h.id} className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="flex min-w-0 items-center gap-1.5">
                <button type="button" className="pend-title text-left" onClick={() => props.onEdit(h)}>
                  {h.name}
                </button>
                <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
              </span>
              <span className="text-xs text-muted">
                {h.pillar ? `${PILLARS[h.pillar].name} · ` : ''}
                {count} {count === 1 ? 'vez' : 'vezes'} em {year}
              </span>
            </div>
            <HeatmapYear
              year={year}
              today={today}
              valueOf={(iso) => (d.has(iso) ? 1 : 0)}
              describe={(n) => (n ? 'feito' : 'não feito')}
              color={h.pillar ? pillarVar(h.pillar) : 'var(--v-no-pillar)'}
              unit=""
              label={`${h.name}: feito ${count} ${count === 1 ? 'vez' : 'vezes'} em ${year}`}
            />
          </div>
        )
      })}
      <p className="m-0 text-xs text-muted">Cada quadradinho é um dia do ano (as colunas são as semanas, de domingo a sábado), pintado na cor do pilar do hábito quando foi feito.</p>
    </section>
  )
}

/* ---------------- Corrente ---------------- */

export function ChainHabits(props: HabitViewProps) {
  const { habits, today, onToggle, onEdit } = props
  const peek = usePeek((s) => s.open)
  const done = useDoneMap(props)
  const rows = habits.map((h) => {
    const d = done.get(h.id)!
    return {
      id: h.id,
      name: h.name,
      sub: [h.pillar ? PILLARS[h.pillar].name : null, describeHabit(h)].filter(Boolean).join(' · '),
      pillar: h.pillar ?? null,
      isDone: (iso: string) => d.has(iso),
      isDue: (iso: string) => habitDueOn(h, iso),
      streak: isFlexible(h) ? streakLabel(streakOf(h, d, today)) : undefined,
    }
  })
  const byId = new Map(habits.map((h) => [h.id, h]))
  return <ChainView rows={rows} today={today} onToggle={(id, iso, v) => onToggle(byId.get(id)!, iso, v)} onOpen={(id) => onEdit(byId.get(id)!)} onEdit={(id) => peek({ tipo: 'habito', id, data: today, edit: true })} />
}

/* ---------------- Ano inteiro ---------------- */

export function YearHabits(props: HabitViewProps) {
  const { habits, logs, today } = props
  const [year, setYear] = useState(Number(today.slice(0, 4)))
  const counts = useMemo(() => {
    const ids = new Set(habits.map((h) => h.id))
    const m = new Map<string, number>()
    for (const l of logs) if (l.done && ids.has(l.habitId)) m.set(l.date, (m.get(l.date) ?? 0) + 1)
    return m
  }, [habits, logs])
  const valueOf = useCallback((iso: string) => counts.get(iso) ?? 0, [counts])
  return (
    <YearView
      year={year}
      today={today}
      onYear={setYear}
      valueOf={valueOf}
      describe={(n) => (n === 0 ? 'nenhum hábito feito' : n === 1 ? '1 hábito feito' : `${n} hábitos feitos`)}
      unit="hábitos feitos"
      note="Quanto mais hábitos feitos no dia, mais escuro."
    />
  )
}

/* ---------------- Equilíbrio dos pilares ---------------- */

export function BalanceHabits({ habits, logs, today }: HabitViewProps) {
  const [start, setStart] = useState(weekStartOf(today))
  const end = addDaysISO(start, 6)
  const values = useMemo(() => pillarAttention(habits, logs, start, end), [habits, logs, start, end])
  const planned = useMemo(() => pillarPlanned(habits, start, end), [habits, start, end])
  const total = Object.values(values).reduce((a, b) => a + b, 0)
  const noPillar = habits.filter((h) => !h.pillar).length
  return (
    <section className="card min-w-0">
      <Nav
        label={rangeLabel(start, end)}
        onPrev={() => setStart(addDaysISO(start, -7))}
        onNext={() => setStart(addDaysISO(start, 7))}
        prevLabel="Semana anterior"
        nextLabel="Próxima semana"
        extra={
          start !== weekStartOf(today) && (
            <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={() => setStart(weekStartOf(today))}>
              Esta semana
            </button>
          )
        }
      />
      <PillarRadar values={values} planned={planned} label={`Equilíbrio dos pilares de ${rangeLabel(start, end)}: ${total} hábitos feitos`} />
      <p className="mb-0 mt-2 text-xs text-muted">
        Cada anel é um pilar: quanto do previsto na semana foi feito.
        {noPillar > 0 && ` ${noPillar === 1 ? '1 hábito sem pilar fica' : `${noPillar} hábitos sem pilar ficam`} de fora.`}
      </p>
    </section>
  )
}

/* ---------------- Tabela e Cards ---------------- */

export function TableHabits(props: HabitViewProps) {
  const { habits, today, onToggle, onEdit } = props
  const done = useDoneMap(props)
  const first = monthStartOf(today)
  const update = useUpdate('habits')
  const last = monthEndOf(today)
  const comp = (h: Habit) => completion(h, done.get(h.id)!, first, last, today)
  const columns: NCol<Habit>[] = [
    textCol('name', 'Hábito', (h) => h.name, {
      fixed: true,
      group: undefined,
      filter: undefined,
      cell: (h) => (
        <>
          <span className="flex min-w-0 items-center gap-1.5">
            <button type="button" className="pend-title text-left" onClick={() => onEdit(h)}>
              {h.name}
            </button>
            <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
          </span>
          <HabitChips habit={h} />
        </>
      ),
    }),
    textCol('today', 'Hoje', (h) => (done.get(h.id)!.has(today) ? 'Feito hoje' : isFlexible(h) || habitDueOn(h, today) ? 'A fazer hoje' : 'Não é dia'), {
      cell: (h) => {
        const isDone = done.get(h.id)!.has(today)
        return isFlexible(h) || habitDueOn(h, today) ? (
          <button type="button" role="checkbox" aria-checked={isDone} aria-label={`${h.name} hoje`} className={cn('h-check', isDone && 'is-on')} onClick={() => onToggle(h, today, !isDone)}>
            {isDone && <Check className="h-4 w-4" />}
          </button>
        ) : (
          <span className="text-xs text-muted">não é dia</span>
        )
      },
    }),
    textCol('pillar', 'Pilar', (h) => (h.pillar ? PILLARS[h.pillar].name : ''), { pick: pillarPick<Habit>((h) => h.pillar, (h, pillar) => update.mutate({ id: h.id, patch: { pillar } })) }),
    textCol('freq', 'Frequência', (h) => HABIT_FREQUENCY_LABELS[frequencyOf(h)]),
    textCol('goal', 'Meta', (h) => describeHabit(h), { group: undefined }),
    textCol('streak', 'Sequência', (h) => streakOf(h, done.get(h.id)!, today).value, { group: undefined, filter: undefined, cell: (h) => streakLabel(streakOf(h, done.get(h.id)!, today)).replace('sequência de ', '') }),
    textCol('month', 'Este mês', (h) => (comp(h).expected ? comp(h).done / comp(h).expected : 0), {
      group: undefined,
      filter: undefined,
      className: 'tabular-nums',
      cell: (h) => {
        const c = comp(h)
        return `${c.done}/${c.expected} ${c.expected ? `(${Math.round((c.done / c.expected) * 100)}%)` : ''}`
      },
    }),
  ]
  return (
    <NotionTable
      props="habito"
      label="Hábitos"
      rows={habits}
      columns={columns}
      rowKey={(h) => h.id}
      rowStyle={(h) => pillarStyle(h.pillar)}
      searchText={(h) => `${h.name} ${h.pillar ? PILLARS[h.pillar].name : ''}`}
      countLabel={(n) => (n === 1 ? '1 hábito' : `${n} hábitos`)}
    />
  )
}

export function CardsHabits(props: HabitViewProps) {
  const { habits, today, onToggle, onEdit } = props
  const done = useDoneMap(props)
  const first = monthStartOf(today)
  const last = monthEndOf(today)
  return (
    <div className="cards-grid">
      {habits.map((h: Habit) => {
        const d = done.get(h.id)!
        const c = completion(h, d, first, last, today)
        const pct = c.expected ? Math.round((c.done / c.expected) * 100) : 0
        const isDone = d.has(today)
        const due = isFlexible(h) || habitDueOn(h, today)
        return (
          <article key={h.id} className={cn('rich-card', isDone && 'is-done')} style={pillarStyle(h.pillar)}>
            <div className="rich-card-head">
              <span className="rich-card-kicker">
                <span>{h.pillar ? PILLARS[h.pillar].name : 'Sem pilar'}</span>
                <span>Hábito</span>
              </span>
              <span className="flex items-start gap-2">
                {due && (
                  <button type="button" role="checkbox" aria-checked={isDone} aria-label={`${h.name} hoje`} className={cn('h-check', isDone && 'is-on')} onClick={() => onToggle(h, today, !isDone)}>
                    {isDone && <Check className="h-4 w-4" />}
                  </button>
                )}
                <span className="flex min-w-0 items-center gap-1.5">
                  <button type="button" className="rich-card-title" onClick={() => onEdit(h)}>
                    {h.name}
                  </button>
                  <ItemPencil item={{ kind: 'habit', id: h.id, title: h.name }} />
                </span>
              </span>
            </div>
            <div className="rich-card-body">
              <span className="text-sm font-semibold">{streakLabel(streakOf(h, d, today))}</span>
              <span className="rich-card-bar" role="img" aria-label={`Este mês: ${c.done} de ${c.expected}`}>
                <i style={{ width: `${pct}%` }} />
              </span>
              <span className="text-xs text-muted">
                Este mês: {c.done} de {c.expected} ({pct}%){!due && ' · hoje não é dia'}
              </span>
              <HabitChips habit={h} />
            </div>
          </article>
        )
      })}
    </div>
  )
}
