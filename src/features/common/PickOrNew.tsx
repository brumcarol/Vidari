import { useState } from 'react'
import { SelectField, TextField } from '@/design-system/components'

const NEW = '__novo'
/** Escolher entre o que já existe (categorias, estabelecimentos…) ou escrever um novo. */
export function PickOrNew({ label, value, onChange, options, newLabel = 'Escrever outro' }: { label: string; value: string; onChange: (v: string) => void; options: string[]; newLabel?: string }) {
  const [writing, setWriting] = useState(false)
  const all = [...new Set([...options, value].map((x) => x.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  if (writing || !all.length) return <TextField label={label} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={writing} onBlur={() => !value.trim() && setWriting(false)} />
  return <SelectField label={label} value={value} onChange={(e) => (e.target.value === NEW ? (onChange(''), setWriting(true)) : onChange(e.target.value))} options={[{ value: '', label: '—' }, ...all.map((x) => ({ value: x, label: x })), { value: NEW, label: newLabel }]} />
}
