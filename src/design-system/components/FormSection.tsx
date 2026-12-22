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
export function FormMore({ title, hint, children, open }: { title: string; hint?: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="form-more" open={open}>
      <summary>
        <span>
          {title}
          {hint && <small> · {hint}</small>}
        </span>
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

/** Dois campos lado a lado (no celular, um embaixo do outro). */
export function FormTwo({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('form-two', className)}>{children}</div>
}

/**
 * O rodapé das janelas de criar e editar (22/12, prévia aprovada): “+ outro depois” (deixa a janela aberta e limpa
 * para cadastrar o próximo), Cancelar, “Criar e abrir” (abre a coisa nova) e o botão principal.
 * Os dois botões de criar enviam o formulário; `onAndOpen` marca que é para abrir depois.
 */
export function CreateFoot({ creating, submitLabel, onCancel, onDelete, onAndOpen, another, onAnother, children }: { creating: boolean; submitLabel: string; onCancel: () => void; onDelete?: () => void; onAndOpen?: () => void; another?: boolean; onAnother?: (v: boolean) => void; children?: ReactNode }) {
  return (
    <div className="form-foot flex flex-wrap items-center justify-end gap-2">
      {onDelete && (
        <button type="button" className="btn btn-ghost mr-auto" onClick={onDelete}>
          Excluir
        </button>
      )}
      {creating && onAnother && (
        <label className="form-another mr-auto">
          <input type="checkbox" checked={!!another} onChange={(e) => onAnother(e.target.checked)} /> criar outro depois
        </label>
      )}
      {children}
      <button type="button" className="btn btn-secondary" onClick={onCancel}>
        Cancelar
      </button>
      {creating && onAndOpen && (
        <button type="submit" className="btn btn-secondary" onClick={onAndOpen}>
          Criar e abrir
        </button>
      )}
      <button type="submit" className="btn btn-primary">
        {submitLabel}
      </button>
    </div>
  )
}
