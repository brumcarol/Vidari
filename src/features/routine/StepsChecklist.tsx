import { useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { durationLabel, nodeDone, type StepNode } from '@/domain/mini-routines'
import { cn } from '@/lib/cn'
import { pillarStyle } from '../calendar/shared'

/** Passos de uma atividade, com check em cada um. Mini rotinas abrem e fecham. */
export function StepsChecklist({ nodes, done, disabled, onToggle, label }: { nodes: StepNode[]; done: Set<string>; disabled?: boolean; onToggle: (n: StepNode, v: boolean) => void; label: string }) {
  return (
    <ul className="steps-check" aria-label={label}>
      {nodes.map((n) => (
        <StepItem key={n.key} n={n} done={done} disabled={disabled} onToggle={onToggle} />
      ))}
    </ul>
  )
}

function StepItem({ n, done, disabled, onToggle }: { n: StepNode; done: Set<string>; disabled?: boolean; onToggle: (n: StepNode, v: boolean) => void }) {
  const [open, setOpen] = useState(false)
  const isDone = nodeDone(n, done)
  const isMini = n.children.length > 0
  const count = isMini ? `${countDone(n, done)} de ${countLeaves(n)}` : ''
  return (
    <li className={cn('step-item', isDone && 'is-done')} style={n.pillar ? pillarStyle(n.pillar) : undefined}>
      <span className="step-line">
        <button type="button" role="checkbox" aria-checked={isDone} aria-label={`${isMini ? 'Mini rotina feita' : 'Passo feito'}: ${n.title}`} disabled={disabled} className={cn('step-box', isDone && 'is-on')} onClick={() => onToggle(n, !isDone)}>
          {isDone && <Check className="h-3 w-3" />}
        </button>
        {isMini ? (
          <button type="button" className="step-title is-mini" aria-expanded={open} onClick={() => setOpen(!open)}>
            {n.title}
            <span className="step-meta">mini rotina · {count}</span>
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
        ) : (
          <span className="step-title">{n.title}</span>
        )}
        {n.product && <span className="step-product">{n.product}</span>}
        {n.minutes > 0 && <span className="dur-chip">{durationLabel(n.minutes)}</span>}
      </span>
      {isMini && open && <StepsChecklist nodes={n.children} done={done} disabled={disabled} onToggle={onToggle} label={`Passos de ${n.title}`} />}
    </li>
  )
}

const countLeaves = (n: StepNode): number => (n.children.length ? n.children.reduce((a, c) => a + countLeaves(c), 0) : 1)
const countDone = (n: StepNode, done: Set<string>): number => (n.children.length ? n.children.reduce((a, c) => a + countDone(c, done), 0) : done.has(n.key) ? 1 : 0)
export const leafCount = (nodes: StepNode[]) => nodes.reduce((a, n) => a + countLeaves(n), 0)
export const leafDoneCount = (nodes: StepNode[], done: Set<string>) => nodes.reduce((a, n) => a + countDone(n, done), 0)
