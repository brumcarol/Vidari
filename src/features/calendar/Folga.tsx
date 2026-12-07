import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ChevronLeft, ChevronRight, Coffee } from 'lucide-react'
import { folgasInMonth, monthGrid, shiftMonth } from '@/domain/folga'
import { cn } from '@/lib/cn'
import { capitalize, monthFmt, noon } from './shared'
import { useFolga } from './useFolga'

/** A marca de folga no começo do dia: só a xícara (pedido de 07/12). */
export function FolgaMark({ compact }: { compact?: boolean }) {
  return (
    <span className={cn('folga-mark', compact && 'is-compact')} role="img" aria-label="Folga" title="Folga">
      <Coffee aria-hidden />
    </span>
  )
}

/** Botão do dia: só a xícara; marca ou tira a folga daquela data. */
export function FolgaToggle({ date }: { date: string }) {
  const folga = useFolga()
  const on = folga.on(date)
  const label = on ? 'Tirar a folga' : 'Marcar folga'
  return (
    <button type="button" className={cn('folga-toggle', on && 'is-on')} aria-pressed={on} aria-label={label} title={label} onClick={() => folga.toggleDay(date)}>
      <Coffee aria-hidden />
    </button>
  )
}

const WEEK_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** Xícara da barra do Calendário: abre o mês para tocar nos dias de folga. */
export function FolgaMenu({ date }: { date: string }) {
  const folga = useFolga()
  const [open, setOpen] = useState(false)
  const [ym, setYm] = useState(date.slice(0, 7))
  const n = folgasInMonth(folga.prefs, date.slice(0, 7)).length
  const { days, firstWeekday } = monthGrid(ym)
  const marked = folgasInMonth(folga.prefs, ym).length
  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) setYm(date.slice(0, 7))
      }}
    >
      <Popover.Trigger asChild>
        <button type="button" className="views-eye folga-btn" aria-label={n ? `Folgas do mês: ${n}` : 'Folgas do mês'} title="Folgas do mês">
          <Coffee aria-hidden />
          {n > 0 && <span className="folga-count">{n}</span>}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="folga-pop" aria-label="Dias de folga" align="end" sideOffset={6} collisionPadding={12}>
          <div className="folga-head">
            <button type="button" className="icon-btn icon-btn-sm" aria-label="Mês anterior" onClick={() => setYm(shiftMonth(ym, -1))}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <p className="m-0 text-sm font-semibold">{capitalize(monthFmt.format(noon(`${ym}-01`)))}</p>
            <button type="button" className="icon-btn icon-btn-sm" aria-label="Próximo mês" onClick={() => setYm(shiftMonth(ym, 1))}>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="folga-grid" role="group" aria-label="Dias de folga do mês">
            {WEEK_LETTERS.map((l, i) => (
              <span key={i} className="folga-wd" aria-hidden>
                {l}
              </span>
            ))}
            {Array.from({ length: firstWeekday }, (_, i) => (
              <span key={`v${i}`} aria-hidden />
            ))}
            {days.map((d) => {
              const on = folga.on(d)
              return (
                <button key={d} type="button" className={cn('folga-day', on && 'is-on')} aria-pressed={on} aria-label={`Dia ${Number(d.slice(8))}${on ? ', folga' : ''}`} onClick={() => folga.toggleDay(d)}>
                  {on ? <Coffee aria-hidden /> : Number(d.slice(8))}
                </button>
              )
            })}
          </div>
          <p className="m-0 text-xs text-muted">{marked ? `${marked} ${marked === 1 ? 'dia de folga' : 'dias de folga'} neste mês. ` : ''}Toque nos dias para marcar ou tirar a folga. Nada some: o dia só ganha a xícara.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
