import { Checkbox } from '@/design-system/components'
import type { MiniRoutine } from '@/domain/entities'
import { leafKeys, nodeDone, stepTree, toggleStep, type StepNode } from '@/domain/mini-routines'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'

type DonePref = { date: string; done: string[] }

/**
 * O que ela já fez de uma mini rotina hoje. Fica guardado por dia: no dia seguinte começa de novo.
 * (Os checks das atividades da rotina continuam na própria atividade, como antes.)
 */
export function useMiniDone(mini: MiniRoutine | null | undefined, minis: MiniRoutine[]) {
  const today = todayISO()
  const pref = usePreference<DonePref>(`mini-feito:${mini?.id ?? 'x'}`, { date: today, done: [] })
  const tree: StepNode[] = mini ? stepTree(mini.steps, minis) : []
  const all = leafKeys(tree)
  const current = pref.value.date === today ? pref.value.done.filter((k) => all.includes(k)) : []
  const done = new Set(current)
  return {
    tree,
    total: all.length,
    count: current.length,
    isDone: (n: StepNode) => nodeDone(n, done),
    toggle: (n: StepNode, v: boolean) => pref.save({ date: today, done: toggleStep(tree, current, n, v).stepsDone }),
    reset: () => pref.save({ date: today, done: [] }),
  }
}

/** A lista de passos com a caixinha de feito; as mini rotinas de dentro aparecem com os passos delas. */
export function MiniChecklist({ mini, minis, compact }: { mini: MiniRoutine; minis: MiniRoutine[]; compact?: boolean }) {
  const d = useMiniDone(mini, minis)
  const row = (n: StepNode, depth: number) => (
    <li key={n.key} className={cn('mini-check', d.isDone(n) && 'is-done', depth > 0 && 'is-inner')}>
      <Checkbox checked={d.isDone(n)} label={`${n.children.length ? 'Mini rotina feita' : 'Passo feito'}: ${n.title}`} onChange={(v) => d.toggle(n, v)} />
      <span className="mini-check-name">
        {n.title}
        {!compact && n.product && <span className="text-muted"> · {n.product}</span>}
      </span>
      {!compact && n.minutes > 0 && <span className="text-xs text-muted">{n.minutes} min</span>}
      {n.children.length > 0 && <ol className="mini-check-list">{n.children.map((c) => row(c, depth + 1))}</ol>}
    </li>
  )
  if (!d.tree.length) return <p className="m-0 text-sm text-muted">Sem passos ainda.</p>
  return <ol className="mini-check-list">{d.tree.map((n) => row(n, 0))}</ol>
}
