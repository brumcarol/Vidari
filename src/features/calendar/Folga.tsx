import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Coffee } from 'lucide-react'
import type { FolgaKind } from '@/domain/folga'
import { cn } from '@/lib/cn'
import { WEEKDAY_NAMES } from './shared'
import { useFolga } from './useFolga'

/** A marca "Folga" no começo do dia (fixa = dia fixo da semana). */
export function FolgaMark({ kind, compact }: { kind: FolgaKind; compact?: boolean }) {
  return (
    <span className={cn('folga-mark', compact && 'is-compact')} title={kind === 'fixa' ? 'Folga · dia fixo da semana' : 'Folga'}>
      Folga{!compact && kind === 'fixa' ? ' · dia fixo' : ''}
    </span>
  )
}

/** Botão do dia: marca ou tira a folga daquela data. */
export function FolgaToggle({ date }: { date: string }) {
  const folga = useFolga()
  const kind = folga.on(date)
  return (
    <button type="button" className={cn('btn btn-sm', kind ? 'btn-secondary folga-on' : 'btn-ghost')} aria-pressed={!!kind} onClick={() => folga.toggleDay(date)}>
      <Coffee aria-hidden /> {kind ? 'Tirar a folga' : 'Marcar folga'}
    </button>
  )
}

/** "Folgas": os dias fixos da semana em que é sempre folga. */
export function FolgaMenu() {
  const folga = useFolga()
  const [open, setOpen] = useState(false)
  const n = folga.prefs.weekdays.length
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" className="btn btn-secondary btn-sm">
          <Coffee aria-hidden /> Folgas{n ? ` · ${n}` : ''}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="folga-pop" aria-label="Dias de folga" align="end" sideOffset={6} collisionPadding={12}>
          <p className="m-0 text-sm font-semibold">Dias fixos de folga</p>
          <div className="folga-weekdays" role="group" aria-label="Dias fixos de folga">
            {WEEKDAY_NAMES.map((name, wd) => (
              <button key={name} type="button" className="chip" aria-pressed={folga.prefs.weekdays.includes(wd)} onClick={() => folga.toggleWeekday(wd)}>
                {name}
              </button>
            ))}
          </div>
          <p className="m-0 text-xs text-muted">Na folga nada some: o dia só ganha a marca “Folga” no começo. Para um dia só, abra o dia e toque em “Marcar folga”.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
