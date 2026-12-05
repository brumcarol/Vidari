import { useSlidingPill } from './useSlidingPill'
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode }>(
  function TextField({ label, hint, className, id, ...props }, ref) {
    const autoId = useId()
    const fid = id ?? autoId
    return (
      <label htmlFor={fid} className={cn('field', className)}>
        <span className="field-label">{label}</span>
        <input ref={ref} id={fid} className="input" {...props} />
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </label>
    )
  },
)

export function TextArea({ label, hint, className, id, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: ReactNode }) {
  const autoId = useId()
  const fid = id ?? autoId
  return (
    <label htmlFor={fid} className={cn('field', className)}>
      <span className="field-label">{label}</span>
      <textarea id={fid} className="input min-h-20 resize-y" rows={3} {...props} />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function SelectField({ label, options, className, id, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: { value: string; label: string }[] }) {
  const autoId = useId()
  const fid = id ?? autoId
  return (
    <label htmlFor={fid} className={cn('field', className)}>
      <span className="field-label">{label}</span>
      <select id={fid} className="input" {...props}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const ref = useSlidingPill<HTMLDivElement>(value)
  return (
    <div ref={ref} className="segmented has-pill" role="radiogroup" aria-label={label}>
      <span className="seg-pill" aria-hidden />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="toggle" />
      {label}
    </label>
  )
}
