import { Link } from '@tanstack/react-router'
import { getAdapter } from '@/data'

/** Aviso exibido enquanto o Supabase não estiver conectado. */
export function DevModeBanner() {
  if (getAdapter().kind !== 'local-dev') return null
  return (
    <div role="status" className="border-b border-line bg-surface-2 px-4 py-1.5 text-center text-xs text-muted">
      Modo local temporário: os dados ficam só neste navegador até o Supabase ser conectado.{' '}
      <Link to="/sistema" search={{ aba: 'configuracoes', secao: 'dados' }} className="font-semibold text-brand">
        Saiba mais
      </Link>
    </div>
  )
}
