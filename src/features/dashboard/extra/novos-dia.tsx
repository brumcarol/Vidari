import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'

import { Button, Checkbox } from '@/design-system/components'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert } from '@/data/hooks'
import { calendarItemsOn, durationLabel, freeSlots, fromMinutes, layoutDay } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import { useRoutineForDay } from '@/domain/day'
import type { Habit, HabitLog, MiniRoutine, Task } from '@/domain/entities'
import { completion, daysBetween, doneDates, monthEndOf, streakLabel, streakOf, weekStartOf } from '@/domain/habits'
import { isOpen, sortTasksForDisplay, useHabitsForDay, useTasks, useToggleHabit, useToggleTask } from '@/domain/hooks'
import { PILLARS, pillarList, pillarVar } from '@/domain/pillars'
import { SKY_LABELS, skyKind } from '@/domain/weather'
import { addDaysISO, dateShort, formatHM, hourInBrasilia, localDayOf, relativeDay, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useFolga } from '@/features/calendar/useFolga'
import { isStale, isInboxItem, capturedOn } from '@/features/inbox/inbox'
import { OrganizeDialog } from '@/features/inbox/OrganizeDialog'
import { splitCapture } from '@/features/inbox/QuickCapture'
import { useOpenItem } from '@/features/item/useOpenItem'
import { usePreference } from '@/features/prefs/usePreference'
import { MiniChecklist } from '@/features/routine/miniDone'
import { ForecastStrip, SkyIcon } from '@/features/weather/WeatherParts'
import { useWeather } from '@/features/weather/useWeather'
import { Big, NoCity, Row, Rows } from './novos-ui'
import { dayLabel, XBar, XCard, XEmpty } from './shared'

const NONE: never[] = []

/* ---------------- Caixa de entrada ---------------- */

