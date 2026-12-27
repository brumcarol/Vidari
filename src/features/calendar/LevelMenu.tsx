import * as Popover from '@radix-ui/react-popover'
import { Check, Settings2 } from 'lucide-react'
import type { CalendarView } from '@/domain/entities'

export type CalLevel = 'mensal' | 'semanal' | 'diario'

/** O que o Calendário pede em cada escolha: null = tudo do dia. */
export const LEVEL_VIEW: Record<CalLevel, CalendarView | null> = { mensal: 'mes', semanal: 'semana', diario: null }

const LEVELS: { id: CalLevel; label: string; hint: string }[] = [
  { id: 'mensal', label: 'Só o mensal', hint: 'o que tem data marcada no mês' },
  { id: 'semanal', label: 'Mensal e semanal', hint: 'mais o que é de um dia da semana' },
  { id: 'diario', label: 'Mensal, semanal e diário', hint: 'mais o que é de todo dia' },
]

/** O botão pequeno de filtro do Calendário (27/12): o que aparece nesta visão. A escolha fica guardada em cada visão. */
export function LevelMenu({ value, onChange }: { value: CalLevel; onChange: (v: CalLevel) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="views-eye" aria-label={`O que mostrar: ${LEVELS.find((l) => l.id === value)!.label.toLowerCase()}`} title="O que mostrar">
          <Settings2 aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="level-pop" aria-label="O que mostrar nesta visão" align="end" sideOffset={6} collisionPadding={12}>
          <div role="radiogroup" aria-label="O que mostrar">
            {LEVELS.map((l) => (
              <button key={l.id} type="button" role="radio" aria-checked={value === l.id} className="level-opt" onClick={() => onChange(l.id)}>
                <span>
                  <b>{l.label}</b>
                  <small>{l.hint}</small>
                </span>
                {value === l.id && <Check aria-hidden />}
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
