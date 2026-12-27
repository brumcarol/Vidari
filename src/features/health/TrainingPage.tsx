import { GroupList } from '../catalog/GroupList'
import { movementOf } from '@/domain/movement/library'
import { MoveStage, MoveStill } from './MoveStage'
import { ReadyExercises } from './ReadyExercises'
import { useFitDays } from './fitDays'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, CalendarCheck, CalendarDays, CalendarRange, Check, ChevronLeft, ChevronRight, Heart, History, ListChecks, Play, Plus, TrendingUp, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Dialog, EmptyState } from '@/design-system/components'
import { enqueue } from '@/data/write-queue'
import { useRemove, useUpdate } from '@/data/hooks'
import type { FitExercise, FitLog, FitSession } from '@/domain/entities'
import { exerciseEvolution, modalityColor, num, prescription, prescriptionLabel, reorderDay, sameModality, sessionsOnWeekday, trainingStats, WEEKDAY_ABBR, WEEKDAY_LONG, weekModalities, weekStart, weeklyCounts } from '@/domain/health'
import { addDaysISO, dateShort, dateWithWeekday, todayISO, weekdayOfISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { fold } from '@/lib/search'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ToolbarRow, ToolbarTop, CountChips } from '../common/Toolbar'
import { ViewTabs } from '../common/PageViews'
import { ChartBox, LinesChart, BarsChart } from '../finance/charts'
import { useOpenFullItem, useOpenItem } from '../item/useOpenItem'
import { ExerciseDialog, SessionDialog, type SessionDraft } from './dialogs'
import { MediaView, NoDemo, useHabitFromWorkout, useHealthData, type HealthData } from './parts'
import { loadRun, startWorkout } from './runStore'
import { AddToSeriesDialog, DayChips, ExercisesPickerDialog, useSessionItems } from './series'
import { FavFilter } from '../common/FavFilter'
import { useThingViews } from '../common/useThingViews'
import { SearchBox } from '../common/SearchBox'
import { SubpageHub } from '../common/SubpageHub'
import { toneAt } from '../common/tones'
import { BlockIcon } from '../common/Blocks'
import { DayHead } from '../routine/RoutineDay'
import { useMiniBox } from '../routine/miniBox'
import { WeekPlanner } from '../routine/WeekPlanner'
import { useFitWeek } from '../routine/weekSources'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'
const TABS = [
  { id: 'resumo', label: 'Resumo', icon: ListChecks },
  { id: 'evolucao', label: 'Evolução', icon: TrendingUp },
] as const
type Tab = (typeof TABS)[number]['id']

/** A cor de cada treino: a que ela escolheu ou uma por ordem, para dois treinos da mesma modalidade não ficarem iguais. */
const colorOf = (data: HealthData, s: FitSession) => s.color ?? toneAt(Math.max(0, data.sessions.findIndex((x) => x.id === s.id)))

/** Treinos (23/12): a principal, com o treino de hoje, a semana e a evolução. O resto fica nas subpáginas. */
export function TrainingPage() {
  const page = pageByKey('saude-treinos')!
  const data = useHealthData()
  const [tab, setTab] = useState<Tab>('resumo')
  const active = data.sessions.filter((s) => !s.archived)
  const inWeek = active.reduce((n, s) => n + s.weekdays.length, 0)
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <SubpageHub
          parent="saude-treinos"
          label="Partes de Treinos"
          info={{ 'treinos-rotina': `${inWeek} ${inWeek === 1 ? 'treino' : 'treinos'} na semana`, 'treinos-catalogo': `${active.length} ${active.length === 1 ? 'treino' : 'treinos'}`, 'treinos-exercicios': `${data.exercises.length} ${data.exercises.length === 1 ? 'exercício' : 'exercícios'}` }}
        />
        <ToolbarTop tabs={<ViewTabs label="Treinos" options={TABS as never} enabled={TABS.map((t) => t.id)} value={tab} onChange={setTab} />} />
        {tab === 'resumo' ? (
          <>
            <TodayTab data={data} />
            <div className="tr-two">
              <WeekRings data={data} />
              <LoadGlance data={data} />
            </div>
          </>
        ) : (
          <>
            <TrainingEvolution data={data} />
            <HistoryTab data={data} />
          </>
        )}
      </div>
    </>
  )
}

