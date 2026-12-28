import { useState, type CSSProperties } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Um filtro em botão arredondado, com o menu também arredondado (28/12), no lugar da caixinha do navegador. */
export function PillMenu<V extends string>({ label, value, options, onChange, neutral, look = 'filter' }: { label: string; value: V; options: { value: V; label: string; color?: string }[]; onChange: (v: V) => void; /** o valor que não filtra nada: o botão mostra só o nome do filtro */ neutral?: V; /** 'state' = a cápsula colorida de uma linha; 'dot' = só a bolinha */ look?: 'filter' | 'state' | 'dot' }) {
  const [open, setOpen] = useState(false)
  const cur = options.find((o) => o.value === value)
  const on = neutral !== undefined && value !== neutral
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={cn(look === 'filter' ? 'pill-menu' : `pill-${look}`, on && 'is-on')} style={look === 'filter' ? undefined : ({ '--c': cur?.color } as CSSProperties)} title={look === 'dot' ? cur?.label : undefined} aria-label={`${label}: ${cur?.label ?? 'Todos'}`}>
        {(on || look !== 'filter') && cur?.color && <i style={{ background: cur.color }} aria-hidden />}
        {look !== 'dot' && (value === neutral ? label : cur?.label)}
        {look === 'filter' && <ChevronDown aria-hidden />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={10} className="pill-menu-list" aria-label={label}>
          {options.map((o) => (
            <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => (onChange(o.value), setOpen(false))}>
              {o.color && <i style={{ background: o.color }} aria-hidden />}
              <span>{o.label}</span>
              {o.value === value && <Check aria-hidden />}
            </button>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
