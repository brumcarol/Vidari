import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowUp, CalendarDays, CalendarRange, Dumbbell, History, LibraryBig, ListChecks, Play, Plus, Search, Star, TrendingUp, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Dialog, EmptyState } from '@/design-system/components'
import { enqueue } from '@/data/write-queue'
import { useRemove, useUpdate } from '@/data/hooks'
import type { FitExercise, FitLog, FitSession } from '@/domain/entities'
import { exerciseEvolution, MAIN_MODALITIES, modalityColor, num, prescription, prescriptionLabel, reorderDay, sameModality, sessionsOnWeekday, trainingStats, WEEKDAY_ABBR, WEEKDAY_LONG, weekModalities, weekStart, weeklyCounts } from '@/domain/health'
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
import { DayChips, ExercisesPickerDialog, useSessionItems } from './series'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'
type Tab = 'hoje' | 'semana' | 'series' | 'exercicios' | 'historico' | 'evolucao'
const TABS = [
  { id: 'hoje', label: 'Hoje', icon: ListChecks },
  { id: 'semana', label: 'Semana', icon: CalendarRange },
  { id: 'series', label: 'Séries', icon: Dumbbell },
  { id: 'exercicios', label: 'Exercícios', icon: LibraryBig },
  { id: 'historico', label: 'Histórico', icon: History },
  { id: 'evolucao', label: 'Evolução', icon: TrendingUp },
] as const
const TAB_IDS = TABS.map((t) => t.id) as Tab[]

/** Treinos: o app de exercícios dentro do VIDARI. */
export function TrainingPage() {
  const page = pageByKey('saude-treinos')!
  const data = useHealthData()
  const openFull = useOpenFullItem()
  const [tab, setTab] = useState<Tab>('hoje')
  const [sessionDlg, setSessionDlg] = useState<{ session: FitSession | null; draft: SessionDraft | null } | null>(null)
  const [exDlg, setExDlg] = useState<{ exercise: FitExercise | null; draft: { modality?: string | null } | null } | null>(null)
  const today = todayISO()
  const ws = weekStart(today)
  const st = trainingStats(data.sessions, data.logs, ws, addDaysISO(ws, 6))
  const todaySessions = sessionsOnWeekday(data.sessions, weekdayOfISO(today))
  const doneToday = data.logs.filter((l) => l.date === today)

  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <StatStrip
          label="Resumo dos treinos"
          items={[
            { label: 'Hoje', value: `${Math.min(doneToday.length, todaySessions.length || doneToday.length)} de ${todaySessions.length}`, pct: todaySessions.length ? (Math.min(doneToday.length, todaySessions.length) / todaySessions.length) * 100 : 0 },
            { label: 'Esta semana', value: `${st.done} de ${st.planned}`, pct: st.planned ? Math.min(100, (st.done / st.planned) * 100) : 0 },
            { label: 'Exercícios feitos na semana', value: st.exercises },
            { label: 'Biblioteca', value: `${data.exercises.length} ${data.exercises.length === 1 ? 'exercício' : 'exercícios'}` },
          ]}
        />
        <ToolbarTop
          tabs={<ViewTabs label="Partes de Treinos" options={TABS as never} enabled={TAB_IDS} value={tab} onChange={setTab} />}
        >
          <Button size="sm" variant="secondary" onClick={() => setExDlg({ exercise: null, draft: {} })}>
            <Plus /> Exercício
          </Button>
          <Button size="sm" onClick={() => setSessionDlg({ session: null, draft: {} })}>
            <Plus /> Série de treino
          </Button>
        </ToolbarTop>

        {tab === 'hoje' && <TodayTab data={data} onNew={(d) => setSessionDlg({ session: null, draft: d })} />}
        {tab === 'semana' && <WeekTab data={data} onNew={(d) => setSessionDlg({ session: null, draft: d })} />}
        {tab === 'series' && <SeriesTab data={data} onNew={(d) => setSessionDlg({ session: null, draft: d })} />}
        {tab === 'exercicios' && <ExercisesTab data={data} onNew={(m) => setExDlg({ exercise: null, draft: { modality: m } })} />}
        {tab === 'historico' && <HistoryTab data={data} />}
        {tab === 'evolucao' && <TrainingEvolution data={data} />}
      </div>
      {sessionDlg && <SessionDialog data={data} session={sessionDlg.session} draft={sessionDlg.draft} onOpenChange={(o) => !o && setSessionDlg(null)} onCreated={(id) => openFull('treino', id)} />}
      {exDlg && <ExerciseDialog exercise={exDlg.exercise} draft={exDlg.draft} onOpenChange={(o) => !o && setExDlg(null)} />}
    </>
  )
}

