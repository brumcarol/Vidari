import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'strong' | 'secondary' | 'ghost' | 'danger' | 'danger-solid'

/**
 * Botão único do app (estilo B). primary e secondary em pílula; ghost = discreto;
 * danger = perigo suave; danger-solid = perigo principal das confirmações.
 * A aparência acompanha a paleta e o token "Estilo dos botões".
 */
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' }>(
  function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }, ref) {
    return <button ref={ref} type={type} className={cn('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className)} {...props} />
  },
)
