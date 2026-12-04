import type { ReactNode } from 'react'
import { Checkbox } from '@/design-system/components'
import type { HouseTask } from '@/domain/entities'
import { cn } from '@/lib/cn'

export const HOUSE_STYLE = { '--p': 'var(--v-no-pillar)' } as React.CSSProperties

/** Uma tarefa da casa com check (Casa e Rotina da casa). O nome abre a mini página da tarefa. */
export function HouseCheckItem({ task, done, late, meta, onToggle, onOpen, compact }: { task: HouseTask; done: boolean; late?: boolean; meta?: ReactNode; onToggle: (v: boolean) => void; onOpen: () => void; compact?: boolean }) {
  return (
    <div className={cn('week-item house-item', done && 'is-done', late && 'is-late', compact && 'is-compact')} style={HOUSE_STYLE}>
      <Checkbox checked={done} onChange={onToggle} label={`Concluir: ${task.title}`} />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <button type="button" className="week-item-title text-left" onClick={onOpen}>
          {task.title}
        </button>
        {meta && <span className="house-item-meta">{meta}</span>}
      </div>
    </div>
  )
}
