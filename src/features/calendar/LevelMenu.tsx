import * as Popover from '@radix-ui/react-popover'
import { Check, Settings2 } from 'lucide-react'
import { CAL_LEVELS, type CalLevel } from '@/domain/calendar-rules'

const LEVELS: Record<CalLevel, { label: string; hint: string }> = {
  mensal: { label: 'Mensal', hint: 'o que tem data marcada no mês' },
  semanal: { label: 'Semanal', hint: 'o que é de dias da semana' },
  diario: { label: 'Diário', hint: 'o que é de todo dia' },
}

/** A escolha guardada na visão (a de antes, `level`, juntava os níveis: continua valendo). */
export function levelsIn(saved: Record<string, unknown>, fallback: CalLevel[]): CalLevel[] {
  if (Array.isArray(saved.levels)) {
    const l = CAL_LEVELS.filter((x) => (saved.levels as unknown[]).includes(x))
    if (l.length) return l
  }
  if (saved.level === 'mensal') return ['mensal']
  if (saved.level === 'semanal') return ['mensal', 'semanal']
  return saved.level === 'diario' ? CAL_LEVELS : fallback
}

const say = (v: CalLevel[]) => (v.length === 3 ? 'mensal, semanal e diário' : v.length === 1 ? `só o ${LEVELS[v[0]!].label.toLowerCase()}` : v.map((x) => LEVELS[x].label.toLowerCase()).join(' e '))

/** O filtro das rotinas e do Calendário (28/12): mensal, semanal e diário, cada um liga e desliga sozinho. Fica guardado em cada visão. */
export function LevelMenu({ value, onChange }: { value: CalLevel[]; onChange: (v: CalLevel[]) => void }) {
  const flip = (l: CalLevel) => {
    const next = CAL_LEVELS.filter((x) => (x === l ? !value.includes(l) : value.includes(x)))
    if (next.length) onChange(next)
  }
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className="views-eye" aria-label={`O que mostrar: ${say(value)}`} title={`Mostrando ${say(value)}`}>
          <Settings2 aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="level-pop" aria-label="O que mostrar nesta visão" align="end" sideOffset={6} collisionPadding={12}>
          <div role="group" aria-label="O que mostrar">
            {CAL_LEVELS.map((l) => (
              <button key={l} type="button" role="checkbox" aria-checked={value.includes(l)} className="level-opt" onClick={() => flip(l)}>
                <span>
                  <b>{LEVELS[l].label}</b>
                  <small>{LEVELS[l].hint}</small>
                </span>
                {value.includes(l) && <Check aria-hidden />}
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
