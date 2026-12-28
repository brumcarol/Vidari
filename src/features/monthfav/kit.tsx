import { StarInput } from '../watch/parts'
import { Field } from './ui'

export { toast } from '@/design-system/components/Toaster'
export { Button, Dialog, SelectField, TagInput, TextArea, TextField, Toggle } from '@/design-system/components'
export const StarSafe = ({ label, value, onChange }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void }) => (
  <Field label={label}>
    <StarInput label={label} value={value} onChange={onChange} />
  </Field>
)
