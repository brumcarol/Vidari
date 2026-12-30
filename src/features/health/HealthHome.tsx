import { useMemo, useState, type CSSProperties } from 'react'
import { Apple, CalendarPlus, Dumbbell, FileText, Stethoscope } from 'lucide-react'
import { useCollection, useUpdate } from '@/data/hooks'
import { isRecipe, MEAL_SLOT_LABELS } from '@/domain/food'
import { checkups } from '@/domain/health-progress'
import type { HealthItem } from '@/domain/entities'
import { HealthItemDialog, type HealthItemDraft } from './dialogs'
import { HealthWeek, useMealNames } from './HealthWeek'
import { startWorkout } from './runStore'
import { Link, useNavigate } from '@tanstack/react-router'
import type { CalendarData } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import { HomeFrame, type FindGroup } from '../common/PageFind'
import { DayMenu } from '../food/FoodPages'
import { useFood } from '../food/useFood'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { calendarAppointments, healthGroup, isOverdue, measureSeries, nextAppointments, num, saturdayOf, sessionsOnWeekday, trainingStats, weekStart } from '@/domain/health'
import { addDaysISO, dateShort, dateWithWeekday, relativeDay, todayISO, weekdayOfISO, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { AreaRoutine } from '../dashboard/widgets/RoutineWidget'
import { PagePending, PendingLink, usePagePending } from '../common/PageBlocks'
import { SubpageHub } from '../common/SubpageHub'
import { HubPanel, PanelEmpty } from '../common/HubPanel'
import { useOpenItem } from '../item/useOpenItem'
import { since, specSummary } from './DoctorsPage'
import { useHealthData, type HealthData } from './parts'
import { SessionCard } from './TrainingPage'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'

/** Saúde (visão geral): próximas consultas, o que falta agendar, os treinos da semana e o registro de sábado. */
export function HealthHome() {
  const page = pageByKey('saude')!
  const data = useHealthData()
  const today = todayISO()
  const ws = weekStart(today)
  const st = trainingStats(data.sessions, data.logs, ws, addDaysISO(ws, 6))
  const calNext = calendarAppointments(useCollection('events').data ?? [], today)[0]
  const next = nextAppointments(data.items, today)
  const nextDay = [next[0]?.date, calNext?.date].filter((d): d is string => !!d).sort()[0]
  const todo = data.items.filter((i) => healthGroup(i.status) === 'afazer')
  const sat = saturdayOf(today)
  const thisWeek = data.checkins.find((c) => c.date > addDaysISO(sat, -7) && c.date <= sat)
  const ongoing = (useCollection('health_episodes').data ?? []).filter((e) => !e.deletedAt && !e.endDate).length
  const mealsToday = useMealNames().meals.filter((m) => m.day === today).length
  const weights = measureSeries(data.checkins, 'peso', 'semana')
  const food = useFood()
  const navigate = useNavigate()
  const openItem = useOpenItem()
  const openFood = (id: string) => void navigate({ to: '/corpo/alimentacao', search: { item: id } } as never)
  const viewData = useHealthViewData()
  const pend = usePagePending('saude')
  const situations = useCollection('health_situations').data ?? []
  const groups: FindGroup[] = [
    { title: 'Médicos', items: [...data.items.map((i) => ({ id: i.id, label: i.name, sub: i.date ? dateShort(i.date) : data.specialties.find((s) => s.key === i.specialty)?.name, open: () => openItem('consulta', i.id) })), ...data.pros.map((p) => ({ id: p.id, label: p.name, sub: data.specialties.find((s) => s.key === p.specialty)?.name, open: () => openItem('profissional', p.id) }))] },
    { title: 'Treinos', items: [...data.sessions.filter((x) => !x.archived).map((x) => ({ id: x.id, label: x.name, sub: 'treino', open: () => openItem('treino', x.id) })), ...data.exercises.map((x) => ({ id: x.id, label: x.name, sub: 'exercício', open: () => openItem('exercicio', x.id) }))] },
    { title: 'Pendências', items: pend.map((t) => ({ id: t.id, label: t.title, open: () => openItem('tarefa', t.id) })) },
    { title: 'Alimentação', items: food.items.filter((x) => x.kind !== 'produto').map((x) => ({ id: x.id, label: x.name, sub: isRecipe(x) ? 'receita' : 'alimento', open: () => openFood(x.id) })) },
    { title: 'Ocorrências', items: situations.map((x) => ({ id: x.id, label: x.name, open: () => void navigate({ to: '/pilares/saude/ocorrencias', search: { id: x.id } } as never) })) },
  ]
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <SubpageHub
          parent="saude"
          label="Partes da Saúde"
          info={{
            'saude-medicos': todo.length ? `${todo.length} a agendar` : nextDay ? `próxima: ${dateShort(nextDay)}` : 'tudo em dia',
            'saude-ocorrencias': ongoing ? `${ongoing} em andamento` : 'tudo calmo',
            'saude-progresso': thisWeek ? 'registro da semana feito' : `sábado, ${Number(sat.slice(8))}`,
            alimentacao: `${mealsToday} ${mealsToday === 1 ? 'refeição' : 'refeições'} hoje`,
            'saude-treinos': `${st.done} de ${st.planned} na semana`,
          }}
        />
        <HomeFrame pageKey="saude-inicio" label="Saúde" data={viewData} groups={groups}>
          {(tools) => (
            <>
        <TodayRow data={data} />
        <HubPanel
          pageKey="saude"
          slot={tools}
          pageLabel="Saúde"
          blocks={[
            { id: 'rotina', title: 'Treinos', w: 1, fit: true, action: <Link to={'/corpo/treinos' as never} className="text-brand">Ver tudo</Link>, body: <AreaRoutine bare area="treinos" title="Treinos" icon="dumbbell" to="/corpo/treinos" empty="Nenhum treino para hoje" emptyWeek="Nenhum treino nesta semana" emptyMonth="Nenhum treino neste mês" ornament="laurel" /> },
            { id: 'tarefas', title: 'Pendências', w: 1, fit: true, action: <PendingLink area="saude" />, body: <PagePending area="saude" /> },
            { id: 'pendencias', title: 'Médicos para resolver', label: 'Para resolver', w: 1, fit: true, action: <Link to={'/pilares/saude/medicos' as never} className="text-brand">Ver tudo</Link>, body: <TodoList data={data} /> },
            { id: 'cardapio-hoje', title: 'Cardápio de hoje', w: 1, fit: true, action: <Link to={'/corpo/alimentacao' as never} className="text-brand">Ver tudo</Link>, body: <DayMenu food={food} day={today} onOpen={openFood} label="Cardápio de hoje" /> },
            { id: 'cardapio-amanha', title: 'Cardápio de amanhã', w: 1, fit: true, action: <Link to={'/corpo/alimentacao/refeicoes' as never} className="text-brand">Ver tudo</Link>, body: <DayMenu food={food} day={addDaysISO(today, 1)} onOpen={openFood} label="Cardápio de amanhã" /> },
            { id: 'semana', title: 'Semana', w: 1, fit: true, body: <HealthWeek data={data} /> },
            { id: 'treinos-hoje', title: 'Treinos de hoje', size: 'm', hidden: true, action: <Link to={'/corpo/treinos' as never} className="text-brand">treinos ›</Link>, body: <TodayWorkouts data={data} /> },
            { id: 'consultas', title: 'Próximas consultas', size: 'm', hidden: true, body: <NextList data={data} /> },
            { id: 'especialidades', title: 'Especialidades', size: 'p', hidden: true, action: <Link to={'/pilares/saude/medicos' as never} className="text-brand">médicos ›</Link>, body: <SpecRows data={data} /> },
            {
              id: 'progresso',
              title: 'Progresso',
              size: 'g',
              fit: true,
              action: <Link to={'/pilares/saude/progresso' as never} className="text-brand">Ver tudo</Link>,
              body: data.checkins.length ? (
                <div className="flex flex-col gap-1 text-sm">
                  <span>
                    Último registro: <b>{dateWithWeekday(data.checkins[0]!.date)}</b>
                  </span>
                  {weights.length > 0 && (
                    <span>
                      Peso: <b>{num(weights[weights.length - 1]!.value)} kg</b>
                    </span>
                  )}
                  <span className="text-muted">{thisWeek ? 'O registro desta semana já foi feito.' : `Próximo registro: sábado, ${dateShort(sat)}.`}</span>
                </div>
              ) : (
                <PanelEmpty>Todo sábado: peso, medidas e fotos (nada obrigatório).</PanelEmpty>
              ),
            },
          ]}
        />
            </>
          )}
        </HomeFrame>
      </div>
    </>
  )
}