/* ---------- Um treino em cartão (usado em Hoje, Semana e Séries) ---------- */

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
            {thumbs.slice(0, 5).map((e) => (e.media[0] ? <MediaView key={e.id} media={e.media[0]} className="fit-mini" /> : <span key={e.id} className="fit-mini fit-mini-empty" title={e.name} />))}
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

function TodayTab({ data, onNew }: { data: HealthData; onNew: (d: SessionDraft) => void }) {
  const today = todayISO()
  const wd = weekdayOfISO(today)
  const list = sessionsOnWeekday(data.sessions, wd)
  const logs = data.logs.filter((l) => l.date === today)
  const extra = logs.filter((l) => !list.some((s) => s.id === l.sessionId))
  const [picking, setPicking] = useState(false)
  const running = loadRun()
  const runningSession = running ? data.sessions.find((s) => s.id === running.sessionId) : null
  return (
    <section className="flex flex-col gap-3" aria-label="Treinos de hoje">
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
      <h2 className="fit-h2">
        {WEEKDAY_LONG[wd]}, {dateShort(today)}
      </h2>
      {list.length ? (
        <div className="fit-cards">
          {list.map((s) => (
            <SessionCard key={s.id} data={data} session={s} date={today} done={logs.filter((l) => l.sessionId === s.id)} />
          ))}
        </div>
      ) : (
        <EmptyState title="Nenhum treino marcado para hoje">Na aba Semana você escolhe a série de cada modalidade em cada dia.</EmptyState>
      )}
      {extra.length > 0 && (
        <p className="m-0 text-sm text-muted">
          Também feito hoje: {extra.map((l) => l.sessionName).join(', ')}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setPicking(true)}>
          <Plus /> Treinar outra série hoje
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onNew({ weekday: wd })}>
          <Plus /> Nova série para {WEEKDAY_LONG[wd]!.toLowerCase()}
        </Button>
      </div>
      <Dialog open={picking} onOpenChange={setPicking} title="Treinar hoje" eyebrow="Treinos">
        {picking && (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {data.sessions.filter((s) => !s.archived).length ? (
              data.sessions
                .filter((s) => !s.archived)
                .map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="fit-pick-row"
                      style={{ '--m': modalityColor(s.modality) } as CSSProperties}
                      onClick={() => {
                        setPicking(false)
                        startWorkout(s.id, today)
                      }}
                    >
                      <b>{s.name}</b>
                      <small className="text-muted">{[s.modality, s.focus].filter(Boolean).join(' · ')}</small>
                    </button>
                  </li>
                ))
            ) : (
              <li className="text-sm text-muted">Nenhuma série criada ainda.</li>
            )}
          </ul>
        )}
      </Dialog>
    </section>
  )
}

/* ---------- Semana: dia a dia, uma linha por modalidade ---------- */