/** A semana em bolinhas: cheias quando fez, claras quando ainda falta. */
function WeekRings({ data }: { data: HealthData }) {
  const today = todayISO()
  const ws = weekStart(today)
  const st = trainingStats(data.sessions, data.logs, ws, addDaysISO(ws, 6))
  return (
    <section className="tr-card" aria-label="Esta semana">
      <header>
        <BlockIcon icon={CalendarDays} color="#3f6799" />
        <h2>Esta semana</h2>
        <small>
          {st.done} de {st.planned} feitos
        </small>
      </header>
      <ol className="tr-rings">
        {WEEKDAY_ABBR.map((d, wd) => {
          const iso = addDaysISO(ws, wd)
          const plan = sessionsOnWeekday(data.sessions, wd)
          const logs = data.logs.filter((l) => l.date === iso)
          const first = plan[0] ?? data.sessions.find((s) => s.id === logs[0]?.sessionId)
          return (
            <li key={d}>
              <i className={cn(logs.length > 0 && 'is-done', iso === today && 'is-today', !plan.length && !logs.length && 'is-off')} style={{ '--m': first ? colorOf(data, first) : 'var(--v-brand)' } as CSSProperties} title={plan.map((s) => s.name).join(', ') || 'descanso'}>
                {logs.length > 0 && <Check aria-label="feito" />}
              </i>
              <small>{d}</small>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** As últimas cargas do exercício mais registrado, em barras. */
function LoadGlance({ data }: { data: HealthData }) {
  const count = new Map<string, number>()
  for (const l of data.logs) for (const e of l.entries) if (e.sets.some((x) => x.load)) count.set(e.exerciseId, (count.get(e.exerciseId) ?? 0) + 1)
  const id = [...count].sort((a, b) => b[1] - a[1])[0]?.[0]
  const pts = id ? exerciseEvolution(data.logs, id).filter((p) => p.load !== null).slice(-7) : []
  const max = Math.max(1, ...pts.map((p) => p.load ?? 0))
  const name = data.exercises.find((e) => e.id === id)?.name
  return (
    <section className="tr-card" aria-label="Sua evolução">
      <header>
        <BlockIcon icon={TrendingUp} color="#2f7a55" />
        <h2>Sua evolução</h2>
        {name && <small>{name}, maior carga</small>}
      </header>
      {pts.length ? (
        <ol className="tr-bars">
          {pts.map((p) => (
            <li key={p.date} title={dateShort(p.date)}>
              <i style={{ height: `${Math.max(22, ((p.load ?? 0) / max) * 100)}%` }}>{num(p.load ?? 0)}</i>
            </li>
          ))}
        </ol>
      ) : (
        <p className="m-0 text-sm text-muted">Quando você anotar a carga em “Iniciar treino”, ela aparece aqui.</p>
      )}
    </section>
  )
}

const R_TABS = [
  { id: 'semana', label: 'Semana', icon: CalendarRange },
  { id: 'hoje', label: 'Hoje', icon: ListChecks },
  { id: 'mes', label: 'Mês', icon: CalendarDays },
] as const

/** Treinos › Rotina: o treino de cada dia. */
export function TrainingRoutinePage() {
  const data = useHealthData()
  const openFull = useOpenFullItem()
  const [tab, setTab] = useState<(typeof R_TABS)[number]['id']>('semana')
  const [draft, setDraft] = useState<SessionDraft | null>(null)
  return (
    <>
      <PageHeader page={pageByKey('treinos-rotina')!} />
      <div className={WRAP}>
        <ToolbarTop tabs={<ViewTabs label="Rotina de treinos" options={R_TABS as never} enabled={R_TABS.map((t) => t.id)} value={tab} onChange={setTab} />}>
          <Link to={'/corpo/treinos/montar-a-rotina' as never} className="btn btn-primary btn-sm">
            <CalendarCheck aria-hidden /> Montar a rotina
          </Link>
        </ToolbarTop>
        {tab === 'semana' && <WeekTab data={data} onNew={setDraft} />}
        {tab === 'hoje' && <TodayTab data={data} head />}
        {tab === 'mes' && <MonthTab data={data} />}
      </div>
      {draft && <SessionDialog data={data} session={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} onCreated={(id) => openFull('treino', id)} />}
    </>
  )
}

/** Treinos › Catálogo de treinos: cada treino montado com os exercícios do outro catálogo. */
export function WorkoutCatalogPage() {
  const data = useHealthData()
  const openFull = useOpenFullItem()
  const [draft, setDraft] = useState<SessionDraft | null>(null)
  return (
    <>
      <PageHeader page={pageByKey('treinos-catalogo')!} />
      <div className={WRAP}>
        <SeriesTab data={data} onNew={setDraft} />
      </div>
      {draft && <SessionDialog data={data} session={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} onCreated={(id) => openFull('treino', id)} />}
    </>
  )
}

/** Treinos › Catálogo de exercícios. */
export function ExerciseCatalogPage() {
  const data = useHealthData()
  const [draft, setDraft] = useState<{ modality?: string | null } | null>(null)
  return (
    <>
      <PageHeader page={pageByKey('treinos-exercicios')!} />
      <div className={WRAP}>
        <ExercisesTab data={data} onNew={(m) => setDraft({ modality: m })} />
      </div>
      {draft && <ExerciseDialog exercise={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} />}
    </>
  )
}

/** Treinos › Montar a rotina: o mesmo desenho do Calendário, da Casa e da Beleza. */
export function TrainingPlanPage() {
  const data = useHealthData()
  const week = useFitWeek('var(--v-brand)')
  const fit = { ...week, items: week.items.map((it) => ({ ...it, color: it.color ?? toneAt(Math.max(0, data.sessions.findIndex((s) => s.id === it.id))) })) }
  const minis = useMiniBox('saude')
  return (
    <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36 tablet:pt-7">
      <WeekPlanner sources={[fit, minis]} byItem head={<PageHeader page={pageByKey('treinos-montar')!} bare />} />
    </div>
  )
}

/* ---------- Um treino em cartão (usado na Saúde) ---------- */

export function SessionCard({ data, session, date, done, actions, compact }: { data: HealthData; session: FitSession; date?: string; done?: FitLog[]; actions?: React.ReactNode; compact?: boolean }) {
  const openItem = useOpenItem()
  const color = session.color ?? modalityColor(session.modality)
  const thumbs = session.items
    .map((it) => data.exercises.find((e) => e.id === it.exerciseId))
    .filter((e): e is FitExercise => !!e)
  const isDone = !!done?.length
  return (
    <article className={cn('fit-card', isDone && 'is-done', compact && 'is-compact')} style={{ '--m': color } as CSSProperties}>
      <button type="button" className="fit-card-main" onClick={() => openItem('treino', session.id)}>
        <span className="fit-card-mod">{[session.modality, session.focus].filter(Boolean).join(' · ') || 'Treino'}</span>
        <b className="fit-card-name">{session.name}</b>
        <small className="text-muted">
          {[session.items.length ? `${session.items.length} ${session.items.length === 1 ? 'exercício' : 'exercícios'}` : 'sem exercícios', session.period, session.time, session.durationMin ? `${session.durationMin} min` : null].filter(Boolean).join(' · ')}
        </small>
        {!compact && thumbs.length > 0 && (
          <span className="fit-card-thumbs" aria-hidden>
            {thumbs.slice(0, 5).map((e) => (e.media[0] ? <MediaView key={e.id} media={e.media[0]} className="fit-mini" /> : movementOf(e) ? <MoveStill key={e.id} m={movementOf(e)!} className="fit-mini" /> : <span key={e.id} className="fit-mini fit-mini-empty" title={e.name} />))}
          </span>
        )}
        {isDone && <span className="fit-card-done">✓ feito {done!.length > 1 ? `${done!.length}×` : ''}</span>}
      </button>
      <div className="fit-card-acts">
        {actions}
        <Button size="sm" onClick={() => startWorkout(session.id, date)} aria-label={`Iniciar treino: ${session.name}`}>
          <Play /> {loadRun()?.sessionId === session.id ? 'Continuar' : 'Iniciar'}
        </Button>
      </div>
    </article>
  )
}

/* ---------- Hoje ---------- */

function TodayTab({ data, head }: { data: HealthData; /** com o alto do dia, igual às outras rotinas */ head?: boolean }) {
  const now = todayISO()
  const [date, setDate] = useState(now)
  const today = head ? date : now
  const wd = weekdayOfISO(today)
  const list = sessionsOnWeekday(data.sessions, wd)
  const logs = data.logs.filter((l) => l.date === today)
  const extra = logs.filter((l) => !list.some((s) => s.id === l.sessionId))
  const running = loadRun()
  const runningSession = running ? data.sessions.find((s) => s.id === running.sessionId) : null
  return (
    <section className="flex flex-col gap-3" aria-label="Treinos de hoje">
      {head && (
        <DayHead date={date} today={now} done={list.filter((s) => logs.some((l) => l.sessionId === s.id)).length} total={list.length} onDate={setDate} has={(iso) => sessionsOnWeekday(data.sessions, weekdayOfISO(iso)).length > 0}>
          {list.length ? list.map((s) => s.name).join(', ') : 'sem treino neste dia'}
        </DayHead>
      )}
      {runningSession && (
        <div className="fit-resume" role="status">
          <span>
            Treino em andamento: <b>{runningSession.name}</b>
          </span>
          <Button size="sm" onClick={() => startWorkout(runningSession.id, running!.date)}>
            <Play /> Continuar
          </Button>
        </div>
      )}
      {list.length ? (
        list.map((s) => <TodayCard key={s.id} data={data} session={s} done={logs.some((l) => l.sessionId === s.id)} date={today} />)
      ) : (
        <div className="tr-card">
          <EmptyState title={today === now ? 'Nenhum treino marcado para hoje' : 'Nenhum treino neste dia'}>
            {WEEKDAY_LONG[wd]}, {dateShort(today)}. Em Montar a rotina você escolhe o treino de cada dia.
          </EmptyState>
        </div>
      )}
      {extra.length > 0 && (
        <p className="m-0 text-sm text-muted">
          {today === now ? 'Também feito hoje' : 'Também feito'}: {extra.map((l) => l.sessionName).join(', ')}
        </p>
      )}
    </section>
  )
}

/** O treino de hoje: à esquerda o nome e o Iniciar; à direita os exercícios na ordem. */
function TodayCard({ data, session: s, done, date }: { data: HealthData; session: FitSession; done: boolean; date: string }) {
  const isToday = date === todayISO()
  const openItem = useOpenItem()
  return (
    <article className="tr-today" style={{ '--m': colorOf(data, s) } as CSSProperties} aria-label={s.name}>
      <div>
        <small>{isToday ? (done ? 'Feito hoje' : 'Treino de hoje') : done ? 'Feito' : 'Treino do dia'}</small>
        <button type="button" className="tr-today-name" onClick={() => openItem('treino', s.id)}>
          {s.name}
        </button>
        <p>{[s.items.length ? `${s.items.length} ${s.items.length === 1 ? 'exercício' : 'exercícios'}` : 'sem exercícios ainda', s.period, s.time, s.durationMin ? `${s.durationMin} min` : null].filter(Boolean).join(' · ')}</p>
        {isToday && (
          <button type="button" className="tr-today-go" onClick={() => startWorkout(s.id, todayISO())} aria-label={`Iniciar treino: ${s.name}`}>
            <Play aria-hidden /> {loadRun()?.sessionId === s.id ? 'Continuar' : done ? 'Fazer de novo' : 'Iniciar treino'}
          </button>
        )}
      </div>
      {s.items.length > 0 && (
        <ol>
          {s.items.slice(0, 6).map((it, i) => {
            const e = data.exercises.find((x) => x.id === it.exerciseId)
            return (
              <li key={it.id}>
                <i aria-hidden>{i + 1}</i>
                {e?.media[0] ? <MediaView media={e.media[0]} className="fit-mini" /> : e && movementOf(e) ? <MoveStill m={movementOf(e)!} className="fit-mini" /> : null}
                <b>{e?.name ?? 'Exercício'}</b>
                {e && <small>{prescriptionLabel(prescription(it, e))}</small>}
              </li>
            )
          })}
          {s.items.length > 6 && <li className="is-more">e mais {s.items.length - 6}</li>}
        </ol>
      )}
    </article>
  )
}

/* ---------- Semana: uma coluna por dia ---------- */

function WeekTab({ data, onNew }: { data: HealthData; onNew: (d: SessionDraft) => void }) {
  const today = todayISO()
  const ws = weekStart(today)
  const setDays = useFitDays()
  const openItem = useOpenItem()
  const [pick, setPick] = useState<{ wd: number; modality: string } | null>(null)
  const logsOf = (iso: string, id: string) => data.logs.filter((l) => l.date === iso && l.sessionId === id)
  const move = (wd: number, list: FitSession[], id: string, to: number) => {
    const now = nowISO()
    for (const { id: sid, order } of reorderDay(list, id, to)) {
      const s = data.sessions.find((x) => x.id === sid)!
      enqueue('fit_sessions', 'update', sid, { planOrder: { ...s.planOrder, [String(wd)]: order }, updatedAt: now })
    }
  }
  const removeFromDay = (s: FitSession, wd: number) => setDays(s, s.weekdays.filter((d) => d !== wd))
  return (
    <section className="flex flex-col gap-3" aria-label="Plano da semana">
      <div className="tr-week">
        {WEEKDAY_LONG.map((label, wd) => {
          const iso = addDaysISO(ws, wd)
          const all = sessionsOnWeekday(data.sessions, wd)
          return (
            <section key={wd} className={cn('tr-day', iso === today && 'is-today')} aria-label={label}>
              <header>
                <h2>{WEEKDAY_ABBR[wd]}</h2>
                <small>{dateShort(iso)}</small>
              </header>
              <div className="tr-day-list">
                {all.map((s, i) => (
                  <div key={s.id} className="tr-block" style={{ '--m': colorOf(data, s) } as CSSProperties}>
                    <button type="button" className="tr-block-main" onClick={() => openItem('treino', s.id)}>
                      <b>{s.name}</b>
                      <small>{[logsOf(iso, s.id).length ? '✓ feito' : null, s.durationMin ? `${s.durationMin} min` : `${s.items.length} exerc.`].filter(Boolean).join(' · ')}</small>
                    </button>
                    <span className="tr-block-acts">
                      <button type="button" aria-label={`Iniciar ${s.name}`} title="Iniciar" onClick={() => startWorkout(s.id, iso <= today ? iso : today)}>
                        <Play />
                      </button>
                      {all.length > 1 && (
                        <>
                          <button type="button" aria-label={`Subir ${s.name} em ${label}`} disabled={i === 0} onClick={() => move(wd, all, s.id, i - 1)}>
                            <ArrowUp />
                          </button>
                          <button type="button" aria-label={`Descer ${s.name} em ${label}`} disabled={i === all.length - 1} onClick={() => move(wd, all, s.id, i + 1)}>
                            <ArrowDown />
                          </button>
                        </>
                      )}
                      <button type="button" aria-label={`Tirar ${s.name} de ${label}`} title="Tirar deste dia" onClick={() => removeFromDay(s, wd)}>
                        <X />
                      </button>
                    </span>
                  </div>
                ))}
                {!all.length && <small className="tr-rest">descanso</small>}
                <button type="button" className="tr-add" aria-label={`Pôr um treino em ${label}`} onClick={() => setPick({ wd, modality: '' })}>
                  + pôr aqui
                </button>
              </div>
            </section>
          )
        })}
      </div>
      <DayPickDialog data={data} pick={pick} onClose={() => setPick(null)} onNew={(d) => { setPick(null); onNew(d) }} />
    </section>
  )
}

/** O mês: os treinos do plano em cada dia; os feitos ficam cheios. */
function MonthTab({ data }: { data: HealthData }) {
  const openItem = useOpenItem()
  const today = todayISO()
  const [ym, setYm] = useState(today.slice(0, 7))
  const first = `${ym}-01`
  const from = addDaysISO(first, -weekdayOfISO(first))
  const last = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).toISOString().slice(0, 10)
  const n = Math.ceil((weekdayOfISO(first) + Number(last.slice(8))) / 7) * 7
  const go = (d: number) => setYm(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + d, 1)).toISOString().slice(0, 7))
  return (
    <section className="tr-card" aria-label="Treinos do mês">
      <header>
        <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={() => go(-1)}>
          <ChevronLeft aria-hidden />
        </button>
        <h2>{new Date(`${first}T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase())}</h2>
        <button type="button" className="icon-btn mr-auto" aria-label="Próximo mês" onClick={() => go(1)}>
          <ChevronRight aria-hidden />
        </button>
      </header>
      <div className="tr-month">
        {WEEKDAY_ABBR.map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: n }, (_, i) => {
          const iso = addDaysISO(from, i)
          const logs = data.logs.filter((l) => l.date === iso)
          const plan = iso >= today ? sessionsOnWeekday(data.sessions, weekdayOfISO(iso)).filter((s) => !logs.some((l) => l.sessionId === s.id)) : []
          return (
            <div key={iso} className={cn(iso.slice(0, 7) !== ym && 'is-out', iso === today && 'is-today')}>
              <b>{Number(iso.slice(8))}</b>
              {logs.map((l) => {
                const s = data.sessions.find((x) => x.id === l.sessionId)
                return (
                  <button key={l.id} type="button" className="is-done" disabled={!s} style={{ '--m': s ? colorOf(data, s) : modalityColor(l.modality) } as CSSProperties} onClick={() => s && openItem('treino', s.id)}>
                    ✓ {l.sessionName}
                  </button>
                )
              })}
              {plan.map((s) => (
                <button key={s.id} type="button" style={{ '--m': colorOf(data, s) } as CSSProperties} onClick={() => openItem('treino', s.id)}>
                  {s.name}
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** Escolher o treino de um dia (o mesmo treino pode estar em vários dias). */
function DayPickDialog({ data, pick, onClose, onNew }: { data: HealthData; pick: { wd: number; modality: string } | null; onClose: () => void; onNew: (d: SessionDraft) => void }) {
  const setDays = useFitDays()
  const [modality, setModality] = useState('')
  const mods = weekModalities(data.sessions)
  const m = pick?.modality || modality
  const list = data.sessions.filter((s) => !s.archived && (!m || sameModality(s.modality, m)))
  const toggle = (s: FitSession) => {
    if (!pick) return
    const on = s.weekdays.includes(pick.wd)
    setDays(s, on ? s.weekdays.filter((d) => d !== pick.wd) : [...s.weekdays, pick.wd])
  }
  return (
    <Dialog open={!!pick} onOpenChange={(o) => !o && (onClose(), setModality(''))} title={pick ? `${WEEKDAY_LONG[pick.wd]}${m ? ` · ${m}` : ''}` : ''} eyebrow="Escolher o treino do dia">
      {pick && (
        <div className="flex flex-col gap-3">
          {!pick.modality && (
            <CountChips label="Modalidade" value={modality} options={[{ value: '', label: 'Todas' }, ...mods.map((x) => ({ value: x, label: x, color: modalityColor(x) }))]} onChange={setModality} />
          )}
          {list.length ? (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {list.map((s) => {
                const on = s.weekdays.includes(pick.wd)
                return (
                  <li key={s.id}>
                    <button type="button" className={cn('fit-pick-row', on && 'is-on')} aria-pressed={on} style={{ '--m': modalityColor(s.modality) } as CSSProperties} onClick={() => toggle(s)}>
                      <span className="fit-pick-check" aria-hidden>
                        {on ? '✓' : ''}
                      </span>
                      <span className="min-w-0 flex-1 text-left">
                        <b className="block">{s.name}</b>
                        <small className="text-muted">
                          {[s.modality, s.focus, `${s.items.length} exerc.`, s.weekdays.length ? s.weekdays.map((d) => WEEKDAY_ABBR[d]).join(', ') : 'sem dia'].filter(Boolean).join(' · ')}
                        </small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">Nenhum treino {m ? `de ${m.toLowerCase()} ` : ''}ainda.</p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => onNew({ modality: m || null, weekday: pick.wd })}>
              <Plus /> Novo treino {m ? `de ${m.toLowerCase()}` : ''} para {WEEKDAY_LONG[pick.wd]!.toLowerCase()}
            </Button>
            <Button onClick={onClose}>Pronto</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

/* ---------- Catálogo de treinos ---------- */

function SeriesTab({ data, onNew }: { data: HealthData; onNew: (d: SessionDraft) => void }) {
  const [showArchived, setShowArchived] = useState(false)
  const [mod, setMod] = useState('')
  const [picking, setPicking] = useState<FitSession | null>(null)
  const update = useUpdate('fit_sessions')
  const openItem = useOpenItem()
  const v = useThingViews('treinos-catalogo', 'Catálogo de treinos', 'cada treino num cartão, com os exercícios e os dias')
  const [q, setQ] = useState('')
  const pool = data.sessions.filter((s) => s.archived === showArchived)
  const mods = weekModalities(data.sessions).filter((m) => pool.some((s) => sameModality(s.modality, m)))
  const exNames = (s: FitSession) => s.items.map((it) => data.exercises.find((e) => e.id === it.exerciseId)?.name).filter((x): x is string => !!x)
  const list = pool.filter((s) => (!mod || sameModality(s.modality, mod)) && (!q.trim() || fold(`${s.name} ${s.modality ?? ''} ${s.focus ?? ''} ${exNames(s).join(' ')}`).includes(fold(q.trim()))))
  const archived = data.sessions.filter((s) => s.archived).length
  const pickingNow = picking ? data.sessions.find((s) => s.id === picking.id) : undefined
  const items = useSessionItems(pickingNow)
  return (
    <section className="flex flex-col gap-4" aria-label="Catálogo de treinos">
      <ToolbarTop tabs={v.tabs}>
        <SearchBox className="tb-search" label="Buscar treino" value={q} onChange={setQ} />
        {v.menu}
        <Button size="sm" onClick={() => onNew({ modality: mod || null })}>
          <Plus /> Treino
        </Button>
      </ToolbarTop>
      <ToolbarRow label="Filtros dos treinos">
        <CountChips label="Modalidade" value={mod} options={[{ value: '', label: 'Todos', n: pool.length }, ...mods.map((m) => ({ value: m, label: m, n: pool.filter((s) => sameModality(s.modality, m)).length }))]} onChange={setMod} />
        {(archived > 0 || showArchived) && (
          <button type="button" className="chip" aria-pressed={showArchived} onClick={() => setShowArchived(!showArchived)}>
            Arquivados {archived}
          </button>
        )}
      </ToolbarRow>
      {list.length && v.view !== 'cards' ? (
        v.body(
          list.map((s) => ({
            key: s.id,
            title: s.name,
            color: colorOf(data, s),
            status: s.modality ? { label: s.modality, color: colorOf(data, s) } : null,
            facts: [{ label: 'Foco', value: s.focus ?? '—' }, { label: 'Tempo', value: s.durationMin ? `${s.durationMin} min` : '—' }, { label: 'Exercícios', value: String(s.items.length) }],
            note: exNames(s).join(', ') || null,
            group: { key: s.modality ?? '', label: s.modality ?? 'Sem modalidade', color: modalityColor(s.modality) },
            onOpen: () => openItem('treino', s.id),
          })),
        )
      ) : list.length ? (
        <div className="tr-cat">
          {list.map((s) => (
            <SeriesCard key={s.id} data={data} session={s} onAdd={() => setPicking(s)} />
          ))}
        </div>
      ) : (
        <div className="tr-card">
          <EmptyState title={q.trim() || mod ? 'Nenhum treino com esses filtros' : showArchived ? 'Nenhum treino arquivado' : 'Nenhum treino ainda'}>Crie um treino e escolha os exercícios dele no Catálogo de exercícios. Depois é só pôr na rotina.</EmptyState>
        </div>
      )}
      {showArchived && list.length > 0 && (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => list.forEach((s) => update.mutate({ id: s.id, patch: { archived: false } }))}>
          Desarquivar todos
        </Button>
      )}
      <ExercisesPickerDialog data={data} open={!!pickingNow} title={pickingNow?.name ?? ''} modality={pickingNow?.modality} already={pickingNow?.items.map((it) => it.exerciseId) ?? []} onAdd={items.add} onClose={() => setPicking(null)} />
    </section>
  )
}

function SeriesCard({ data, session: s, onAdd }: { data: HealthData; session: FitSession; onAdd: () => void }) {
  const openItem = useOpenItem()
  const exs = s.items.map((it) => data.exercises.find((e) => e.id === it.exerciseId)).filter((e): e is FitExercise => !!e)
  return (
    <article className="tr-w" style={{ '--m': colorOf(data, s) } as CSSProperties}>
      <button type="button" className="tr-w-top" onClick={() => openItem('treino', s.id)}>
        <small>{[s.modality, s.focus, s.durationMin ? `${s.durationMin} min` : null].filter(Boolean).join(' · ') || 'Treino'}</small>
        <b>{s.name}</b>
      </button>
      {exs.length ? (
        <ol>
          {exs.slice(0, 5).map((e, i) => (
            <li key={i}>
              <i aria-hidden>{i + 1}</i>
              <span>{e.name}</span>
            </li>
          ))}
          {exs.length > 5 && <li className="is-more">e mais {exs.length - 5}</li>}
        </ol>
      ) : (
        <p>Escolha os exercícios deste treino.</p>
      )}
      <DayChips session={s} color={colorOf(data, s)} />
      <div className="tr-w-acts">
        <Button size="sm" variant="secondary" onClick={onAdd} aria-label={`Adicionar exercícios em ${s.name}`}>
          <Plus /> Exercícios
        </Button>
        <Button size="sm" onClick={() => startWorkout(s.id)} aria-label={`Iniciar treino: ${s.name}`}>
          <Play /> {loadRun()?.sessionId === s.id ? 'Continuar' : 'Iniciar'}
        </Button>
      </div>
    </article>
  )
}

/* ---------- Exercícios (biblioteca) ---------- */

function ExercisesTab({ data, onNew }: { data: HealthData; onNew: (modality: string | null) => void }) {
  const openItem = useOpenItem()
  const update = useUpdate('fit_exercises')
  const [q, setQ] = useState('')
  const [mod, setMod] = useState('')
  const [region, setRegion] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const v = useThingViews('treinos-exercicios', 'Catálogo de exercícios', 'cada exercício num cartão, com a demonstração')
  const [put, setPut] = useState<FitExercise | null>(null)
  const mods = [...new Set(data.exercises.map((e) => e.modality?.trim()).filter((x): x is string => !!x))]
  const regions = [...new Set(data.exercises.filter((e) => !mod || sameModality(e.modality, mod)).map((e) => e.region?.trim()).filter((x): x is string => !!x))].sort()
  const fq = fold(q.trim())
  const list = data.exercises.filter((e) => (!mod || sameModality(e.modality, mod)) && (!region || fold(e.region ?? '') === fold(region)) && (!onlyFav || e.favorite) && (!fq || fold(`${e.name} ${e.region ?? ''} ${e.description ?? ''} ${e.objective ?? ''}`).includes(fq)))
  const noDemo = data.exercises.filter((e) => !e.media.length && !movementOf(e)).length
  const usedIn = (id: string) => data.sessions.filter((s) => s.items.some((it) => it.exerciseId === id)).length
  return (
    <section className="flex flex-col gap-3" aria-label="Catálogo de exercícios">
      <ToolbarTop tabs={v.tabs}>
        <SearchBox className="tb-search" label="Buscar exercício" value={q} onChange={setQ} />
        {v.menu}
        <Button size="sm" onClick={() => onNew(mod || null)}>
          <Plus /> Exercício
        </Button>
      </ToolbarTop>
      <ToolbarRow label="Filtros dos exercícios">
        <CountChips label="Modalidade" value={mod} options={[{ value: '', label: 'Todas', n: data.exercises.length }, ...mods.map((m) => ({ value: m, label: m, n: data.exercises.filter((e) => sameModality(e.modality, m)).length, color: modalityColor(m) }))]} onChange={(v) => { setMod(v); setRegion('') }} />
      </ToolbarRow>
      <div className="flex flex-wrap items-center gap-2">
        {regions.length > 0 && (
          <label className={cn('filter-pill', region && 'is-on')}>
            <span className="filter-pill-label">Foco:</span>
            <select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Foco">
              <option value="">todos</option>
              {regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
        )}
        <FavFilter on={onlyFav} onChange={setOnlyFav} />
        {noDemo > 0 && <small className="text-muted">{noDemo} sem demonstração</small>}
      </div>
      {list.length && v.view !== 'cards' ? (
        v.body(
          list.map((e) => ({
            key: e.id,
            title: e.name,
            color: modalityColor(e.modality),
            image: e.media.find((m) => m.type !== 'video')?.ref ?? null,
            status: e.region ? { label: e.region, color: modalityColor(e.modality) } : null,
            facts: [{ label: 'Modalidade', value: e.modality ?? '—' }, { label: 'Prescrição', value: prescriptionLabel(prescription({ id: 'x', exerciseId: e.id }, e)) || '—' }, { label: 'Treinos', value: String(usedIn(e.id)) }],
            note: e.description ?? null,
            group: { key: e.modality ?? '', label: e.modality ?? 'Sem modalidade', color: modalityColor(e.modality) },
            onOpen: () => openItem('exercicio', e.id),
          })),
        )
      ) : list.length ? (
        <GroupList id="treinos-exercicios" items={list} name={(e) => e.name} rowKey={(e) => e.id} count={['exercício', 'exercícios']} facts={[{ label: 'Modalidade', of: (e) => e.modality }, { label: 'Foco', of: (e) => e.region }, { label: 'Treinos', of: (e) => usedIn(e.id) }]}>
        {(rows) => (
        <div className="fit-ex-grid">
          {rows.map((e) => (
            <article key={e.id} className="fit-ex" style={{ '--m': modalityColor(e.modality) } as CSSProperties}>
              {!e.media[0] && movementOf(e) && <MoveStage m={movementOf(e)!} caption={false} />}
              <button type="button" className="fit-ex-main" onClick={() => openItem('exercicio', e.id)}>
                {e.media[0] ? <MediaView media={e.media[0]} className="fit-ex-media" /> : !movementOf(e) && <NoDemo compact className="fit-ex-media" />}
                <span className="fit-ex-text">
                  <b>{e.name}</b>
                  <small>{[e.modality, e.region].filter(Boolean).join(' · ') || 'sem modalidade'}</small>
                  <small className="text-muted">{[prescriptionLabel(prescription({ id: 'x', exerciseId: e.id }, e)), usedIn(e.id) ? `em ${usedIn(e.id)} ${usedIn(e.id) === 1 ? 'treino' : 'treinos'}` : null].filter(Boolean).join(' · ')}</small>
                </span>
              </button>
              <button type="button" className="tr-put" onClick={() => setPut(e)}>
                + pôr num treino
              </button>
              <button type="button" className={cn('fit-fav', e.favorite && 'is-on')} aria-pressed={e.favorite} aria-label={e.favorite ? `Tirar ${e.name} dos favoritos` : `Favoritar ${e.name}`} onClick={() => update.mutate({ id: e.id, patch: { favorite: !e.favorite } })}>
                <Heart className="h-4 w-4" />
              </button>
            </article>
          ))}
        </div>
        )}
        </GroupList>
      ) : (
        <EmptyState title={data.exercises.length ? 'Nenhum exercício com esses filtros' : 'O seu catálogo de exercícios está vazio'}>
          Cada exercício tem a demonstração (GIF, vídeo ou foto seus), a posição inicial, o passo a passo e os cuidados. Ele é reaproveitado em quantos treinos você quiser.
        </EmptyState>
      )}
      <ReadyExercises mine={data.exercises} />
      {put && <AddToSeriesDialog data={data} exercise={put} open onClose={() => setPut(null)} />}
    </section>
  )
}

/* ---------- Histórico ---------- */

function HistoryTab({ data }: { data: HealthData }) {
  const remove = useRemove('fit_logs')
  const habit = useHabitFromWorkout()
  const [open, setOpen] = useState<string | null>(null)
  const [mod, setMod] = useState('')
  const mods = [...new Set(data.logs.map((l) => l.modality?.trim()).filter((x): x is string => !!x))]
  const list = data.logs.filter((l) => !mod || sameModality(l.modality, mod))
  const byMonth = useMemo(() => {
    const m = new Map<string, FitLog[]>()
    for (const l of list) m.set(l.date.slice(0, 7), [...(m.get(l.date.slice(0, 7)) ?? []), l])
    return [...m]
  }, [list])
  return (
    <section className="flex flex-col gap-3" aria-label="Histórico de treinos">
      <h2 className="fit-h2 mt-4 text-[1.35rem]">
        <History aria-hidden /> Histórico
      </h2>
      {!data.logs.length && <EmptyState title="Nenhum treino feito ainda">Quando você termina um treino em “Iniciar” (ou marca o check na Rotina do dia), ele aparece aqui com as séries, cargas e repetições que você fez.</EmptyState>}
      {mods.length > 1 && <CountChips label="Modalidade" value={mod} options={[{ value: '', label: 'Todas', n: data.logs.length }, ...mods.map((m) => ({ value: m, label: m, n: data.logs.filter((l) => sameModality(l.modality, m)).length, color: modalityColor(m) }))]} onChange={setMod} />}
      {byMonth.map(([month, logs]) => (
        <div key={month} className="flex flex-col gap-1.5">
          <h3 className="fit-h2 normal-case">{new Date(`${month}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase())}</h3>
          <ul className="fit-history">
            {logs.map((l) => (
              <li key={l.id} style={{ '--m': modalityColor(l.modality) } as CSSProperties}>
                <button type="button" className="fit-history-row" aria-expanded={open === l.id} onClick={() => setOpen(open === l.id ? null : l.id)}>
                  <b>{l.sessionName || 'Treino'}</b>
                  <span className="text-muted">
                    {[dateWithWeekday(l.date), l.seconds ? `${Math.round(l.seconds / 60)} min` : null, `${l.entries.filter((e) => e.done).length}/${l.entries.length} exerc.`, l.status === 'parcial' ? 'parcial' : null, l.feeling].filter(Boolean).join(' · ')}
                  </span>
                </button>
                {open === l.id && (
                  <div className="fit-history-body">
                    <ul>
                      {l.entries.map((e, i) => (
                        <li key={i} className={cn(!e.done && 'text-muted')}>
                          <b>{e.name}</b>: {e.sets.length ? e.sets.map((s) => [s.reps, s.load].filter(Boolean).join(' × ') || '✓').join(' · ') : e.skipped ? 'pulado' : 'não feito'}
                          {e.notes ? <em> — {e.notes}</em> : null}
                        </li>
                      ))}
                    </ul>
                    {l.difficulties && (
                      <p className="m-0">
                        <b>Dificuldades:</b> {l.difficulties}
                      </p>
                    )}
                    {l.notes && (
                      <p className="m-0">
                        <b>Observações:</b> {l.notes}
                      </p>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="self-start"
                      onClick={() => {
                        habit.onRemoved(l, data.sessions, data.logs)
                        remove.mutate(l, 'Treino excluído do histórico')
                      }}
                    >
                      Excluir do histórico
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

/* ---------- Evolução (também usada no Progresso) ---------- */

const PERIODS_EVO = [
  { value: '4', label: '4 semanas' },
  { value: '12', label: '12 semanas' },
  { value: '26', label: '6 meses' },
  { value: '52', label: '1 ano' },
] as const

export function TrainingEvolution({ data }: { data: HealthData }) {
  const today = todayISO()
  const [weeks, setWeeks] = useState('12')
  const [mod, setMod] = useState('')
  const n = Number(weeks)
  const from = addDaysISO(weekStart(today), -7 * (n - 1))
  const st = trainingStats(data.sessions, data.logs, from, today, mod || null)
  const counts = weeklyCounts(data.logs.filter((l) => !mod || sameModality(l.modality, mod)), today, n)
  const mods = weekModalities(data.sessions).filter((m) => data.logs.some((l) => sameModality(l.modality, m)) || data.sessions.some((s) => sameModality(s.modality, m)))
  // exercícios que já têm séries registradas
  const exIds = [...new Set(data.logs.flatMap((l) => l.entries.filter((e) => e.sets.length).map((e) => e.exerciseId)))]
  const [exId, setExId] = useState('')
  const curEx = exId || exIds[0] || ''
  const evo = curEx ? exerciseEvolution(data.logs, curEx).filter((p) => p.date >= from) : []
  const exName = (id: string) => data.exercises.find((e) => e.id === id)?.name ?? data.logs.flatMap((l) => l.entries).find((e) => e.exerciseId === id)?.name ?? 'Exercício'
  const byMod = mods.map((m) => ({ m, n: data.logs.filter((l) => l.date >= from && sameModality(l.modality, m)).length }))
  const fmtN = (v: number) => num(v)
  return (
    <section className="flex flex-col gap-4" aria-label="Evolução dos treinos">
      <div className="flex flex-wrap items-center gap-2">
        <label className="filter-pill is-on">
          <span className="filter-pill-label">Período:</span>
          <select value={weeks} onChange={(e) => setWeeks(e.target.value)} aria-label="Período">
            {PERIODS_EVO.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label className={cn('filter-pill', mod && 'is-on')}>
          <span className="filter-pill-label">Modalidade:</span>
          <select value={mod} onChange={(e) => setMod(e.target.value)} aria-label="Modalidade">
            <option value="">todas</option>
            {mods.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      </div>
      <StatStrip
        label="Números dos treinos no período"
        items={[
          { label: 'Planejados × feitos', value: `${st.done} de ${st.planned}`, pct: st.planned ? Math.min(100, (st.done / st.planned) * 100) : 0 },
          { label: 'Por semana (média)', value: num(st.perWeek) },
          { label: 'Exercícios concluídos', value: st.exercises },
          { label: 'Tempo treinando', value: st.minutes >= 60 ? `${Math.floor(st.minutes / 60)} h ${st.minutes % 60} min` : `${st.minutes} min` },
        ]}
      />
      <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
        <ChartBox title="Treinos por semana" sub="De domingo a sábado. Só o que você fez, sem meta." fmt={fmtN} table={{ head: ['Semana', 'Treinos'], rows: counts.map((c) => [dateShort(c.start), c.count]) }} empty={data.logs.length ? null : 'Os treinos feitos aparecem aqui.'}>
          <BarsChart labels={counts.map((c) => dateShort(c.start))} series={[{ key: 'n', label: 'Treinos', color: 'var(--v-pillar-saude, #d9a21b)', values: counts.map((c) => c.count) }]} fmt={fmtN} tick={fmtN} height={180} />
        </ChartBox>
        <ChartBox title="Por modalidade" sub="Treinos feitos no período." fmt={fmtN} table={{ head: ['Modalidade', 'Treinos'], rows: byMod.map((x) => [x.m, x.n]) }} empty={byMod.some((x) => x.n) ? null : 'Sem treinos no período.'}>
          <ul className="fit-bars" aria-label="Treinos por modalidade">
            {byMod.map((x) => (
              <li key={x.m} style={{ '--m': modalityColor(x.m) } as CSSProperties}>
                <span>{x.m}</span>
                <i style={{ width: `${(x.n / Math.max(1, ...byMod.map((y) => y.n))) * 100}%` }} aria-hidden />
                <b>{x.n}</b>
              </li>
            ))}
          </ul>
        </ChartBox>
      </div>
      <ChartBox
        title="Evolução de carga e repetições"
        sub={
          exIds.length ? (
            <label className="filter-pill is-on">
              <span className="filter-pill-label">Exercício:</span>
              <select value={curEx} onChange={(e) => setExId(e.target.value)} aria-label="Exercício">
                {exIds.map((id) => (
                  <option key={id} value={id}>
                    {exName(id)}
                  </option>
                ))}
              </select>
            </label>
          ) : undefined
        }
        fmt={fmtN}
        table={{ head: ['Dia', 'Maior carga', 'Repetições', 'Séries'], rows: evo.map((p) => [dateShort(p.date), p.load ?? '—', p.reps, p.sets]) }}
        empty={evo.length ? null : 'Quando você registrar séries com carga ou repetições em “Iniciar treino”, a evolução de cada exercício aparece aqui.'}
      >
        <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
          {evo.some((p) => p.load !== null) && (
            <div>
              <p className="m-0 text-xs font-semibold text-muted">Maior carga</p>
              <LinesChart labels={evo.map((p) => dateShort(p.date))} series={[{ key: 'c', label: 'Carga', color: 'var(--v-pillar-saude, #d9a21b)', values: evo.map((p) => p.load ?? 0) }]} fmt={fmtN} tick={fmtN} zero={false} height={170} />
            </div>
          )}
          <div>
            <p className="m-0 text-xs font-semibold text-muted">Repetições no treino</p>
            <LinesChart labels={evo.map((p) => dateShort(p.date))} series={[{ key: 'r', label: 'Repetições', color: '#3f6fb0', values: evo.map((p) => p.reps) }]} fmt={fmtN} tick={fmtN} height={170} />
          </div>
        </div>
      </ChartBox>
      <p className="m-0 text-xs text-muted">
        <CalendarDays className="mr-1 inline h-3.5 w-3.5" aria-hidden />
        Planejados vêm dos dias da semana de cada treino (desde que ele foi criado). O app não cria metas sozinho.
      </p>
    </section>
  )
}