const NONE: never[] = []
/** A Saúde no formato das visualizações do app: os treinos, as consultas, as refeições e as pendências dela. */
function useHealthViewData(): CalendarData {
  const { data } = useCalendarData()
  return useMemo(() => {
    const tasks = data.tasks.filter((t) => t.area === 'saude' || t.area === 'alimentacao')
    const ids = new Set(tasks.map((t) => t.id))
    return { events: NONE, eventLogs: NONE, tasks, taskLogs: data.taskLogs.filter((l) => ids.has(l.taskId)), routine: NONE, routineLogs: NONE, habits: NONE, habitLogs: NONE, fitSessions: data.fitSessions, fitLogs: data.fitLogs, foodMeals: data.foodMeals, foodItems: data.foodItems, healthItems: data.healthItems }
  }, [data])
}

export function TodayWorkouts({ data }: { data: HealthData }) {
  const today = todayISO()
  const list = sessionsOnWeekday(data.sessions, weekdayOfISO(today))
  if (!list.length) return <PanelEmpty>Nenhum treino marcado para hoje.</PanelEmpty>
  return (
    <div className="fit-cards is-compact">
      {list.map((s) => (
        <SessionCard key={s.id} data={data} session={s} date={today} done={data.logs.filter((l) => l.date === today && l.sessionId === s.id)} compact />
      ))}
    </div>
  )
}

