import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Um grupo de campos com título, dentro das janelas de criar e editar (“O básico”, “Sobre”…). */
export function FormSection({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn('form-sec', className)}>
      <legend className="form-sec-title">{title}</legend>
      <div className="form-sec-body">{children}</div>
    </fieldset>
  )
}

/** Um grupo opcional que começa fechado (ex.: “Fotos e links (opcional)”). */
export function FormMore({ title, children, open }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="form-more" open={open}>
      <summary>
        <span>{title}</span>
        <ChevronDown aria-hidden className="form-more-ch" />
      </summary>
      <div className="form-sec-body">{children}</div>
    </details>
  )
}

/** O topo do formulário: o espaço do ícone (ou da capa) ao lado do nome grande. */
export function FormHead({ media, children }: { media?: ReactNode; children: ReactNode }) {
  return (
    <div className="form-head">
      {media && <div className="form-head-media">{media}</div>}
      <div className="form-head-main">{children}</div>
    </div>
  )
}
