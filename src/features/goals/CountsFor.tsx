import { Target } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import type { GoalMeasure } from '@/domain/entities'
import { goalsCountingFrom } from '@/domain/goals'

/** Etiqueta "Conta para a meta …" dentro do hábito / atividade que alimenta uma meta. */
export function CountsFor({ kind, refId }: { kind: GoalMeasure['kind']; refId: string | null | undefined }) {
  const goals = useCollection('goals').data ?? []
  const list = refId ? goalsCountingFrom(goals, kind, refId) : []
  if (!list.length) return null
  return (
    <p className="m-0 flex flex-wrap items-center gap-1.5 text-xs text-muted">
      <Target className="h-3.5 w-3.5" aria-hidden />
      Conta para {list.length === 1 ? 'a meta' : 'as metas'}:
      {list.map((g) => (
        <span key={g.id} className="tag">
          {g.title}
        </span>
      ))}
    </p>
  )
}