export function NextList({ data, max = 6 }: { data: HealthData; max?: number }) {
  const openItem = useOpenItem()
  const today = todayISO()
  const next = nextAppointments(data.items, today).slice(0, max)
  const cal = calendarAppointments(useCollection('events').data ?? [], today).slice(0, max)
  if (!next.length && !cal.length) return <PanelEmpty>Nenhuma consulta agendada.</PanelEmpty>
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label="Próximas consultas">
      {next.map((i) => {
        const spec = data.specialties.find((s) => s.key === i.specialty)
        return (
          <li key={i.id} className="pend-row" style={{ '--p': spec?.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
            <button type="button" className="pend-title flex-1 text-left" onClick={() => openItem('consulta', i.id)}>
              {spec?.icon} {i.name}
            </button>
            <span className="text-xs text-muted">
              {relativeDay(i.date!, today) ?? dateWithWeekday(i.date!)}
              {i.time ? ` ${formatHM(i.time)}` : ''}
            </span>
          </li>
        )
      })}
      {cal.map(({ event: e, date }) => (
        <li key={e.id} className="pend-row">
          <button type="button" className="pend-title flex-1 text-left" onClick={() => openItem('compromisso', e.id)}>
            {e.title}
          </button>
          <span className="text-xs text-muted">
            {relativeDay(date, today) ?? dateWithWeekday(date)}
            {e.startTime ? ` ${formatHM(e.startTime)}` : ''}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Hoje: o treino, a próxima refeição e a próxima consulta, cada um com o seu botão. */
function TodayRow({ data }: { data: HealthData }) {
  const today = todayISO()
  const openItem = useOpenItem()
  const { meals, nameOf } = useMealNames()
  const plan = sessionsOnWeekday(data.sessions, weekdayOfISO(today))
  const left = plan.filter((s) => !data.logs.some((l) => l.date === today && l.sessionId === s.id))
  const train = left[0]
  const order = Object.keys(MEAL_SLOT_LABELS)
  const meal = [...meals].filter((m) => m.day === today && !m.done).sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot))[0]
  // a próxima, venha ela de Médicos ou de um compromisso do tipo Consulta marcado no Calendário
  const doc = nextAppointments(data.items, today)[0]
  const cal = calendarAppointments(useCollection('events').data ?? [], today)[0]
  const useCal = !!cal && (!doc || `${cal.date}${cal.event.startTime ?? ''}` < `${doc.date}${doc.time ?? ''}`)
  const appt = useCal ? { id: cal.event.id, name: cal.event.title, date: cal.date, time: cal.event.startTime } : doc
  return (
    <section className="card hh-today" aria-label="Hoje na Saúde">
      <div style={{ '--c': '#6b4a9a' } as CSSProperties}>
        <span className="fin-dot" aria-hidden>
          <Dumbbell />
        </span>
        <small>Treino de hoje</small>
        <b>{train ? [train.name, train.durationMin ? `${train.durationMin} min` : null].filter(Boolean).join(', ') : plan.length ? 'Tudo feito' : 'Dia de descanso'}</b>
        {train ? (
          <Button size="sm" variant="secondary" onClick={() => startWorkout(train.id)}>
            Começar
          </Button>
        ) : (
          <Link to={'/corpo/treinos' as never} className="btn btn-secondary btn-sm">
            Ver treinos
          </Link>
        )}
      </div>
      <div style={{ '--c': '#2f7a52' } as CSSProperties}>
        <span className="fin-dot" aria-hidden>
          <Apple />
        </span>
        <small>Próxima refeição</small>
        <b>{meal ? `${MEAL_SLOT_LABELS[meal.slot]}: ${nameOf(meal)}` : 'Nada planejado'}</b>
        <Link to={'/corpo/alimentacao' as never} className="btn btn-secondary btn-sm">
          {meal ? 'Ver' : 'Planejar'}
        </Link>
      </div>
      <div style={{ '--c': '#3f659c' } as CSSProperties}>
        <span className="fin-dot" aria-hidden>
          <Stethoscope />
        </span>
        <small>Próxima consulta</small>
        <b>{appt ? `${appt.name}, ${relativeDay(appt.date!, today) ?? dateShort(appt.date!)}${appt.time ? ` ${formatHM(appt.time)}` : ''}` : 'Nenhuma marcada'}</b>
        {appt ? (
          <Button size="sm" variant="secondary" onClick={() => openItem(useCal ? 'compromisso' : 'consulta', appt.id)}>
            Abrir
          </Button>
        ) : (
          <Link to={'/pilares/saude/medicos' as never} className="btn btn-secondary btn-sm">
            Marcar
          </Link>
        )}
      </div>
    </section>
  )
}

/** Para resolver: o que falta pesquisar ou agendar, resultados para buscar e check-ups que passaram da hora, com o botão de cada um. */
function TodoList({ data }: { data: HealthData }) {
  const openItem = useOpenItem()
  const update = useUpdate('health_items')
  const today = todayISO()
  const [dlg, setDlg] = useState<{ item: HealthItem | null; draft: HealthItemDraft | null } | null>(null)
  const xs = [...data.items.filter((i) => healthGroup(i.status) === 'afazer'), ...data.items.filter((i) => i.status === 'aguardando_retorno')].sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')).slice(0, 8)
  const due = checkups(data.items, data.specialties, today).filter((c) => (c.status === 'atrasado' || c.status === 'vence_logo') && !xs.some((i) => i.specialty === c.specialty.key))
  return (
    <>
      {xs.length + due.length ? (
        <ul className="fin-lines" aria-label="Para resolver">
          {xs.map((i) => {
            const late = isOverdue(i, today)
            const waiting = i.status === 'aguardando_retorno'
            return (
              <li key={i.id} className={cn('fin-line', late && 'is-late')} style={{ '--c': waiting ? '#3f659c' : '#ab325c' } as CSSProperties}>
                <span className="fin-dot" aria-hidden>
                  {waiting ? <FileText /> : <CalendarPlus />}
                </span>
                <button type="button" className="fin-soon-main" onClick={() => openItem('consulta', i.id)}>
                  <b>{i.name}</b>
                  <small>{waiting ? 'aguardando retorno' : i.deadline ? `${late ? 'vencido' : 'até'} ${dateShort(i.deadline)}` : i.status === 'preciso_agendar' ? 'agendar' : 'pesquisar'}</small>
                </button>
                {waiting ? (
                  <Button size="sm" variant="secondary" aria-label={`Peguei: ${i.name}`} onClick={() => update.mutate({ id: i.id, patch: { status: 'realizado', date: i.date ?? today } })}>
                    Peguei
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" aria-label={`Agendar ${i.name}`} onClick={() => setDlg({ item: i, draft: null })}>
                    Agendar
                  </Button>
                )}
              </li>
            )
          })}
          {due.map((c) => (
            <li key={c.specialty.key} className="fin-line" style={{ '--c': c.specialty.color } as CSSProperties}>
              <span className="fin-dot" aria-hidden>
                {c.specialty.icon}
              </span>
              <span className="fin-soon-main">
                <b>{c.specialty.name}</b>
                <small>último foi {since(c.last!, today)}</small>
              </span>
              <Button size="sm" variant="secondary" aria-label={`Agendar ${c.specialty.name}`} onClick={() => setDlg({ item: null, draft: { specialty: c.specialty.key, kind: 'consulta', status: 'agendado', name: c.specialty.name } })}>
                Agendar
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <PanelEmpty>Nada para pesquisar, agendar ou esperar.</PanelEmpty>
      )}
      {dlg && <HealthItemDialog data={data} item={dlg.item} draft={dlg.draft} onOpenChange={(o) => !o && setDlg(null)} />}
    </>
  )
}

function SpecRows({ data }: { data: HealthData }) {
  const today = todayISO()
  const visible = data.specialties.filter((s) => !s.hidden)
  return (
    <ul className="spec-rows" aria-label="Especialidades">
      {visible.map((s) => {
        const r = specSummary(data, s.key, today)
        return (
          <li key={s.key} style={{ '--sc': s.color } as CSSProperties}>
            <span aria-hidden>{s.icon}</span>
            <b>{s.name}</b>
            <small className="text-muted">{[r.next ? `próxima ${dateShort(r.next.date!)}` : null, r.last ? `última ${since(r.last.date!, today)}` : 'nenhuma registrada', r.todo ? `${r.todo} a fazer` : null].filter(Boolean).join(' · ')}</small>
          </li>
        )
      })}
      <li>
        <Link to={'/pilares/saude/medicos' as never}>
          <Button size="sm" variant="ghost">
            Ver em Médicos
          </Button>
        </Link>
      </li>
    </ul>
  )
}
