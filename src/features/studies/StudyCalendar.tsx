import { useMemo, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, Plus, Trash2, X } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { CalendarEvent, EventLog } from '@/domain/entities'
import { eventsOn } from '@/domain/day'
import { buildRepeat, describeRepeat, readRepeat, REPEAT_OPTIONS, WEEKDAY_SHORT, type RepeatKind } from '@/domain/tasks'
import { AREA_LABELS, STUDY_COLOR } from '@/domain/studies'
import { addDaysISO, dateWithWeekday, todayISO, weekdayOfISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { cn } from '@/lib/cn'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { capitalize, monthFmt, noon } from '../calendar/shared'
import { useOpenFullItem } from '../item/useOpenItem'
import { hoursLabel, sessionMinutes } from '@/domain/study-progress'
import { useStudyData, type StudyData } from './data'

const EMPTY: never[] = []
const HHMM = /^\d{2}:\d{2}$/
export const isStudySession = (e: CalendarEvent) => !e.deletedAt && (e.kind === 'estudo' || !!e.studyTopicId || !!e.studyGroupId)

/** As sessões de estudo (compromissos do Calendário marcados como Estudo) e o “feita” de cada dia. */
export function useStudySessions() {
  const events = useCollection('events').data ?? EMPTY
  const logs = useCollection('event_logs').data ?? EMPTY
  const sessions = useMemo(() => events.filter(isStudySession), [events])
  return { sessions, logs }
}

/** O que a sessão estuda (tópico ou grupo), em texto. */
export function sessionTarget(e: CalendarEvent, data: StudyData): { label: string; topicId: string | null; color: string } | null {
  const t = e.studyTopicId ? data.topicById.get(e.studyTopicId) : undefined
  if (t) {
    const g = t.groupId ? data.groupById.get(t.groupId) : undefined
    const p = g?.parentId ? data.groupById.get(g.parentId) : undefined
    return { label: [p?.name ?? g?.name ?? AREA_LABELS[t.area], t.title].join(' › '), topicId: t.id, color: t.kind === 'pais' ? (t.info.c1 ?? STUDY_COLOR) : (p?.color ?? g?.color ?? STUDY_COLOR) }
  }
  const g = e.studyGroupId ? data.groupById.get(e.studyGroupId) : undefined
  if (g) return { label: `${AREA_LABELS[g.area]} › ${g.name}`, topicId: null, color: g.color ?? STUDY_COLOR }
  return null
}

const minutesBetween = (a: string, b: string) => {
  const [ah, am] = a.split(':').map(Number) as [number, number]
  const [bh, bm] = b.split(':').map(Number) as [number, number]
  return bh * 60 + bm - (ah * 60 + am)
}
const plusMinutes = (a: string, min: number) => {
  const [h, m] = a.split(':').map(Number) as [number, number]
  const total = Math.min(23 * 60 + 59, h * 60 + m + min)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/* ---------- Página ---------- */

type View = 'mes' | 'semana' | 'dia'

/** Calendário de Estudos: mês, semana (começa no domingo) e dia; as sessões são as mesmas do Calendário geral. */
export function StudyCalendarView() {
  const data = useStudyData()
  const { sessions, logs } = useStudySessions()
  const today = todayISO()
  const [view, setView] = useState<View>('semana')
  const [date, setDate] = useState(today)
  const [dlg, setDlg] = useState<{ event: CalendarEvent | null; date: string; occurrence?: string } | null>(null)
  const weekStart = addDaysISO(date, -weekdayOfISO(date))
  const month0 = `${date.slice(0, 7)}-01`
  const gridStart = addDaysISO(month0, -weekdayOfISO(month0))
  const step = (dir: number) => {
    if (view === 'dia') setDate(addDaysISO(date, dir))
    else if (view === 'semana') setDate(addDaysISO(date, dir * 7))
    else {
      const d = noon(month0)
      d.setUTCMonth(d.getUTCMonth() + dir)
      setDate(d.toISOString().slice(0, 10))
    }
  }
  const title = view === 'mes' ? capitalize(monthFmt.format(noon(month0))) : view === 'semana' ? `Semana de ${dateWithWeekday(weekStart)} a ${dateWithWeekday(addDaysISO(weekStart, 6))}` : capitalize(dateWithWeekday(date))
  const on = (iso: string) => eventsOn(sessions, iso)
  const open = (e: CalendarEvent, iso: string) => setDlg({ event: e, date: iso, occurrence: iso })

  return (
    <div className="flex flex-col gap-3">
      <div className="es-cal-head">
        <div className="view-tabs" role="tablist" aria-label="Visão do Calendário de Estudos">
          {(
            [
              ['mes', 'Mês'],
              ['semana', 'Semana'],
              ['dia', 'Dia'],
            ] as const
          ).map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={view === v} className={cn('view-tab', view === v && 'is-on')} onClick={() => setView(v)}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn" aria-label="Anterior" onClick={() => step(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <Button size="sm" variant="ghost" onClick={() => setDate(today)}>
            Hoje
          </Button>
          <button type="button" className="icon-btn" aria-label="Próximo" onClick={() => step(1)}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <h2 className="m-0 flex-1 text-base font-semibold">{title}</h2>
        <Button size="sm" onClick={() => setDlg({ event: null, date: view === 'mes' && date.slice(0, 7) !== today.slice(0, 7) ? month0 : date })}>
          <Plus /> Sessão de estudo
        </Button>
      </div>

      <CalSummary days={view === 'mes' ? Array.from({ length: 42 }, (_, i) => addDaysISO(gridStart, i)).filter((d) => d.slice(0, 7) === date.slice(0, 7)) : view === 'semana' ? Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i)) : [date]} on={on} logs={logs} data={data} today={today} />
      {view === 'mes' && (
        <div className="es-month" role="grid" aria-label={title}>
          {WEEKDAY_SHORT.map((w) => (
            <div key={w} className="es-month-wd" role="columnheader">
              {w}
            </div>
          ))}
          {Array.from({ length: 42 }, (_, i) => addDaysISO(gridStart, i)).map((iso) => (
            <div key={iso} role="gridcell" className={cn('es-month-day', iso.slice(0, 7) !== date.slice(0, 7) && 'is-out', iso === today && 'is-today')}>
              <button type="button" className="es-month-n" aria-label={`Ver ${dateWithWeekday(iso)}`} onClick={() => (setDate(iso), setView('dia'))}>
                {Number(iso.slice(8))}
              </button>
              {on(iso).map((e) => (
                <SessionPill key={e.id} e={e} iso={iso} logs={logs} data={data} onOpen={() => open(e, iso)} compact />
              ))}
            </div>
          ))}
        </div>
      )}
      {view === 'semana' && (
        <div className="es-week">
          {Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i)).map((iso) => (
            <section key={iso} className={cn('es-week-day', iso === today && 'is-today')} aria-label={dateWithWeekday(iso)}>
              <button type="button" className="es-week-h" onClick={() => (setDate(iso), setView('dia'))}>
                <b>{WEEKDAY_SHORT[weekdayOfISO(iso)]}</b> {iso.slice(8)}/{iso.slice(5, 7)}
              </button>
              {on(iso).map((e) => (
                <SessionPill key={e.id} e={e} iso={iso} logs={logs} data={data} onOpen={() => open(e, iso)} />
              ))}
              <button type="button" className="es-week-add" aria-label={`Nova sessão em ${dateWithWeekday(iso)}`} onClick={() => setDlg({ event: null, date: iso })}>
                <Plus className="h-3.5 w-3.5" />
              </button>
            </section>
          ))}
        </div>
      )}
      {view === 'dia' && <DayList iso={date} sessions={on(date)} logs={logs} data={data} onOpen={(e) => open(e, date)} />}
      <StudySessionDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} event={dlg?.event ?? null} draft={dlg && !dlg.event ? { date: dlg.date } : null} occurrence={dlg?.occurrence} />
    </div>
  )
}

