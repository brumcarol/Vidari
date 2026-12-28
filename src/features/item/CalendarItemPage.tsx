import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { AlertTriangle, CalendarDays, CheckSquare, Pencil, Repeat, Sun, Target, Trash2 } from 'lucide-react'
import { Button, Checkbox } from '@/design-system/components'
import { LOCALE } from '@/config/locale'
import { useCollection, useRemove, useUpdate } from '@/data/hooks'
import { calendarItemsOn, conflictsOf, isLinkedKind, layoutDay, linkedRoute, type LinkedKind, type CalendarItem, type CalendarItemKind } from '@/domain/calendar'
import { useCalendarData, useToggleCalendarItem } from '@/domain/calendar-hooks'
import { kindLabel } from '@/domain/eventKinds'
import { CALENDAR_VIEW_LABELS, PRIORITY_LABELS, type CalendarView } from '@/domain/entities'
import { isManualViews, viewsOf } from '@/domain/calendar-rules'
import { describeHabit, weekStartOf } from '@/domain/habits'
import { itemDays, monthStats, sinceCreated, streakOf } from '@/domain/item-days'
import { measureOf } from '@/domain/goals'
import { describeRoutine, routineRepeats } from '@/domain/routine'
import { pillarVar, PILLARS } from '@/domain/pillars'
import { STATUSES, effectiveStatus } from '@/domain/statuses'
import { AREA_LABELS, isRecurring } from '@/domain/tasks'
import { addDaysISO, dateWithWeekday, dayMonth, relativeDay, todayISO, formatHM } from '@/lib/format'
import { parseRule } from '@/lib/recurrence'
import { usePreference } from '../prefs/usePreference'
import { ORIGIN_KEY } from '../inbox/inbox'
import { HabitDialog } from '../habits/HabitDialog'
import { isInboxItem } from '../inbox/inbox'
import { InboxItem } from '../inbox/InboxItem'
import { TaskDialog } from '../pending/TaskDialog'
import { RoutineDialog } from '../routine/RoutineDialog'
import { EventDialog } from '../calendar/EventDialog'
import { RoutineSteps } from '../calendar/ItemDialog'
import { RecordSpecPanel, RecordsHistory, useRecordSpecs } from '../records/Records'
import { LinksPanel } from '../links/LinksPanel'
import { recordsOf } from '@/domain/records'
import type { CheckRecord } from '@/domain/entities'
import { EventStepsBox, ProjectStepsBox } from './StepsBoxes'
import { TripListBox } from '../food/TripListBox'
import { useInPeek, useInSide } from './peek'
import { SectionedNote } from '../common/SectionedNote'
import { Empty, HeatDots, ItemBadge, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, Stats, useGoBack, WeekDots, YearDots } from './ItemShell'

const EMPTY_RECORDS: CheckRecord[] = []
const LINK_KIND_OF = { habit: 'habito', task: 'tarefa', routine: 'atividade', event: 'compromisso' } as const
const KIND_LABEL: Record<CalendarItemKind, string> = { event: 'Compromisso', task: 'Tarefa', routine: 'Rotina', habit: 'Hábito', workout: 'Treino', meal: 'Refeição', shop: 'Lista de compras', visit: 'Visita', care: 'Saúde', spirit: 'Espiritualidade', fav: 'Favoritos do Mês', plan: 'Planejamento', central: 'Datas' }
const KIND_ICON = { event: CalendarDays, task: CheckSquare, routine: Sun, habit: Repeat, workout: Repeat }
const monthName = new Intl.DateTimeFormat(LOCALE.language, { month: 'long', timeZone: 'UTC' })
const viewsText = (item: { views?: CalendarView[] | null; recurrence?: string | null }) =>
  viewsOf({ views: item.views ?? undefined, recurrence: item.recurrence })
    .map((x) => CALENDAR_VIEW_LABELS[x])
    .join(', ')
    .replace(/, ([^,]*)$/, ' e $1') + (isManualViews(item.views ?? undefined) ? '' : ' (automático)')

