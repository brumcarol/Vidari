import { useMemo, useState, type CSSProperties } from 'react'
import { CheckCircle2, Clock, Flame, Target, TrendingUp } from 'lucide-react'
import type { StudyTopic } from '@/domain/entities'
import { isDone, STUDY_COLOR } from '@/domain/studies'
import { hoursLabel, minutesByDay, studyStreak, weeklyMinutes } from '@/domain/study-progress'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import type { StudyData } from './data'
import { useStudySessions } from './StudyCalendar'

/**
 * Acompanhamento (F6): horas por semana (as sessões feitas do Calendário de Estudos), a meta da semana e a sequência de dias,
 * em cima da tabela de sempre. Só conta as sessões dos tópicos (ou dos idiomas/categorias) desta página.
 */
export function StudyProgress({ data, topics, scope, label, color = STUDY_COLOR, compact }: { data: StudyData; topics: StudyTopic[]; scope: string; label: string; color?: string; compact?: boolean }) {
  const [chart, setChart] = useState(!compact)
  const { sessions, logs } = useStudySessions()
  const goal = usePreference<{ hours: number }>(`estudos-meta:${scope}`, { hours: 0 })
  const [editing, setEditing] = useState(false)
  const today = todayISO()
  const { weeks, streak, avg } = useMemo(() => {
    const ids = new Set(topics.map((t) => t.id))
    const groups = new Set<string>()
    for (const t of topics) {
      if (!t.groupId) continue
      groups.add(t.groupId)
      const g = data.groupById.get(t.groupId)
      if (g?.parentId) groups.add(g.parentId)
    }
    const mine = sessions.filter((s) => (s.studyTopicId && ids.has(s.studyTopicId)) || (s.studyGroupId && groups.has(s.studyGroupId)))
    const byDay = minutesByDay(mine, logs)
    const weeks = weeklyMinutes(byDay, today, 8)
    return { weeks, streak: studyStreak(byDay, today), avg: Math.round(weeks.reduce((s, w) => s + w.minutes, 0) / weeks.length) }
  }, [topics, sessions, logs, data.groupById, today])
  const goalMin = Math.round((goal.value.hours || 0) * 60)
  const cur = weeks[weeks.length - 1]?.minutes ?? 0
  const max = Math.max(goalMin, ...weeks.map((w) => w.minutes), 60)
  const done = topics.filter((t) => isDone(t.status)).length
  return (
    <section className={compact ? 'es-prog is-compact' : 'es-prog'} aria-label={`Progresso de ${label}`} style={{ '--c': color } as CSSProperties}>
      <div className="es-prog-stats">
        <div className="es-prog-stat">
          <span className="es-prog-si" aria-hidden>
            <Clock />
          </span>
          <small>Esta semana</small>
          <b>{hoursLabel(cur)}</b>
          {goalMin > 0 && <span className="text-xs text-muted">de {hoursLabel(goalMin)} ({Math.min(100, Math.round((cur / goalMin) * 100))}%)</span>}
        </div>
        <div className="es-prog-stat">
          <span className="es-prog-si" aria-hidden>
            <Flame />
          </span>
          <small>Sequência</small>
          <b>{streak === 1 ? '1 dia' : `${streak} dias`}</b>
        </div>
        <div className="es-prog-stat">
          <span className="es-prog-si" aria-hidden>
            <TrendingUp />
          </span>
          <small>Média por semana</small>
          <b>{hoursLabel(avg)}</b>
        </div>
        <div className="es-prog-stat">
          <span className="es-prog-si" aria-hidden>
            <CheckCircle2 />
          </span>
          <small>Concluídos</small>
          <b>
            {done} de {topics.length}
          </b>
        </div>
        {compact && (
          <button type="button" className="chip chip-sm" aria-pressed={chart} onClick={() => setChart(!chart)}>
            {chart ? 'Esconder o gráfico' : 'Ver o gráfico'}
          </button>
        )}
        <div className="es-prog-goal">
          {editing ? (
            <label className="flex items-center gap-1.5 text-sm">
              Meta por semana
              <input
                type="number"
                className="input w-20"
                min={0}
                max={80}
                step={0.5}
                autoFocus
                defaultValue={goal.value.hours || ''}
                aria-label="Meta de horas por semana"
                onBlur={(e) => {
                  goal.save({ hours: Math.max(0, Math.min(80, Number(e.target.value) || 0)) })
                  setEditing(false)
                }}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
              h
            </label>
          ) : (
            <button type="button" className="chip chip-sm" onClick={() => setEditing(true)}>
              <Target className="h-3.5 w-3.5" /> {goalMin ? `Meta: ${hoursLabel(goalMin)} por semana` : 'Pôr uma meta de horas'}
            </button>
          )}
        </div>
      </div>
      {chart && (
      <figure className="es-prog-chart" aria-label={`Horas estudadas por semana, últimas 8 semanas`}>
        <div className="es-prog-cols">
          {goalMin > 0 && <span className="es-prog-goalline" style={{ bottom: `${(goalMin / max) * 100}%` }} aria-hidden title={`Meta: ${hoursLabel(goalMin)}`} />}
          {weeks.map((w, i) => {
            const last = i === weeks.length - 1
            const [, m, d] = w.start.split('-')
            return (
              <div key={w.start} className="es-prog-col" title={`Semana de ${d}/${m}: ${hoursLabel(w.minutes)}`}>
                {(last || w.minutes === Math.max(...weeks.map((x) => x.minutes))) && w.minutes > 0 && <span className="es-prog-val">{hoursLabel(w.minutes)}</span>}
                <i className={last ? 'is-now' : undefined} style={{ height: `${(w.minutes / max) * 100}%` }} />
              </div>
            )
          })}
        </div>
        <div className="es-prog-x" aria-hidden>
          {weeks.map((w, i) => {
            const [, m, d] = w.start.split('-')
            return <span key={w.start}>{i === weeks.length - 1 ? 'esta' : `${d}/${m}`}</span>
          })}
        </div>
        <table className="sr-only">
          <caption>Horas por semana</caption>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.start}>
                <th scope="row">Semana de {w.start.split('-').reverse().join('/')}</th>
                <td>{hoursLabel(w.minutes)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
      )}
    </section>
  )
}
