import { useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { MONTHS_LONG } from '@/domain/journal'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'

const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/** Escolher um dia num calendário do app, no lugar do quadrado do navegador. `marks`: dias com um pontinho. */
export function DayPicker({ value, onChange, label, text, marks }: { value: string; onChange: (d: string) => void; label: string; /** sem texto, o botão é só o ícone */ text?: string; marks?: string[] }) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(value.slice(0, 7))
  const y = Number(at.slice(0, 4))
  const m = Number(at.slice(5, 7)) - 1
  const move = (n: number) => {
    const d = new Date(y, m + n, 1)
    setAt(iso(d.getFullYear(), d.getMonth(), 1).slice(0, 7))
  }
  const pick = (d: string) => (onChange(d), setOpen(false))
  return (
    <Popover.Root open={open} onOpenChange={(o) => (setOpen(o), o && setAt(value.slice(0, 7)))}>
      <Popover.Trigger asChild>
        <button type="button" className={cn('dpk-btn', !text && 'is-icon')} aria-label={text ? `${label}: ${text}` : label} title={label}>
          <CalendarDays aria-hidden /> {text}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover dpk" align="end" sideOffset={8} collisionPadding={12} aria-label={label}>
          <div className="dpk-h">
            <button type="button" className="icon-btn" aria-label="Mês anterior" onClick={() => move(-1)}>
              <ChevronLeft aria-hidden />
            </button>
            <b>
              {MONTHS_LONG[m]} {y}
            </b>
            <button type="button" className="icon-btn" aria-label="Próximo mês" onClick={() => move(1)}>
              <ChevronRight aria-hidden />
            </button>
          </div>
          <div className="dpk-g">
            {WD.map((w, i) => (
              <small key={i} aria-hidden>
                {w}
              </small>
            ))}
            {Array.from({ length: new Date(y, m, 1).getDay() }, (_, i) => (
              <span key={`v${i}`} />
            ))}
            {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
              const d = iso(y, m, i + 1)
              return (
                <button key={d} type="button" className={cn(d === value && 'is-on', d === todayISO() && 'is-today', marks?.includes(d) && 'has-mark')} aria-pressed={d === value} aria-label={`${i + 1} de ${MONTHS_LONG[m]} de ${y}`} onClick={() => pick(d)}>
                  {i + 1}
                </button>
              )
            })}
          </div>
          <button type="button" className="lnk" onClick={() => pick(todayISO())}>
            Hoje
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