type Tab = 'resumo' | 'registros' | 'historico' | 'notas'
type Step = { ask: 'edit' | 'delete' } | { edit: 'all' | 'day' } | null

/** Página completa de uma atividade da rotina, tarefa, hábito ou compromisso (no lugar da janelinha). */
export function CalendarItemPage({ kind, id, date }: { kind: CalendarItemKind; id: string; date?: string }) {
  if (isLinkedKind(kind)) return <LinkedRedirect kind={kind} id={id} />
  return <ItemPageBody kind={kind} id={id} date={date} />
}

/** Refeição do Calendário: a página dela é a de Refeições da Alimentação. */
function LinkedRedirect({ kind, id }: { kind: LinkedKind; id: string }) {
  const navigate = useNavigate()
  useEffect(() => void navigate({ ...linkedRoute(kind, id), replace: true } as never), [navigate, kind, id])
  return null
}

function ItemPageBody({ kind, id, date: dateParam }: { kind: Exclude<CalendarItemKind, LinkedKind>; id: string; date?: string }) {
  const navigate = useNavigate()
  const { data, isLoading } = useCalendarData()
  const goals = useCollection('goals').data ?? []
  const projects = useCollection('projects').data ?? []
  const inSide = useInSide()
  const inPeek = useInPeek()
  const toggle = useToggleCalendarItem(data.tasks)
  const updEvent = useUpdate('events')
  const updTask = useUpdate('tasks')
  const updRoutine = useUpdate('routine_blocks')
  const rmEvent = useRemove('events')
  const rmTask = useRemove('tasks')
  const rmRoutine = useRemove('routine_blocks')
  const [tab, setTab] = useState<Tab>('resumo')
  const specs = useRecordSpecs()
  const allRecords = useCollection('check_records').data ?? EMPTY_RECORDS
  const recKind = kind === 'workout' ? null : kind
  const recCount = recKind ? recordsOf(allRecords, recKind, id).length : 0
  const recItems = useMemo(() => (recKind ? [{ kind: recKind, id }] : []), [recKind, id])
  const [step, setStep] = useState<Step>(null)
  const today = todayISO()
  // compromisso de um dia só: sem o dia no endereço, vale o dia dele (28/12)
  const single = kind === 'event' ? data.events.find((e) => e.id === id && !e.recurrence)?.date : undefined
  const date = dateParam ?? single ?? today
  const fallback: Record<Exclude<CalendarItemKind, LinkedKind>, () => void> = {
    routine: () => navigate({ to: '/calendario', search: { visao: 'dia' } as never }),
    event: () => navigate({ to: '/calendario' }),
    task: () => navigate({ to: task?.area === 'inbox' ? '/caixa-de-entrada' : '/pendencias' }),
    habit: () => navigate({ to: '/habitos' }),
    workout: () => navigate({ to: '/corpo/treinos' } as never),
  }
  const goBack = useGoBack(fallback[kind])

  const event = kind === 'event' ? (data.events.find((e) => e.id === id) ?? null) : null
  const task = kind === 'task' ? (data.tasks.find((t) => t.id === id) ?? null) : null
  const block = kind === 'routine' ? (data.routine.find((b) => b.id === id) ?? null) : null
  const habit = kind === 'habit' ? (data.habits.find((h) => h.id === id) ?? null) : null
  const origins = usePreference<Record<string, string>>(ORIGIN_KEY, {}).value
  const entity = event ?? task ?? block ?? habit
  const dayItems = useMemo(() => calendarItemsOn(data, date, null), [data, date])
  const item = dayItems.find((i) => i.kind === kind && i.id === id) ?? null
  const days = useMemo(() => (entity ? sinceCreated(itemDays(data, kind, id, addDaysISO(today, -89), today, today), entity.createdAt) : []), [data, kind, id, today, entity])
  const yearDays = useMemo(() => (habit ? sinceCreated(itemDays(data, kind, id, addDaysISO(today, -364), today, today), habit.createdAt) : []), [data, kind, id, today, habit])
  const weekDays = useMemo(() => (habit ? itemDays(data, kind, id, weekStartOf(today), addDaysISO(weekStartOf(today), 6), today) : []), [data, kind, id, today, habit])
  const repeats = event ? !!parseRule(event.recurrence) : task ? isRecurring(task) : block ? routineRepeats(block) : !!habit

  if (!entity) {
    return (
      <ItemPage color="var(--v-brand)" label="Não encontrado">
        <ItemHero back={{ label: 'Voltar', onClick: goBack }} kind={KIND_LABEL[kind]} title={isLoading ? 'Carregando…' : 'Não encontrado'} subtitle={isLoading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
      </ItemPage>
    )
  }

  // o que ainda está na Caixa de entrada não é tarefa: abre como captura
  if (task && isInboxItem(task)) return <InboxItem item={task} onBack={goBack} />

  const title = 'title' in entity ? entity.title : entity.name
  const pillar = entity.pillar ?? null
  const color = item?.color ?? (pillar ? pillarVar(pillar) : 'var(--v-brand)')
  const Icon = KIND_ICON[kind]
  const ms = monthStats(days, today)
  const streak = streakOf(days, today)
  const lastDay = days.filter((d) => d.state === 'done').at(-1)?.date ?? null
  const counts = goals.filter((g) => !g.deletedAt && ((kind === 'habit' && measureOf(g).kind === 'habito') || (kind === 'routine' && measureOf(g).kind === 'rotina')) && measureOf(g).refId === id)
  const when = item?.start ? `${formatHM(item.start)}${item.end ? `–${formatHM(item.end)}` : ''}` : event?.allDay ? 'dia todo' : null
  const repeatText = habit ? describeHabit(habit) : block ? describeRoutine(block) : item ? (item.origin.split(' · ').slice(1).join(' · ') || null) : null
  const dueText = task?.dueDate ? [dateWithWeekday(task.dueDate), relativeDay(task.dueDate, today)].filter(Boolean).join(' · ') : task ? 'sem prazo' : null

  const detailRows = [
    { k: 'Horário', v: when },
    { k: 'Repete', v: repeatText },
    { k: 'Prazo', v: task ? dueText : null },
    { k: 'Pilar', v: pillar ? <span className="item-dot-label"><i style={{ background: pillarVar(pillar) }} />{PILLARS[pillar].name}</span> : 'Sem pilar' },
    { k: 'Página', v: task ? AREA_LABELS[task.area] : block ? (block.houseTaskId ? 'Rotina da casa' : block.beautyTaskId ? 'Tarefas de beleza' : 'Rotina') : habit ? 'Hábitos' : 'Calendário' },
    { k: 'Status', v: task ? STATUSES[task.status].label : null },
    { k: 'Veio de', v: task && origins[task.id] ? `Caixa de entrada · ${dayMonth(origins[task.id]!)}` : task?.area === 'inbox' ? 'Caixa de entrada' : null },
    { k: 'Prioridade', v: task?.priority ? PRIORITY_LABELS[task.priority] : null },
    { k: 'Local', v: event?.location ?? null },
    { k: 'Aparece em', v: event || task ? viewsText((event ?? task)!) : null },
  ]
  // o resumo certo de cada um (28/12): a paginazinha mostra o principal; a lateral, tudo
  const project = task?.projectId ? projects.find((x) => x.id === task.projectId) : null
  const goalOf = task?.goalId ? goals.find((g) => g.id === task.goalId) : null
  const peekFacts = event
    ? [{ k: 'Quando', v: [dateWithWeekday(date), relativeDay(date, today)].filter(Boolean).join(' · ') }, { k: 'Horário', v: when }, { k: 'Onde', v: event.location ?? null }, { k: 'Etapas', v: event.steps?.length ? `${event.steps.length}` : null }, { k: 'Repete', v: repeatText }, { k: 'Aparece em', v: viewsText(event) }]
    : task
      ? [{ k: 'Prazo', v: repeats ? null : dueText }, { k: 'Horário', v: when }, { k: 'Prioridade', v: task.priority ? PRIORITY_LABELS[task.priority] : null }, { k: 'Leva', v: task.minutes ? `${task.minutes} min` : null }, { k: 'Projeto', v: project?.title ?? null }, { k: 'Meta', v: goalOf?.title ?? null }, { k: 'Repete', v: repeatText }, { k: 'Página', v: AREA_LABELS[task.area] }]
      : [{ k: 'Repete', v: repeatText }, { k: 'Horário', v: when }, { k: 'Sequência', v: streak ? `${streak} ${streak === 1 ? 'dia' : 'dias'}` : 'começa hoje' }, { k: 'Neste mês', v: `${ms.done} ${ms.done === 1 ? 'vez' : 'vezes'} · ${ms.pct}%` }, { k: 'Última vez', v: lastDay ? [dateWithWeekday(lastDay), relativeDay(lastDay, today)].filter(Boolean).join(' · ') : 'ainda não' }, { k: 'Passos', v: block?.steps?.length ? `${block.steps.length}` : null }, { k: 'Conta para', v: counts.map((g) => g.title).join(', ') || null }]

  const editing = step && 'edit' in step ? step.edit : null
  const occurrence = editing === 'day' ? date : null
  const closeEdit = (o: boolean) => !o && setStep(null)
  const remove = (scope: 'day' | 'all') => {
    const skip = (list: string[] | undefined) => [...new Set([...(list ?? []), date])]
    if (event) {
      if (scope === 'day') updEvent.mutate({ id: event.id, patch: { exdates: skip(event.exdates) } })
      else rmEvent.mutate(event, 'Compromisso excluído')
    } else if (task) {
      if (scope === 'day') updTask.mutate({ id: task.id, patch: { exdates: skip(task.exdates) } })
      else rmTask.mutate(task, 'Tarefa excluída')
    } else if (block) {
      if (scope === 'day') updRoutine.mutate({ id: block.id, patch: { exdates: skip(block.exdates) } })
      else rmRoutine.mutate(block, 'Atividade excluída')
    }
    setStep(null)
    goBack()
  }
  const recurringScope = repeats && !habit
  const onEdit = () => (recurringScope ? setStep({ ask: 'edit' }) : setStep({ edit: 'all' }))
  const onDelete = () => (recurringScope ? setStep({ ask: 'delete' }) : remove('all'))
  const asking = step && 'ask' in step ? step.ask : null
  const doneLabel = date === today ? 'Feito hoje' : `Feito em ${dayMonth(date)}`
  const tabs: { id: Tab; label: string }[] = [
    { id: 'resumo', label: 'Resumo' },
    ...(kind !== 'workout' ? [{ id: 'registros' as const, label: recCount ? `Registros · ${recCount}` : 'Registros' }] : []),
    ...(repeats ? [{ id: 'historico' as const, label: 'Dias feitos' }] : []),
    { id: 'notas', label: 'Notas' },
  ]

  return (
    <ItemPage color={color} label={`${KIND_LABEL[kind]}: ${title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={[pillar ? PILLARS[pillar].name : null, event ? kindLabel(event.kind) : KIND_LABEL[kind]].filter(Boolean).join(' · ')}
        title={title}
        media={
          <ItemBadge>
            <Icon />
          </ItemBadge>
        }
        facts={[
          { k: 'Quando', v: `${dateWithWeekday(date)}${when ? ` · ${when}` : ''}` },
          ...(repeatText ? [{ k: 'Repete', v: repeatText }] : []),
          ...(repeats && streak ? [{ k: 'Sequência', v: `${streak} ${streak === 1 ? 'dia' : 'dias'}` }] : []),
          ...(dueText && !repeats ? [{ k: 'Prazo', v: dueText }] : []),
        ]}
        peekInfo={{
          caps: habit || (block && repeats) ? undefined : task ? <span className="ph-cap is-main">{STATUSES[effectiveStatus(task, today)].label}</span> : event ? <span className="ph-cap is-main">{kindLabel(event.kind)}</span> : undefined,
          facts: peekFacts,
          extra: habit ? <WeekDots days={weekDays} /> : undefined,
          text: event?.notes ?? task?.notes ?? null,
        }}
        actions={
          <>
            <Button size="sm" onClick={onEdit} data-edit>
              <Pencil /> {habit ? 'Editar hábito' : 'Editar'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate({ to: '/calendario', search: { visao: 'dia', data: date } as never })}>
              <CalendarDays /> Ver o dia
            </Button>
            {!habit && (
              <Button size="sm" variant="ghost" className="!text-[color:var(--v-status-atrasado)]" onClick={onDelete}>
                <Trash2 /> Excluir
              </Button>
            )}
          </>
        }
      />

      {asking && (
        <div className="scope-ask" role="group" aria-label={asking === 'edit' ? 'Editar quais dias' : 'Excluir quais dias'}>
          <p className="m-0 font-semibold">{asking === 'edit' ? 'Editar' : 'Excluir'} só este dia ou todos?</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => (asking === 'edit' ? setStep({ edit: 'day' }) : remove('day'))}>
              Só este dia ({dayMonth(date)})
            </Button>
            <Button variant={asking === 'delete' ? 'danger-solid' : 'primary'} onClick={() => (asking === 'edit' ? setStep({ edit: 'all' }) : remove('all'))}>
              Todos
            </Button>
            <Button variant="ghost" onClick={() => setStep(null)}>
              Voltar
            </Button>
          </div>
        </div>
      )}

      {item ? (
        <label className="item-done-big">
          <Checkbox checked={item.done} onChange={(v) => toggle(item, date, v)} label={doneLabel} />
          <span>
            {doneLabel}
            <small>{item.done ? 'feito ✓' : 'toque para marcar'}</small>
          </span>
        </label>
      ) : (inPeek || inSide) && task && !repeats ? null : (
        <p className="item-empty">{task && !task.dueDate ? 'Sem prazo: fica em “Quando der”.' : task && !repeats ? `O prazo é ${dueText}.` : `Não é dia ${kind === 'habit' ? 'deste hábito' : 'desta atividade'} em ${dayMonth(date)}.`}</p>
      )}

      {/* as etapas logo em cima, com a caixinha (paginazinha e página grande) */}
      {block && <RoutineStepsPanel blockId={block.id} date={date} />}
      {task?.projectId && <ProjectStepsBox projectId={task.projectId} current={task.id} />}
      {event && <EventStepsBox eventId={event.id} date={date} />}
      {event?.kind === 'mercado' && <TripListBox eventId={event.id} />}

      <ItemTabs tabs={tabs} value={tab} onChange={setTab} label={`Partes de ${title}`} />

      <ItemBody
        main={
          <>
            {tab === 'resumo' && (
              <>
                {repeats && (
                  <Stats
                    items={[
                      { n: streak, label: streak === 1 ? 'dia seguido' : 'dias seguidos' },
                      { n: ms.done, label: `${ms.done === 1 ? 'vez' : 'vezes'} em ${monthName.format(new Date(today + 'T12:00:00Z'))}` },
                      { n: `${ms.pct}%`, label: 'dos dias do mês' },
                    ]}
                  />
                )}
                {repeats && (
                  <Panel title="Últimos 30 dias">
                    <HeatDots days={days.slice(-30)} label={`Últimos 30 dias de ${title}: ${days.slice(-30).filter((d) => d.state === 'done').length} feitos`} />
                  </Panel>
                )}
                {habit && (
                  <Panel title="Esta semana">
                    <WeekDots days={weekDays} />
                  </Panel>
                )}
                {habit && (
                  <Panel title="O ano">
                    <YearDots days={yearDays} label={`Últimos 12 meses de ${title}: ${yearDays.filter((d) => d.state === 'done').length} dias feitos`} />
                  </Panel>
                )}
                {item && <Conflicts item={item} items={dayItems} />}
                {!repeats && !block && (event?.notes || task?.notes) && (
                  <Panel title="Observações">
                    <p className="item-prose">{event?.notes ?? task?.notes}</p>
                  </Panel>
                )}
              </>
            )}
            {tab === 'registros' && recKind && <RecordsHistory items={recItems} title={title} spec={specs.get(specs.ownerOf(recKind, id))} />}
            {tab === 'historico' && <History days={days} />}
            {tab === 'notas' && <Notes kind={kind} id={id} initial={event?.notes ?? task?.notes ?? null} onSave={(notes) => (event ? updEvent.mutate({ id: event.id, patch: { notes } }) : task ? updTask.mutate({ id: task.id, patch: { notes } }) : null)} />}
          </>
        }
        side={
          <>
            {!inSide && (
              <Panel title="Detalhes">
                <Props rows={detailRows} />
              </Panel>
            )}
            {recKind && (
              <Panel title="Registro ao concluir">
                <RecordSpecPanel owner={specs.ownerOf(recKind, id)} title={title} />
              </Panel>
            )}
            {recKind && (
              <Panel title="Ligações">
                <LinksPanel me={{ type: LINK_KIND_OF[recKind], id }} name={`“${title}”`} />
              </Panel>
            )}
            {counts.length > 0 && (
              <Panel title="Conta para">
                {counts.map((g) => (
                  <button key={g.id} type="button" className="item-link-card" onClick={() => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'meta', id: g.id } } as never)}>
                    <span className="sq">
                      <Target />
                    </span>
                    <span>
                      <b>{g.title}</b>
                      <small>meta</small>
                    </span>
                  </button>
                ))}
              </Panel>
            )}
          </>
        }
      />

      {editing && event && <EventDialog event={event} draft={null} occurrence={occurrence} onOpenChange={closeEdit} />}
      {editing && task && <TaskDialog task={task} draft={null} occurrence={occurrence} onOpenChange={closeEdit} />}
      {editing && block && <RoutineDialog block={block} draft={null} occurrence={occurrence} onOpenChange={closeEdit} />}
      {editing && habit && <HabitDialog habit={habit} creating={false} onOpenChange={closeEdit} />}
    </ItemPage>
  )
}

function RoutineStepsPanel({ blockId, date }: { blockId: string; date: string }) {
  return (
    <div className="item-panel item-steps">
      <RoutineSteps blockId={blockId} date={date} />
    </div>
  )
}

function History({ days }: { days: ReturnType<typeof itemDays> }) {
  const done = days.filter((d) => d.state === 'done').reverse()
  const missed = days.filter((d) => d.state === 'missed').length
  return (
    <Panel title="Histórico">
      <p className="item-empty">
        Últimos 90 dias: {done.length} {done.length === 1 ? 'vez feita' : 'vezes feitas'}
        {missed ? `, ${missed} ${missed === 1 ? 'dia' : 'dias'} sem fazer` : ''}.
      </p>
      {done.length ? (
        <ul className="item-history">
          {done.map((d) => (
            <li key={d.date}>
              <b>{dateWithWeekday(d.date)}</b>
              <span>feito ✓</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Ainda não foi feito nenhuma vez.</Empty>
      )}
    </Panel>
  )
}

/** Notas: tarefa e compromisso guardam nas observações; atividade e hábito, numa preferência própria. */
function Notes({ kind, id, initial, onSave }: { kind: CalendarItemKind; id: string; initial: string | null; onSave: (notes: string | null) => void }) {
  const own = kind === 'routine' || kind === 'habit'
  const pref = usePreference<{ text: string }>(`notas:${kind}:${id}`, { text: '' })
  const value = own ? pref.value.text : (initial ?? '')
  return (
    <Panel title="Notas">
      <SectionedNote label="Notas" initial={value} onSave={(text) => (own ? pref.save({ text }) : onSave(text || null))} />
    </Panel>
  )
}

function Conflicts({ item, items }: { item: CalendarItem; items: CalendarItem[] }) {
  const list = conflictsOf(layoutDay(items)).filter((c) => c.a.key === item.key || c.b.key === item.key)
  if (!list.length) return null
  return (
    <p className="item-conflict" role="note">
      <AlertTriangle aria-hidden="true" />
      <span>
        Conflita com{' '}
        {list
          .map((c) => {
            const o = c.a.key === item.key ? c.b : c.a
            return `${o.title} (${formatHM(o.start)}${o.end ? `–${formatHM(o.end)}` : ''})`
          })
          .join(', ')}
        .
      </span>
    </p>
  )
}

