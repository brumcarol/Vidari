import { useEffect } from 'react'
import { Check, Flag } from 'lucide-react'
import { toast } from '@/design-system/components/Toaster'
import type { Goal } from '@/domain/entities'
import { checkpointsOf } from '@/domain/goals'
import { cn } from '@/lib/cn'

const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

/** Os pontos já alcançados de cada meta, para comemorar só quando um ponto novo é alcançado (nunca ao abrir a página). */
const seen = new Map<string, Set<string>>()
function useCelebrate(goal: Goal, done: { id: string; value: number; label?: string | null }[]) {
  const key = done.map((m) => m.id).join('|')
  useEffect(() => {
    const before = seen.get(goal.id)
    seen.set(goal.id, new Set(done.map((m) => m.id)))
    const fresh = before && done.filter((m) => !before.has(m.id))
    if (fresh?.length) toast({ message: `Ponto de checagem alcançado: ${fresh.map((m) => m.label || num(m.value)).join(', ')} 🎉` })
    // só importa quais pontos estão feitos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal.id, key])
}

/** Os pontos de checagem como bolinhas na barra, com o número e o nome: cheia quando já chegou, vazada quando ainda falta. */
export function GoalFlags({ goal, current, target }: { goal: Goal; current: number | null; target: number | null }) {
  const ms = checkpointsOf(goal, current, target)
  useCelebrate(goal, ms.filter((m) => m.done))
  if (!ms.length || !target) return null
  /** a distância até o ponto mais perto (em % da barra): com pouco espaço, fica só o número e o nome está nas etiquetas embaixo */
  const gap = (i: number) => Math.min(...[ms[i - 1], ms[i + 1]].map((n) => (n ? (Math.abs(n.value - ms[i]!.value) / target) * 100 : 100)))
  return (
    <ul className="goal-dots" aria-label={`Pontos de checagem de ${goal.title}`}>
      {ms.map((m, i) => {
        const pct = (m.value / target) * 100
        const name = m.label || 'Ponto de checagem'
        return (
          <li key={m.id} className={cn(m.done && 'is-done', pct > 85 && 'is-end', pct < 12 && 'is-start')} style={{ left: `${pct}%` }} title={`${name}: ${num(m.value)}`} aria-label={`${name} em ${num(m.value)}${m.done ? ', alcançado' : ''}`}>
            <em aria-hidden className={gap(i) < 15 ? 'is-tight' : gap(i) < 45 ? 'is-near' : undefined}>
              {num(m.value)}
              {m.label && <span> · {m.label}</span>}
            </em>
            <i aria-hidden />
          </li>
        )
      })}
    </ul>
  )
}

/** Embaixo da barra: o que já foi alcançado e quanto falta para os próximos pontos. */
export function NextCheckpoint({ goal, current, target, unit, onAdd }: { goal: Goal; current: number | null; target: number | null; unit?: string | null; /** abre a meta para pôr mais um ponto */ onAdd?: () => void }) {
  const ms = checkpointsOf(goal, current, target)
  if (!ms.length) return null
  return (
    <ul className="goal-ms-chips" aria-label="Pontos de checagem">
      {ms.map((m) => (
        <li key={m.id} className={m.done ? 'is-hit' : undefined}>
          {m.done ? <Check aria-hidden /> : <Flag aria-hidden />}
          {m.done ? `${m.label || num(m.value)}, alcançado` : `${m.left === 1 ? 'falta' : 'faltam'} ${num(m.left)}${unit ? ` ${unit}` : ''} para ${m.label ? `“${m.label}”` : num(m.value)}`}
        </li>
      ))}
      {onAdd && (
        <li className="is-add">
          <button type="button" onClick={onAdd}>
            + ponto
          </button>
        </li>
      )}
    </ul>
  )
}