/** Resumo do período: feitas, planejadas, horas, as cores (legenda) e as fichas que esperam revisão. */
function CalSummary({ days, on, logs, data, today }: { days: string[]; on: (iso: string) => CalendarEvent[]; logs: EventLog[]; data: StudyData; today: string }) {
  const navigate = useNavigate()
  let done = 0
  let planned = 0
  let minutes = 0
  const legend = new Map<string, string>()
  for (const iso of days)
    for (const e of on(iso)) {
      const ok = !!logs.find((l) => l.eventId === e.id && l.date === iso && !l.deletedAt)?.done
      if (ok) {
        done++
        minutes += sessionMinutes(e)
      } else if (iso >= today) planned++
      const tg = sessionTarget(e, data)
      if (tg) legend.set(tg.label.split(' › ')[0]!, tg.color)
    }
  const review = data.topics.filter((t) => t.status === 'concluido' && !t.reviewed && data.noteOf.get(t.id)).length
  return (
    <div className="es-cal-sum" role="group" aria-label="Resumo do período">
      <span>
        <b>{done}</b> {done === 1 ? 'feita' : 'feitas'}
      </span>
      <span>
        <b>{planned}</b> {planned === 1 ? 'planejada' : 'planejadas'}
      </span>
      <span>
        <b>{hoursLabel(minutes)}</b> estudadas
      </span>
      {[...legend.entries()].map(([label, c]) => (
        <span key={label} className="es-cal-key" style={{ '--c': c } as CSSProperties}>
          <i aria-hidden /> {label}
        </span>
      ))}
      {review > 0 && (
        <button type="button" className="chip chip-sm es-cal-review" onClick={() => void navigate({ to: '/pilares/estudos/fichario' } as never)}>
          {review === 1 ? '1 ficha para revisar' : `${review} fichas para revisar`} ›
        </button>
      )}
    </div>
  )
}

