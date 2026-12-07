import type { ReactNode } from 'react'
import { Checkbox } from '@/design-system/components'
import type { HouseRoom, HouseTask } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { PeekPencil } from '../calendar/ItemPencil'

export const HOUSE_STYLE = { '--p': 'var(--v-no-pillar)' } as React.CSSProperties

/** A cor do cômodo da tarefa (escolhida no Catálogo), se tiver. */
export const roomColor = (rooms: HouseRoom[], task: Pick<HouseTask, 'roomId'>) => rooms.find((r) => r.id === task.roomId)?.color ?? null

/** Uma tarefa da casa com check (Casa e Rotina da casa). O nome abre a mini página da tarefa. */
export function HouseCheckItem({ task, done, late, meta, color, onToggle, onOpen, compact }: { task: HouseTask; done: boolean; late?: boolean; meta?: ReactNode; color?: string | null; onToggle: (v: boolean) => void; onOpen: () => void; compact?: boolean }) {
  return (
    <div className={cn('week-item house-item', done && 'is-done', late && 'is-late', compact && 'is-compact')} style={color ? ({ '--p': color } as React.CSSProperties) : HOUSE_STYLE}>
      <Checkbox checked={done} onChange={onToggle} label={`Concluir: ${task.title}`} />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <button type="button" className="week-item-title text-left" onClick={onOpen}>
          {task.title}
        </button>
        {meta && <span className="house-item-meta">{meta}</span>}
      </div>
      <PeekPencil tipo="casa" id={task.id} title={task.title} />
    </div>
  )
}
