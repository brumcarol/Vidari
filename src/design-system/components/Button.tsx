import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'strong' | 'secondary' | 'ghost' | 'danger'

/** Botão único do app. A aparência acompanha o token "Estilo dos botões". */
export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' }>(
  function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }, ref) {
    return <button ref={ref} type={type} className={cn('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className)} {...props} />
  },
)
