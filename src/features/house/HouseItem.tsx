import type { ReactNode } from 'react'
import { Checkbox } from '@/design-system/components'
import type { HouseRoom, HouseTask } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { useTaskIcons } from './taskIcons'
import { PeekPencil } from '../calendar/ItemPencil'

export const HOUSE_STYLE = { '--p': 'var(--v-no-pillar)' } as React.CSSProperties

/** A cor do cômodo da tarefa (escolhida no Catálogo), se tiver. */
export const roomColor = (rooms: HouseRoom[], task: Pick<HouseTask, 'roomId'>) => rooms.find((r) => r.id === task.roomId)?.color ?? null

const FREQ = { diario: 'diária', semanal: 'semanal', mensal: 'mensal' } as const

/** Etiqueta pequena: diária, semanal ou mensal. */
export function FreqTag({ frequency }: { frequency: HouseTask['frequency'] }) {
  return <span className={`freq-tag is-${frequency}`}>{FREQ[frequency]}</span>
}

/** Uma tarefa da casa com check (Casa e Rotina da casa). O nome abre a mini página da tarefa. */
export function HouseCheckItem({ task, done, late, meta, color, onToggle, onOpen, compact, handle, row, times, lead, kind = 'casa' }: { /** o desenho no quadradinho (o ícone do cômodo) */ lead?: React.ReactNode; kind?: 'casa' | 'beleza'; task: Pick<HouseTask, 'id' | 'title' | 'frequency'>; done: boolean; late?: boolean; meta?: ReactNode; times?: { done: number; per: number }; color?: string | null; onToggle: (v: boolean) => void; onOpen: () => void; compact?: boolean; handle?: ReactNode; row?: { 'data-reorder-id': string; className: string | false | undefined } }) {
  const pic = useTaskIcons()(task.id) ?? lead
  return (
    <div data-reorder-id={row?.['data-reorder-id']} className={cn('week-item house-item', done && 'is-done', late && 'is-late', compact && 'is-compact', row?.className)} style={color ? ({ '--p': color } as React.CSSProperties) : HOUSE_STYLE}>
      {handle}
      {pic && (
        <span className="rd-e" aria-hidden>
          {pic}
        </span>
      )}
      <Checkbox checked={done} onChange={onToggle} label={`Concluir: ${task.title}`} />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <button type="button" className="week-item-title text-left" onClick={onOpen}>
          {task.title}
        </button>
        <FreqTag frequency={task.frequency} />
        {times && times.per > 1 && (
          <span className={cn('house-times', times.done >= times.per && 'is-full')} aria-label={`${times.done} de ${times.per} vezes hoje`}>
            {Array.from({ length: times.per }, (_, i) => (
              <i key={i} className={i < times.done ? 'is-on' : undefined} aria-hidden />
            ))}
            <b>
              {times.done}/{times.per}
            </b>
          </span>
        )}
        {meta && <span className="house-item-meta">{meta}</span>}
      </div>
      <PeekPencil tipo={kind} id={task.id} title={task.title} />
    </div>
  )
}
