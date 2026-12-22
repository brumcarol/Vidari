import type { CSSProperties, ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/cn'
import { XEmpty } from './shared'

/** As peças dos blocos novos de 22/12: a linha, a lista e o número grande. */
export const Rows = ({ children }: { children: ReactNode }) => <ul className="xb-list">{children}</ul>

export function Row({ title, sub, left, right, color, onClick, label, done }: { title: ReactNode; sub?: ReactNode; left?: ReactNode; right?: ReactNode; color?: string | null; onClick?: () => void; label?: string; done?: boolean }) {
  const body = (
    <>
      <b>{title}</b>
      {sub && <small>{sub}</small>}
    </>
  )
  return (
    <li className={cn('xb-agenda xn-row', done && 'is-done')} style={{ '--p': color ?? 'var(--c)' } as CSSProperties}>
      {left != null && <span className="xn-left">{left}</span>}
      {onClick ? (
        <button type="button" className="xn-main" onClick={onClick} aria-label={label}>
          {body}
        </button>
      ) : (
        <span className="xn-main">{body}</span>
      )}
      {right != null && <span className="xn-right">{right}</span>}
    </li>
  )
}

/** Um número (ou um nome, com `text`) em destaque e a explicação embaixo. */
export const Big = ({ value, sub, text }: { value: ReactNode; sub?: ReactNode; text?: boolean }) => (
  <p className={cn('xn-big', text && 'is-text')}>
    <b>{value}</b>
    {sub && <small>{sub}</small>}
  </p>
)

export const NoCity = () => (
  <XEmpty>
    Escolha a cidade do clima em{' '}
    <Link to={'/configuracoes' as never} className="link-btn">
      Configurações
    </Link>
    .
  </XEmpty>
)
