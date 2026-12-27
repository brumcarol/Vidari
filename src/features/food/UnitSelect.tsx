import { SelectField } from '@/design-system/components'
import { UNITS } from '@/domain/food'

/** As medidas (28/12). A que ela já usava e não está aqui continua valendo. */
const optionsFor = (value: string) => [...(value && !UNITS.some((u) => u.toLowerCase() === value.toLowerCase()) ? [value] : []), ...UNITS]
const same = (value: string) => UNITS.find((u) => u.toLowerCase() === value.toLowerCase()) ?? value

export function UnitSelect({ value, onChange, label, className }: { value: string | null | undefined; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <select aria-label={label} className={className ?? 'unit-sel'} value={same(value || 'un')} onChange={(e) => onChange(e.target.value)}>
      {optionsFor(value ?? '').map((u) => (
        <option key={u}>{u}</option>
      ))}
    </select>
  )
}

export const UnitField = ({ value, onChange, label = 'Unidade' }: { value: string; onChange: (v: string) => void; label?: string }) => (
  <SelectField label={label} value={same(value)} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: '—' }, ...optionsFor(value).map((u) => ({ value: u, label: u }))]} />
)