const useInbox = () => ((useCollection('tasks').data ?? NONE) as Task[]).filter(isInboxItem).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
const capAgo = (t: Task) => {
  const n = Math.round((Date.parse(todayISO()) - Date.parse(capturedOn(t))) / 86400000)
  return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`
}

export function AnotarAgora() {
  const insert = useInsert('tasks')
  const [text, setText] = useState('')
  const [saved, setSaved] = useState(false)
  const send = (e: FormEvent) => {
    e.preventDefault()
    const p = splitCapture(text)
    if (!p) return
    insert.mutate({ title: p.title, notes: p.notes, area: 'inbox', status: 'pendente', position: Date.now() })
    setText('')
    setSaved(true)
  }
  return (
    <XCard page="inbox" title="Anotar agora">
      <form className="flex flex-col gap-2" onSubmit={send}>
        <textarea className="input" rows={2} value={text} onChange={(e) => (setText(e.target.value), setSaved(false))} placeholder="O que passou pela cabeça?" aria-label="Anotar na Caixa de entrada" />
        <span className="flex items-center gap-2">
          <Button type="submit" size="sm" disabled={!text.trim()}>
            Guardar
          </Button>
          {saved && (
            <small role="status" className="text-muted">
              Está na Caixa de entrada.
            </small>
          )}
        </span>
      </form>
    </XCard>
  )
}

function InboxList({ title, list, empty }: { title: string; list: Task[]; empty: string }) {
  const [item, setItem] = useState<Task | null>(null)
  return (
    <XCard page="inbox" title={title}>
      {list.length ? <Rows>{list.map((t) => <Row key={t.id} title={t.title} right={capAgo(t)} onClick={() => setItem(t)} label={`Organizar ${t.title}`} />)}</Rows> : <XEmpty>{empty}</XEmpty>}
      <OrganizeDialog item={item} onOpenChange={(o) => !o && setItem(null)} />
    </XCard>
  )
}
export const UltimasCapturas = () => <InboxList title="Últimas capturas" list={useInbox().slice(0, 5)} empty="Nada na Caixa de entrada." />
export function ParadosMais7() {
  const today = todayISO()
  return <InboxList title="Parados há mais de 7 dias" list={useInbox().filter((t) => isStale(t, today)).reverse().slice(0, 6)} empty="Nada parado há mais de 7 dias." />
}

export function OrganizarUm() {
  const list = useInbox().reverse()
  const [skip, setSkip] = useState(0)
  const [item, setItem] = useState<Task | null>(null)
  const t = list.length ? list[skip % list.length]! : null
  return (
    <XCard page="inbox" title="Organizar um por vez">
      {t ? (
        <div className="flex flex-col gap-2">
          <Big value={t.title} text sub={`registrado ${capAgo(t)} · ${(skip % list.length) + 1} de ${list.length}`} />
          <span className="flex gap-2">
            <Button size="sm" onClick={() => setItem(t)}>
              Organizar
            </Button>
            {list.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => setSkip((n) => n + 1)}>
                Ver outro
              </Button>
            )}
          </span>
        </div>
      ) : (
        <XEmpty>Tudo organizado.</XEmpty>
      )}
      <OrganizeDialog item={item} onOpenChange={(o) => !o && setItem(null)} />
    </XCard>
  )
}

export function QuantosEsperam() {
  const list = useInbox()
  const today = todayISO()
  const old = list.filter((t) => isStale(t, today)).length
  return (
    <XCard page="inbox" title="Quantos esperam">
      <Big value={list.length} sub={list.length === 1 ? 'coisa para organizar' : 'coisas para organizar'} />
      {old > 0 && <small className="text-muted">{old} há mais de 7 dias</small>}
    </XCard>
  )
}

/* ---------------- Calendário ---------------- */

const useDayItems = (iso: string) => calendarItemsOn(useCalendarData().data, iso, null)

export function ClimaAgenda() {
  const today = todayISO()
  const { weather, day, hasCity } = useWeather()
  const items = useDayItems(today).filter((i) => (i.kind === 'event' || i.kind === 'task') && i.start)
  const d = day(today)
  const at = (hm: string) => d?.hours.find((h) => h.time.slice(0, 2) === hm.slice(0, 2))
  return (
    <XCard page="calendario" title="Clima e agenda" search={{ visao: 'dia' }}>
      {!hasCity ? (
        <NoCity />
      ) : !weather || !d ? (
        <XEmpty>Sem a previsão agora.</XEmpty>
      ) : (
        <div className="flex flex-col gap-2.5">
          <Big value={`${weather.temp}°`} sub={`${SKY_LABELS[skyKind(d.code)]} · ${d.min}° a ${d.max}°`} />
          {items.length > 0 && (
            <Rows>
              {items.map((i) => {
                const h = at(i.start!)
                return <Row key={i.key} title={i.title} left={formatHM(i.start)} right={h && <><SkyIcon code={h.code} className="h-3.5 w-3.5" /> {Math.round(h.temp)}°</>} />
              })}
            </Rows>
          )}
          <ForecastStrip days={5} />
        </div>
      )}
    </XCard>
  )
}

export function MiniRotinasHoje() {
  const minis = (useCollection('mini_routines').data ?? NONE) as MiniRoutine[]
  const { items } = useRoutineForDay(todayISO())
  const ids = [...new Set(items.flatMap((x) => (x.block.steps ?? []).flatMap((s) => (s.miniId ? [s.miniId] : []))))]
  const list = ids.flatMap((id) => minis.filter((m) => m.id === id))
  return (
    <XCard page="calendario" title="Mini rotinas de hoje" to={pageByKey('montar-rotina')!.path}>
      {list.length ? (
        <div className="flex flex-col gap-3">
          {list.map((m) => (
            <section key={m.id} aria-label={m.title}>
              <h3 className="xn-h">{m.title}</h3>
              <MiniChecklist mini={m} minis={minis} compact />
            </section>
          ))}
        </div>
      ) : (
        <XEmpty>Nenhuma mini rotina marcada para hoje.</XEmpty>
      )}
    </XCard>
  )
}

const inDays = (iso: string) => {
  const n = Math.round((Date.parse(iso) - Date.parse(todayISO())) / 86400000)
  return n === 0 ? 'é hoje' : n === 1 ? 'é amanhã' : `faltam ${n} dias`
}

export function ProximaFolga() {
  const today = todayISO()
  const next = [...useFolga().prefs.dates].sort().filter((d) => d >= today)
  return (
    <XCard page="calendario" title="Próxima folga">
      {next.length ? <Big value={dayLabel(next[0]!)} text sub={inDays(next[0]!)} /> : <XEmpty>Nenhuma folga marcada. Marque os dias no Calendário.</XEmpty>}
      {next.length > 1 && <small className="text-muted">Depois: {next.slice(1, 4).map(dayLabel).join(' · ')}</small>}
    </XCard>
  )
}

type Picks = { eventId: string | null; habitId: string | null; focus: { date: string; taskId: string } | null }
const PICKS: Picks = { eventId: null, habitId: null, focus: null }
const usePicks = () => usePreference<Picks>('dashboard-escolhas', PICKS)

function Pick({ label, value, onChange, options, empty }: { label: string; value: string; onChange: (v: string) => void; options: { id: string; name: string }[]; empty?: string }) {
  return (
    <select className="xb-select" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {empty && <option value="">{empty}</option>}
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </select>
  )
}

export function ContagemRegressiva() {
  const today = todayISO()
  const { value, save } = usePicks()
  const events = (useCollection('events').data ?? NONE).filter((e) => !e.recurrence && e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 40)
  const e = events.find((x) => x.id === value.eventId) ?? events[0]
  return (
    <XCard page="calendario" title="Contagem regressiva">
      {e ? (
        <div className="flex flex-col items-start gap-2">
          <Big value={inDays(e.date)} sub={`${e.title} · ${dayLabel(e.date)}`} />
          {events.length > 1 && <Pick label="Contar para" value={e.id} onChange={(id) => save({ eventId: id })} options={events.map((x) => ({ id: x.id, name: `${x.title} (${dateShort(x.date)})` }))} />}
        </div>
      ) : (
        <XEmpty>Nenhum compromisso marcado para os próximos dias.</XEmpty>
      )}
    </XCard>
  )
}

export function HorasLivres() {
  const items = useDayItems(todayISO())
  const from = Math.max(7 * 60, hourInBrasilia() * 60 + new Date().getMinutes())
  const end = 22 * 60
  const slots = from < end ? freeSlots(layoutDay(items), from, end) : []
  const total = slots.reduce((n, s) => n + s.to - s.from, 0)
  return (
    <XCard page="calendario" title="Horas livres de hoje" search={{ visao: 'dia' }}>
      {slots.length ? (
        <div className="flex flex-col gap-2">
          <Big value={durationLabel(total)} sub="livres até as 22h" />
          <Rows>{slots.map((s) => <Row key={s.from} title={`${formatHM(fromMinutes(s.from))} às ${formatHM(fromMinutes(s.to))}`} right={durationLabel(s.to - s.from)} />)}</Rows>
        </div>
      ) : (
        <XEmpty>{from >= end ? 'O dia já está terminando.' : 'Sem horário livre de 30 minutos ou mais até as 22h.'}</XEmpty>
      )}
    </XCard>
  )
}

/* ---------------- Hábitos ---------------- */

function useHabits() {
  const habits = ((useCollection('habits').data ?? NONE) as Habit[]).filter((h) => !h.archived).sort((a, b) => a.position - b.position)
  const logs = (useCollection('habit_logs').data ?? NONE) as HabitLog[]
  return { habits, logs }
}
const colorOf = (h: Pick<Habit, 'pillar'>) => (h.pillar ? pillarVar(h.pillar) : 'var(--v-no-pillar)')

export function HabitosFaltam() {
  const today = todayISO()
  const { items } = useHabitsForDay(today)
  const toggle = useToggleHabit()
  const left = items.filter((x) => !x.log?.done)
  return (
    <XCard page="habitos" title="Só os que faltam hoje">
      {left.length ? (
        <Rows>{left.map(({ habit, log }) => <Row key={habit.id} color={colorOf(habit)} title={habit.name} left={<Checkbox checked={false} onChange={() => toggle(habit.id, today, log?.id ?? null, true)} label={`Marcar: ${habit.name}`} />} />)}</Rows>
      ) : (
        <XEmpty>{items.length ? 'Tudo feito hoje.' : 'Nenhum hábito para hoje.'}</XEmpty>
      )}
    </XCard>
  )
}

const short = (s: Parameters<typeof streakLabel>[0]) => streakLabel(s).replace('sequência de ', '')

export function MaiorSequencia() {
  const today = todayISO()
  const { habits, logs } = useHabits()
  const list = habits.map((h) => ({ h, s: streakOf(h, doneDates(logs, h.id), today) })).filter((x) => x.s.value > 0).sort((a, b) => b.s.value - a.s.value)
  return (
    <XCard page="habitos" title="Maior sequência">
      {list[0] ? (
        <div className="flex flex-col gap-2">
          <Big value={short(list[0].s)} sub={list[0].h.name} />
          {list.length > 1 && <Rows>{list.slice(1, 4).map((x) => <Row key={x.h.id} color={colorOf(x.h)} title={x.h.name} right={short(x.s)} />)}</Rows>}
        </div>
      ) : (
        <XEmpty>Nenhuma sequência agora. Marque um hábito para começar.</XEmpty>
      )}
    </XCard>
  )
}

export function MesEmLinhas() {
  const today = todayISO()
  const { habits, logs } = useHabits()
  const days = daysBetween(`${today.slice(0, 7)}-01`, monthEndOf(today))
  return (
    <XCard page="habitos" title="Mês em linhas">
      {habits.length ? (
        <ul className="xn-months">
          {habits.slice(0, 8).map((h) => {
            const done = doneDates(logs, h.id)
            const n = days.filter((d) => done.has(d)).length
            return (
              <li key={h.id} style={{ '--p': colorOf(h) } as CSSProperties}>
                <span className="xn-months-h">
                  <b>{h.name}</b>
                  <small>{n === 1 ? '1 dia' : `${n} dias`}</small>
                </span>
                <span className="xn-run" role="img" aria-label={`${h.name}: ${n} de ${days.length} dias no mês`} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                  {days.map((d, i) => (
                    <i key={d} className={cn(done.has(d) && 'is-on', done.has(d) && !done.has(days[i - 1] ?? '') && 'is-l', done.has(d) && !done.has(days[i + 1] ?? '') && 'is-r')} />
                  ))}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <XEmpty>Nenhum hábito ainda.</XEmpty>
      )}
    </XCard>
  )
}

export function HabitoDestaque() {
  const today = todayISO()
  const { value, save } = usePicks()
  const { habits, logs } = useHabits()
  const toggle = useToggleHabit()
  const h = habits.find((x) => x.id === value.habitId) ?? habits[0]
  if (!h) return <XCard page="habitos" title="Um hábito em destaque"><XEmpty>Nenhum hábito ainda.</XEmpty></XCard>
  const done = doneDates(logs, h.id)
  const c = completion(h, done, `${today.slice(0, 7)}-01`, today, today)
  const log = logs.find((l) => l.habitId === h.id && l.date === today)
  const s = streakOf(h, done, today)
  return (
    <XCard page="habitos" title="Um hábito em destaque">
      <div className="flex flex-col gap-2.5">
        <span className="flex items-center gap-2.5">
          <Checkbox checked={!!log?.done} onChange={(v) => toggle(h.id, today, log?.id ?? null, v)} label={`Marcar hoje: ${h.name}`} />
          <Big value={h.name} text sub={s.value ? streakLabel(s) : 'sem sequência agora'} />
        </span>
        <XBar pct={c.expected ? (c.done / c.expected) * 100 : 0} color={colorOf(h)} label={`${h.name}: ${c.done} de ${c.expected} no mês`} />
        <small className="text-muted">
          {c.done} de {c.expected} no mês até hoje
        </small>
        {habits.length > 1 && <Pick label="Hábito em destaque" value={h.id} onChange={(id) => save({ habitId: id })} options={habits.map((x) => ({ id: x.id, name: x.name }))} />}
      </div>
    </XCard>
  )
}

export function SemanaPassada() {
  const today = todayISO()
  const { habits, logs } = useHabits()
  const sum = (from: string, to: string) =>
    habits.reduce(
      (n, h) => {
        const c = completion(h, doneDates(logs, h.id), from, to, to)
        return { done: n.done + c.done, expected: n.expected + c.expected }
      },
      { done: 0, expected: 0 },
    )
  const start = weekStartOf(today)
  const now = sum(start, today)
  // a semana passada até o mesmo dia, para a comparação ser justa
  const before = sum(addDaysISO(start, -7), addDaysISO(today, -7))
  const diff = now.done - before.done
  const row = (label: string, x: { done: number; expected: number }) => (
    <div className="xb-barrow">
      <span className="flex justify-between text-sm">
        <b>{label}</b>
        <span>
          {x.done} de {x.expected}
        </span>
      </span>
      <XBar pct={x.expected ? (x.done / x.expected) * 100 : 0} label={`${label}: ${x.done} de ${x.expected}`} />
    </div>
  )
  return (
    <XCard page="habitos" title="Semana x semana passada">
      {habits.length ? (
        <div className="flex flex-col gap-2.5">
          {row('Esta semana', now)}
          {row('Semana passada', before)}
          <small className="text-muted">
            {diff === 0 ? 'Igual' : `${Math.abs(diff)} ${diff > 0 ? 'a mais' : 'a menos'}`} até o mesmo dia da semana
          </small>
        </div>
      ) : (
        <XEmpty>Nenhum hábito ainda.</XEmpty>
      )}
    </XCard>
  )
}

/* ---------------- Pendências ---------------- */

function useOpenTasks() {
  const tasks = (useTasks().data ?? NONE) as Task[]
  return sortTasksForDisplay(tasks.filter((t) => isOpen(t) && t.area !== 'inbox'), todayISO())
}
const taskColor = (t: Task) => (t.pillar ? pillarVar(t.pillar) : 'var(--v-no-pillar)')

function TaskRows({ list }: { list: Task[] }) {
  const toggle = useToggleTask()
  const open = useOpenItem()
  return (
    <Rows>
      {list.map((t) => (
        <Row key={t.id} color={taskColor(t)} title={t.title} right={t.dueDate ? (relativeDay(t.dueDate) ?? dateShort(t.dueDate)) : null} left={<Checkbox checked={!isOpen(t)} onChange={(v) => toggle(t, v)} label={`Concluir: ${t.title}`} />} onClick={() => open('tarefa', t.id)} />
      ))}
    </Rows>
  )
}
const Pend = ({ title, children }: { title: string; children: ReactNode }) => (
  <XCard page="pendencias" title={title}>
    {children}
  </XCard>
)

export function TresPrioridades() {
  const rank = { alta: 0, media: 1, baixa: 2 } as Record<string, number>
  const list = useOpenTasks().map((t, i) => ({ t, i })).sort((a, b) => (rank[a.t.priority ?? ''] ?? 1.5) - (rank[b.t.priority ?? ''] ?? 1.5) || a.i - b.i).slice(0, 3).map((x) => x.t)
  return <Pend title="Só 3 prioridades">{list.length ? <TaskRows list={list} /> : <XEmpty>Nenhuma pendência aberta.</XEmpty>}</Pend>
}

export function PendenciasPorPilar() {
  const list = useOpenTasks()
  const rows = [...pillarList().map((p) => ({ name: PILLARS[p.key].name, color: pillarVar(p.key), n: list.filter((t) => t.pillar === p.key).length })), { name: 'Sem pilar', color: 'var(--v-no-pillar)', n: list.filter((t) => !t.pillar).length }].filter((r) => r.n)
  const top = Math.max(1, ...rows.map((r) => r.n))
  return (
    <Pend title="Pendências por pilar">
      {rows.length ? (
        <div className="flex flex-col gap-2">
          {rows.map((r) => (
            <div key={r.name} className="xb-barrow">
              <span className="flex justify-between text-sm">
                <b>{r.name}</b>
                <span>{r.n}</span>
              </span>
              <XBar pct={(r.n / top) * 100} color={r.color} label={`${r.name}: ${r.n}`} />
            </div>
          ))}
        </div>
      ) : (
        <XEmpty>Nenhuma pendência aberta.</XEmpty>
      )}
    </Pend>
  )
}

export function SemPrazo() {
  const list = useOpenTasks().filter((t) => !t.dueDate)
  return <Pend title="Pendências sem prazo">{list.length ? <TaskRows list={list.slice(0, 6)} /> : <XEmpty>Todas têm prazo.</XEmpty>}</Pend>
}

export function ConcluidasSemana() {
  const today = todayISO()
  const start = weekStartOf(today)
  const list = ((useTasks().data ?? NONE) as Task[]).filter((t) => t.status === 'concluido' && t.completedAt && localDayOf(t.completedAt) >= start).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
  return (
    <Pend title="Concluídas na semana">
      <Big value={list.length} sub={list.length === 1 ? 'pendência concluída' : 'pendências concluídas'} />
      {list.length > 0 && <Rows>{list.slice(0, 4).map((t) => <Row key={t.id} color={taskColor(t)} title={t.title} right={dateShort(localDayOf(t.completedAt!))} />)}</Rows>}
    </Pend>
  )
}

export function FocoDoDia() {
  const today = todayISO()
  const { value, save } = usePicks()
  const all = (useTasks().data ?? NONE) as Task[]
  const open = useOpenTasks()
  const id = value.focus?.date === today ? value.focus.taskId : ''
  const t = all.find((x) => x.id === id)
  return (
    <Pend title="Foco do dia">
      <div className="flex flex-col gap-2">
        {t ? <TaskRows list={[t]} /> : <XEmpty>{open.length ? 'Escolha uma pendência para hoje.' : 'Nenhuma pendência aberta.'}</XEmpty>}
        {open.length > 0 && <Pick label="Foco do dia" value={open.some((x) => x.id === id) ? id : ''} empty={t ? 'Trocar o foco' : 'Escolher o foco'} onChange={(v) => save({ focus: v ? { date: today, taskId: v } : null })} options={open.slice(0, 60).map((x) => ({ id: x.id, name: x.title }))} />}
      </div>
    </Pend>
  )
}