function WeekTab({ data, onNew }: { data: HealthData; onNew: (d: SessionDraft) => void }) {
  const today = todayISO()
  const ws = weekStart(today)
  const update = useUpdate('fit_sessions')
  const mods = weekModalities(data.sessions)
  const [pick, setPick] = useState<{ wd: number; modality: string } | null>(null)
  const logsOf = (iso: string, id: string) => data.logs.filter((l) => l.date === iso && l.sessionId === id)
  const move = (wd: number, list: FitSession[], id: string, to: number) => {
    const now = nowISO()
    for (const { id: sid, order } of reorderDay(list, id, to)) {
      const s = data.sessions.find((x) => x.id === sid)!
      enqueue('fit_sessions', 'update', sid, { planOrder: { ...s.planOrder, [String(wd)]: order }, updatedAt: now })
    }
  }
  const removeFromDay = (s: FitSession, wd: number) => update.mutate({ id: s.id, patch: { weekdays: s.weekdays.filter((d) => d !== wd) } })
  return (
    <section className="flex flex-col gap-3" aria-label="Plano da semana">
      <p className="m-0 text-sm text-muted">Domingo a sábado. Em cada dia, escolha a série de cada modalidade (ex.: Musculação · Abdômen no domingo, Quadríceps na segunda). A série que você escolhe para um dia passa a valer toda semana nesse dia.</p>
      <div className="fit-week">
        {WEEKDAY_LONG.map((label, wd) => {
          const iso = addDaysISO(ws, wd)
          const all = sessionsOnWeekday(data.sessions, wd)
          return (
            <section key={wd} className={cn('fit-day', iso === today && 'is-today')} aria-label={label}>
              <header className="fit-day-head">
                <b>{label}</b>
                <small className="text-muted">{dateShort(iso)}</small>
              </header>
              {mods.map((m) => {
                const list = all.filter((s) => sameModality(s.modality, m))
                const main = ['Musculação', 'Yoga', 'Alongamento', 'Postura'].includes(m)
                if (!list.length && !main) return null
                return (
                  <div key={m} className="fit-day-mod" style={{ '--m': modalityColor(m) } as CSSProperties}>
                    <span className="fit-day-mod-label">{m}</span>
                    {list.map((s) => {
                      const i = all.indexOf(s)
                      const done = logsOf(iso, s.id)
                      return (
                        <div key={s.id} className={cn('fit-day-item', done.length && 'is-done')}>
                          <SessionLine data={data} session={s} />
                          <div className="fit-day-acts">
                            <button type="button" className="icon-btn" aria-label={`Subir ${s.name} em ${label}`} disabled={i === 0} onClick={() => move(wd, all, s.id, i - 1)}>
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" className="icon-btn" aria-label={`Descer ${s.name} em ${label}`} disabled={i === all.length - 1} onClick={() => move(wd, all, s.id, i + 1)}>
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" className="icon-btn" aria-label={`Tirar ${s.name} de ${label}`} onClick={() => removeFromDay(s, wd)}>
                              <X className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" className="icon-btn fit-play" aria-label={`Iniciar ${s.name}`} onClick={() => startWorkout(s.id, iso <= today ? iso : today)}>
                              <Play className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                    <button type="button" className="fit-day-add" onClick={() => setPick({ wd, modality: m })}>
                      + {list.length ? 'outra série' : `escolher a série de ${m.toLowerCase()}`}
                    </button>
                  </div>
                )
              })}
              <button type="button" className="fit-day-add is-other" onClick={() => setPick({ wd, modality: '' })}>
                + outra modalidade
              </button>
            </section>
          )
        })}
      </div>
      <DayPickDialog data={data} pick={pick} onClose={() => setPick(null)} onNew={(d) => { setPick(null); onNew(d) }} />
    </section>
  )
}

function SessionLine({ data, session }: { data: HealthData; session: FitSession }) {
  const openItem = useOpenItem()
  const first = session.items.map((it) => data.exercises.find((e) => e.id === it.exerciseId)).find((e) => e?.media[0])
  return (
    <button type="button" className="fit-day-line" onClick={() => openItem('treino', session.id)}>
      {first?.media[0] ? <MediaView media={first.media[0]} className="fit-mini" /> : null}
      <span className="min-w-0">
        <b className="block truncate">{session.focus || session.name}</b>
        <small className="text-muted">{[session.focus && session.name !== [session.modality, session.focus].filter(Boolean).join(' · ') ? session.name : null, `${session.items.length} exerc.`, session.time].filter(Boolean).join(' · ')}</small>
      </span>
    </button>
  )
}

/** Escolher a série de uma modalidade para um dia (a mesma série pode estar em vários dias). */
function DayPickDialog({ data, pick, onClose, onNew }: { data: HealthData; pick: { wd: number; modality: string } | null; onClose: () => void; onNew: (d: SessionDraft) => void }) {
  const update = useUpdate('fit_sessions')
  const [modality, setModality] = useState('')
  const mods = weekModalities(data.sessions)
  const m = pick?.modality || modality
  const list = data.sessions.filter((s) => !s.archived && (!m || sameModality(s.modality, m)))
  const toggle = (s: FitSession) => {
    if (!pick) return
    const on = s.weekdays.includes(pick.wd)
    update.mutate({ id: s.id, patch: { weekdays: on ? s.weekdays.filter((d) => d !== pick.wd) : [...s.weekdays, pick.wd].sort() } })
  }
  return (
    <Dialog open={!!pick} onOpenChange={(o) => !o && (onClose(), setModality(''))} title={pick ? `${WEEKDAY_LONG[pick.wd]}${m ? ` · ${m}` : ''}` : ''} eyebrow="Escolher a série do dia">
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
                        <b className="block">{s.focus || s.name}</b>
                        <small className="text-muted">
                          {[s.focus ? s.name : s.modality, `${s.items.length} exerc.`, s.weekdays.length ? s.weekdays.map((d) => WEEKDAY_ABBR[d]).join(', ') : 'sem dia'].filter(Boolean).join(' · ')}
                        </small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">Nenhuma série {m ? `de ${m.toLowerCase()} ` : ''}ainda.</p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => onNew({ modality: m || null, weekday: pick.wd })}>
              <Plus /> Nova série {m ? `de ${m.toLowerCase()}` : ''} para {WEEKDAY_LONG[pick.wd]!.toLowerCase()}
            </Button>
            <Button onClick={onClose}>Pronto</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

/* ---------- Séries ---------- */

function SeriesTab({ data, onNew }: { data: HealthData; onNew: (d: SessionDraft) => void }) {
  const [showArchived, setShowArchived] = useState(false)
  const [picking, setPicking] = useState<FitSession | null>(null)
  const update = useUpdate('fit_sessions')
  const mods = weekModalities(data.sessions)
  const list = data.sessions.filter((s) => s.archived === showArchived)
  const noMod = list.filter((s) => !s.modality?.trim())
  const pickingNow = picking ? data.sessions.find((s) => s.id === picking.id) : undefined
  const items = useSessionItems(pickingNow)
  return (
    <section className="flex flex-col gap-5" aria-label="Séries de treino">
      <p className="m-0 text-sm text-muted">Monte quantas séries quiser em cada modalidade (Musculação A, Musculação B, Yoga da manhã…). Toque nos dias de cada série para escolher em quais dias ela entra: ela se repete toda semana nesses dias.</p>
      {mods.map((m) => {
        const xs = list.filter((s) => sameModality(s.modality, m))
        if (!xs.length && !MAIN_MODALITIES.includes(m)) return null
        return (
          <div key={m} className="fit-mod-block" style={{ '--m': modalityColor(m) } as CSSProperties}>
            <header className="fit-mod-head">
              <h2 className="fit-h2">
                <i className="fit-mod-dot" aria-hidden /> {m} <small className="text-muted">{xs.length}</small>
              </h2>
              {!showArchived && (
                <Button size="sm" variant="secondary" onClick={() => onNew({ modality: m })}>
                  <Plus /> Série de {m.toLowerCase()}
                </Button>
              )}
            </header>
            {xs.length > 0 && !showArchived && <ModWeek sessions={xs} />}
            {xs.length ? (
              <div className="fit-series-grid">
                {xs.map((s) => (
                  <SeriesCard key={s.id} data={data} session={s} onAdd={() => setPicking(s)} />
                ))}
              </div>
            ) : (
              <p className="m-0 text-sm text-muted">Nenhuma série de {m.toLowerCase()} ainda.</p>
            )}
          </div>
        )
      })}
      {noMod.length > 0 && (
        <div className="fit-mod-block">
          <header className="fit-mod-head">
            <h2 className="fit-h2">Sem modalidade</h2>
          </header>
          <div className="fit-series-grid">
            {noMod.map((s) => (
              <SeriesCard key={s.id} data={data} session={s} onAdd={() => setPicking(s)} />
            ))}
          </div>
        </div>
      )}
      <label className="flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Mostrar só as arquivadas ({data.sessions.filter((s) => s.archived).length})
      </label>
      {showArchived && list.length > 0 && (
        <p className="m-0 text-xs text-muted">
          Para voltar a usar, abra a série e toque em “Desarquivar”.{' '}
          <button type="button" className="underline" onClick={() => list.forEach((s) => update.mutate({ id: s.id, patch: { archived: false } }))}>
            Desarquivar todas
          </button>
        </p>
      )}
      <ExercisesPickerDialog data={data} open={!!pickingNow} title={pickingNow?.name ?? ''} modality={pickingNow?.modality} already={pickingNow?.items.map((it) => it.exerciseId) ?? []} onAdd={items.add} onClose={() => setPicking(null)} />
    </section>
  )
}

/** A semana de uma modalidade: qual série entra em cada dia. */
function ModWeek({ sessions }: { sessions: FitSession[] }) {
  return (
    <ol className="fit-modweek" aria-label="Qual série em cada dia">
      {WEEKDAY_ABBR.map((d, wd) => {
        const on = sessions.filter((s) => s.weekdays.includes(wd))
        return (
          <li key={wd} className={cn(on.length > 0 && 'is-on')}>
            <b>{d}</b>
            <span>{on.length ? on.map((s) => s.focus || s.name).join(' + ') : '—'}</span>
          </li>
        )
      })}
    </ol>
  )
}

function SeriesCard({ data, session: s, onAdd }: { data: HealthData; session: FitSession; onAdd: () => void }) {
  const openItem = useOpenItem()
  const exs = s.items.map((it) => data.exercises.find((e) => e.id === it.exerciseId)).filter((e): e is FitExercise => !!e)
  return (
    <article className="fit-series" style={{ '--m': s.color ?? modalityColor(s.modality) } as CSSProperties}>
      <button type="button" className="fit-series-main" onClick={() => openItem('treino', s.id)}>
        <span className="fit-card-mod">{[s.modality, s.focus].filter(Boolean).join(' · ') || 'Treino'}</span>
        <b className="fit-series-name">{s.name}</b>
        <small className="text-muted">{[exs.length ? `${exs.length} ${exs.length === 1 ? 'exercício' : 'exercícios'}` : 'sem exercícios', s.period, s.time, s.durationMin ? `${s.durationMin} min` : null].filter(Boolean).join(' · ')}</small>
        {exs.length > 0 && (
          <span className="fit-series-ex">
            {exs.slice(0, 4).map((e, i) => (
              <span key={i} className="fit-series-exi">
                {e.media[0] ? <MediaView media={e.media[0]} className="fit-mini" /> : <span className="fit-mini fit-mini-empty" aria-hidden />}
                <span className="truncate">{e.name}</span>
              </span>
            ))}
            {exs.length > 4 && <small className="text-muted">+ {exs.length - 4}</small>}
          </span>
        )}
      </button>
      <DayChips session={s} />
      <div className="fit-card-acts">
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
  const mods = [...new Set(data.exercises.map((e) => e.modality?.trim()).filter((x): x is string => !!x))]
  const regions = [...new Set(data.exercises.filter((e) => !mod || sameModality(e.modality, mod)).map((e) => e.region?.trim()).filter((x): x is string => !!x))].sort()
  const fq = fold(q.trim())
  const list = data.exercises.filter((e) => (!mod || sameModality(e.modality, mod)) && (!region || fold(e.region ?? '') === fold(region)) && (!onlyFav || e.favorite) && (!fq || fold(`${e.name} ${e.region ?? ''} ${e.description ?? ''} ${e.objective ?? ''}`).includes(fq)))
  const noDemo = data.exercises.filter((e) => !e.media.length).length
  const usedIn = (id: string) => data.sessions.filter((s) => s.items.some((it) => it.exerciseId === id)).length
  return (
    <section className="flex flex-col gap-3" aria-label="Biblioteca de exercícios">
      <ToolbarRow label="Filtros dos exercícios">
        <CountChips label="Modalidade" value={mod} options={[{ value: '', label: 'Todas', n: data.exercises.length }, ...mods.map((m) => ({ value: m, label: m, n: data.exercises.filter((e) => sameModality(e.modality, m)).length, color: modalityColor(m) }))]} onChange={(v) => { setMod(v); setRegion('') }} />
        <label className="fit-search ml-auto">
          <Search className="h-4 w-4" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar exercício" aria-label="Buscar exercício" />
        </label>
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
        <button type="button" className={cn('filter-pill', onlyFav && 'is-on')} aria-pressed={onlyFav} onClick={() => setOnlyFav(!onlyFav)}>
          <Star className="h-3.5 w-3.5" aria-hidden /> Favoritos
        </button>
        {noDemo > 0 && <small className="text-muted">{noDemo} sem demonstração</small>}
      </div>
      {list.length ? (
        <div className="fit-ex-grid">
          {list.map((e) => (
            <article key={e.id} className="fit-ex" style={{ '--m': modalityColor(e.modality) } as CSSProperties}>
              <button type="button" className="fit-ex-main" onClick={() => openItem('exercicio', e.id)}>
                {e.media[0] ? <MediaView media={e.media[0]} className="fit-ex-media" /> : <NoDemo compact className="fit-ex-media" />}
                <span className="fit-ex-text">
                  <b>{e.name}</b>
                  <small>{[e.modality, e.region].filter(Boolean).join(' · ') || 'sem modalidade'}</small>
                  <small className="text-muted">{[prescriptionLabel(prescription({ id: 'x', exerciseId: e.id }, e)), usedIn(e.id) ? `em ${usedIn(e.id)} ${usedIn(e.id) === 1 ? 'série' : 'séries'}` : null].filter(Boolean).join(' · ')}</small>
                </span>
              </button>
              <button type="button" className={cn('fit-fav', e.favorite && 'is-on')} aria-pressed={e.favorite} aria-label={e.favorite ? `Tirar ${e.name} dos favoritos` : `Favoritar ${e.name}`} onClick={() => update.mutate({ id: e.id, patch: { favorite: !e.favorite } })}>
                <Star className="h-4 w-4" />
              </button>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState title={data.exercises.length ? 'Nenhum exercício com esses filtros' : 'Sua biblioteca de exercícios está vazia'}>
          Cada exercício tem a demonstração (GIF, vídeo ou foto seus), a posição inicial, o passo a passo e os cuidados. Ele é reaproveitado em quantas séries você quiser.
        </EmptyState>
      )}
      <Button size="sm" variant="secondary" className="self-start" onClick={() => onNew(mod || null)}>
        <Plus /> Novo exercício{mod ? ` de ${mod.toLowerCase()}` : ''}
      </Button>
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
  if (!data.logs.length) return <EmptyState title="Nenhum treino feito ainda">Quando você termina um treino em “Iniciar”, ele aparece aqui com as séries, cargas e repetições que você fez.</EmptyState>
  return (
    <section className="flex flex-col gap-3" aria-label="Histórico de treinos">
      {mods.length > 1 && <CountChips label="Modalidade" value={mod} options={[{ value: '', label: 'Todas', n: data.logs.length }, ...mods.map((m) => ({ value: m, label: m, n: data.logs.filter((l) => sameModality(l.modality, m)).length, color: modalityColor(m) }))]} onChange={setMod} />}
      {byMonth.map(([month, logs]) => (
        <div key={month} className="flex flex-col gap-1.5">
          <h2 className="fit-h2">{new Date(`${month}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</h2>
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
      <div className="grid grid-cols-1 gap-4 laptop:grid-cols-2">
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
        Planejados vêm dos dias da semana de cada série (desde que ela foi criada). O app não cria metas sozinho.
      </p>
    </section>
  )
}
