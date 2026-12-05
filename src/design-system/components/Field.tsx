import { useSlidingPill } from './useSlidingPill'
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import { AlignLeft, CalendarDays, CircleDot, Clock, Diamond, Flag, FolderOpen, Hash, House, LayoutGrid, Link2, MapPin, PenLine, Repeat, Tag, Target, Timer, User, Wallet, type LucideIcon } from 'lucide-react'

/** Símbolo da linha (nas janelas de criar e editar cada informação vira uma linha com símbolo). */
const ICONS: [RegExp, LucideIcon][] = [
  [/^(data|prazo|início|fim|comecei|terminei|quando|ano|dia)/i, CalendarDays],
  [/^(horário|hora|à noite|de manhã)/i, Clock],
  [/^(duração|tempo)/i, Timer],
  [/^pilar/i, Diamond],
  [/^(página|vai para|categoria|subcategoria|tipo|é subgênero|prateleira)/i, LayoutGrid],
  [/^(status)/i, CircleDot],
  [/^(prioridade)/i, Flag],
  [/^(repetir|vezes)/i, Repeat],
  [/^(projeto|meta|o que conta|valor|unidade)/i, Target],
  [/^(cômodo)/i, House],
  [/^(link|onde assistir)/i, Link2],
  [/^(quando fui|onde|lugar|endereço)/i, MapPin],
  [/^(preço)/i, Wallet],
  [/^(artista|autor|direção|elenco|vi com)/i, User],
  [/^(etiqueta|gênero)/i, Tag],
  [/^(número|ordem|temporadas|páginas|tamanho)/i, Hash],
  [/^(série|franquia|álbum)/i, FolderOpen],
  [/^(observa|notas|notinha|descrição|sinopse|reflex|por que|para quê|o que)/i, AlignLeft],
]
export const fieldIcon = (label: string): LucideIcon => ICONS.find(([r]) => r.test(label.trim()))?.[1] ?? PenLine
/** "Nome" e "Título" viram o nome grande, sem caixa, no topo da janela. */
const isTitleLabel = (label: string) => /^(nome|título)( d[ao] (franquia|música|paleta|playlist|ambiente|cômodo|hobby|livro|lugar|som|álbum))?$/i.test(label.trim())
function FieldLabel({ label }: { label: string }) {
  const Icon = fieldIcon(label)
  return (
    <span className="field-label">
      <Icon className="field-icon" aria-hidden />
      {label}
    </span>
  )
}

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode }>(
  function TextField({ label, hint, className, id, ...props }, ref) {
    const autoId = useId()
    const fid = id ?? autoId
    const big = isTitleLabel(label) && props.type !== 'number'
    return (
      <label htmlFor={fid} className={cn('field', big && 'is-title', className)}>
        <FieldLabel label={label} />
        <input ref={ref} id={fid} className="input" placeholder={big ? label : undefined} {...props} />
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </label>
    )
  },
)

export function TextArea({ label, hint, className, id, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: ReactNode }) {
  const autoId = useId()
  const fid = id ?? autoId
  return (
    <label htmlFor={fid} className={cn('field is-area', className)}>
      <FieldLabel label={label} />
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
      <FieldLabel label={label} />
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

/** “+ mais detalhes”: o que é pouco usado fica guardado aqui; abre sozinho quando já tem algo preenchido. */
export function MoreDetails({ summary, filled, children }: { summary: string; filled?: boolean; children: ReactNode }) {
  return (
    <details className="more-details" open={filled || undefined}>
      <summary>
        + mais detalhes <small>({summary})</small>
      </summary>
      <div>{children}</div>
    </details>
  )
}
