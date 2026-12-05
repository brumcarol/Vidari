import { Flag } from 'lucide-react'
import type { Goal } from '@/domain/entities'

/** Os pontos de checagem como bandeirinhas na barra: cheia quando já chegou, vazada quando ainda falta. */
export function GoalFlags({ goal, current, target }: { goal: Goal; current: number | null; target: number | null }) {
  const ms = (goal.milestones ?? []).filter((m) => target && m.value > 0 && m.value < target)
  if (!ms.length || !target) return null
  return (
    <ul className="goal-flags" aria-label={`Pontos de checagem de ${goal.title}`}>
      {ms.map((m) => {
        const done = (current ?? 0) >= m.value
        return (
          <li key={m.id} className={done ? 'is-done' : undefined} style={{ left: `${(m.value / target) * 100}%` }} title={`${m.label || 'Ponto de checagem'}: ${m.value}`} aria-label={`${m.label || 'Ponto de checagem'} em ${m.value}${done ? ', alcançado' : ''}`}>
            <Flag aria-hidden />
          </li>
        )
      })}
    </ul>
  )
}

export function NextCheckpoint({ goal, current, unit }: { goal: Goal; current: number | null; unit?: string | null }) {
  const next = [...(goal.milestones ?? [])].sort((a, b) => a.value - b.value).find((m) => (current ?? 0) < m.value)
  if (!next) return null
  return (
    <span className="goal-next">
      <Flag aria-hidden /> Próximo ponto: <b>{next.value}{unit ? ` ${unit}` : ''}</b>
      {next.label ? ` · ${next.label}` : ''}
    </span>
  )
}