/** As sessões de um dia, com check (para a visão do dia e o bloco da visão geral). */
export function DayList({ iso, sessions, logs, data, onOpen, empty = 'Nenhuma sessão de estudo neste dia.' }: { iso: string; sessions: CalendarEvent[]; logs: EventLog[]; data: StudyData; onOpen: (e: CalendarEvent) => void; empty?: string }) {
  const openFull = useOpenFullItem()
  const toggle = useToggleDone(logs)
  if (!sessions.length) return <p className="item-empty">{empty}</p>
  return (
    <ul className="es-day" aria-label={`Sessões de ${dateWithWeekday(iso)}`}>
      {sessions.map((e) => {
        const done = !!logs.find((l) => l.eventId === e.id && l.date === iso && !l.deletedAt)?.done
        const tg = sessionTarget(e, data)
        return (
          <li key={e.id} className={cn('es-day-row', done && 'is-done')} style={{ '--c': tg?.color ?? STUDY_COLOR } as CSSProperties}>
            <input type="checkbox" checked={done} onChange={() => toggle(e, iso, !done)} aria-label={`Feita: ${e.title}`} />
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(e)}>
              <b className="block">{e.title}</b>
              <small className="text-muted">
                {[e.startTime ? `${e.startTime}${e.endTime ? `–${e.endTime}` : ''}` : 'sem horário', tg?.label, describeRepeat({ recurrence: e.recurrence, dueDate: e.date })].filter(Boolean).join(' · ')}
              </small>
            </button>
            {tg?.topicId && (
              <Button size="sm" variant="ghost" onClick={() => openFull('estudo', tg.topicId!)}>
                <ExternalLink /> Tópico
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function SessionPill({ e, iso, logs, data, onOpen, compact }: { e: CalendarEvent; iso: string; logs: EventLog[]; data: StudyData; onOpen: () => void; compact?: boolean }) {
  const done = !!logs.find((l) => l.eventId === e.id && l.date === iso && !l.deletedAt)?.done
  const tg = sessionTarget(e, data)
  return (
    <button type="button" className={cn('es-ev', done && 'is-done', compact && 'is-compact')} style={{ '--c': tg?.color ?? STUDY_COLOR } as CSSProperties} onClick={onOpen} title={tg?.label}>
      {e.startTime && <span className="es-ev-t">{e.startTime}</span>} {e.title}
    </button>
  )
}

/** Marcar a sessão como feita naquele dia (o mesmo “feito” do Calendário geral). */
export function useToggleDone(logs: EventLog[]) {
  const insert = useInsert('event_logs')
  const update = useUpdate('event_logs')
  return (e: CalendarEvent, iso: string, done: boolean) => {
    const log = logs.find((l) => l.eventId === e.id && l.date === iso && !l.deletedAt)
    if (log) update.mutate({ id: log.id, patch: { done } })
    else insert.mutate({ eventId: e.id, date: iso, done })
  }
}

/* ---------- Janela da sessão ---------- */

export type SessionDraft = { date?: string; topicId?: string; groupId?: string }

export function StudySessionDialog({ open, onOpenChange, event, draft, occurrence }: { open: boolean; onOpenChange: (o: boolean) => void; event: CalendarEvent | null; draft: SessionDraft | null; occurrence?: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={event ? 'Sessão de estudo' : 'Nova sessão de estudo'} accent={STUDY_COLOR}>
      {open && <SessionForm key={event?.id ?? 'new'} event={event} draft={draft} occurrence={occurrence} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function SessionForm({ event, draft, occurrence, onDone }: { event: CalendarEvent | null; draft: SessionDraft | null; occurrence?: string; onDone: () => void }) {
  const data = useStudyData()
  const openFull = useOpenFullItem()
  const { logs } = useStudySessions()
  const toggle = useToggleDone(logs)
  const insert = useInsert('events')
  const update = useUpdate('events')
  const remove = useRemove('events')
  const rep = readRepeat(event?.recurrence, event?.date)
  const [target, setTarget] = useState<{ topicId: string | null; groupId: string | null }>({ topicId: event?.studyTopicId ?? draft?.topicId ?? null, groupId: event?.studyGroupId ?? draft?.groupId ?? null })
  const tgt = sessionTarget({ ...(event ?? ({} as CalendarEvent)), studyTopicId: target.topicId, studyGroupId: target.groupId } as CalendarEvent, data)
  const defTitle = target.topicId ? (data.topicById.get(target.topicId)?.title ?? '') : target.groupId ? (data.groupById.get(target.groupId)?.name ?? '') : ''
  const [title, setTitle] = useState(event?.title ?? '')
  const [date, setDate] = useState(event?.date ?? draft?.date ?? todayISO())
  const [start, setStart] = useState(event?.startTime ?? '')
  const [duration, setDuration] = useState(event?.startTime && event.endTime ? String(minutesBetween(event.startTime, event.endTime)) : '60')
  const [repeat, setRepeat] = useState<RepeatKind>(rep.kind)
  const [weekdays, setWeekdays] = useState<number[]>(rep.weekdays)
  const [notes, setNotes] = useState(event?.notes ?? '')
  const [err, setErr] = useState<string | null>(null)
  const day = occurrence ?? date
  const done = event ? !!logs.find((l) => l.eventId === event.id && l.date === day && !l.deletedAt)?.done : false

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = title.trim() || defTitle.trim()
    if (!name) return setErr('Escreva um título ou escolha o que vai estudar.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setErr('Informe a data.')
    if (start && !HHMM.test(start)) return setErr('Informe um horário válido.')
    const min = Number(duration)
    const rec = {
      title: name.slice(0, 500),
      kind: 'estudo',
      pillar: 'estudos' as const,
      date,
      allDay: !start,
      startTime: start || null,
      endTime: start && min > 0 ? plusMinutes(start, min) : null,
      recurrence: buildRepeat(repeat, repeat === 'semanal' ? weekdays : []),
      notes: notes.trim() || null,
      studyTopicId: target.topicId,
      studyGroupId: target.topicId ? null : target.groupId,
    }
    if (event) update.mutate({ id: event.id, patch: rec })
    else insert.mutate(rec as never)
    onDone()
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <TargetPicker data={data} value={target} label={tgt?.label ?? null} onChange={setTarget} />
      <TextField label="Título" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={defTitle || 'Ex.: Inglês A1'} maxLength={500} />
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
        <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="Horário" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        <SelectField label="Duração" value={duration} onChange={(e) => setDuration(e.target.value)} options={['15', '30', '45', '60', '90', '120', '180'].map((m) => ({ value: m, label: Number(m) < 60 ? `${m} min` : `${Number(m) / 60} h`.replace('.5', ',5') }))} />
      </div>
      <SelectField label="Repetir" value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatKind)} options={REPEAT_OPTIONS} />
      {repeat === 'semanal' && <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Em quais dias" hint="Sem nenhum marcado, repete no mesmo dia da semana da data." />}
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      {err && <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{err}</p>}
      {event && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="es-mark">
            <input type="checkbox" checked={done} onChange={() => toggle(event, day, !done)} /> Feita em {dateWithWeekday(day)}
          </label>
          {tgt?.topicId && (
            <Button type="button" size="sm" variant="secondary" onClick={() => (onDone(), openFull('estudo', tgt.topicId!))}>
              <ExternalLink /> Abrir o tópico
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {event && (
          <Button type="button" variant="danger" size="sm" onClick={() => (remove.mutate(event, 'Sessão excluída'), onDone())}>
            <Trash2 /> Excluir
          </Button>
        )}
        <span className="flex-1" />
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

/** Escolher o que estudar: um tópico, um país, um idioma, uma categoria ou um continente (busca). */
export function TargetPicker({ data, value, label, onChange }: { data: StudyData; value: { topicId: string | null; groupId: string | null }; label: string | null; onChange: (v: { topicId: string | null; groupId: string | null }) => void }) {
  const [q, setQ] = useState('')
  const has = !!(value.topicId || value.groupId)
  const results = useMemo(() => {
    if (!q.trim()) return []
    const gs = data.groups.filter((g) => !g.parentId && matchesQuery(`${g.name} ${AREA_LABELS[g.area]}`, q)).map((g) => ({ key: `g:${g.id}`, title: `${g.icon ?? (g.meta.flag as string) ?? ''} ${g.name}`, sub: AREA_LABELS[g.area], v: { topicId: null, groupId: g.id } }))
    const ts = data.topics
      .filter((t) => matchesQuery(t.title, q))
      .map((t) => {
        const g = t.groupId ? data.groupById.get(t.groupId) : undefined
        const p = g?.parentId ? data.groupById.get(g.parentId) : undefined
        return { key: `t:${t.id}`, title: `${t.kind === 'pais' ? `${t.info.flag ?? ''} ` : ''}${t.title}`, sub: [AREA_LABELS[t.area], p?.name, t.level, g?.name].filter(Boolean).join(' › '), v: { topicId: t.id, groupId: t.groupId ?? null } }
      })
    return [...gs, ...ts].slice(0, 10)
  }, [q, data])
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">O que vai estudar</span>
      {has ? (
        <div className="es-target">
          <span className="min-w-0 flex-1 truncate">{label ?? 'excluído'}</span>
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Trocar o que vai estudar" onClick={() => onChange({ topicId: null, groupId: null })}>
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tópico, país, idioma ou categoria" aria-label="Buscar o que vai estudar" />
          {results.length > 0 && (
            <ul className="es-target-list" aria-label="Resultados">
              {results.map((r) => (
                <li key={r.key}>
                  <button type="button" onClick={() => (onChange(r.v), setQ(''))}>
                    <b>{r.title}</b> <small className="text-muted">{r.sub}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <span className="text-xs text-muted">Opcional: sem escolher, a sessão fica só com o título.</span>
        </>
      )}
    </div>
  )
}
