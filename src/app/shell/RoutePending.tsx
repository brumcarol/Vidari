import { useRouterState } from '@tanstack/react-router'
import { PAGES } from '@/config/navigation'
import { PageHeader } from '@/features/common/PageHeader'

/** Enquanto a página nova ainda está chegando: o cabeçalho dela (o mesmo de quando abrir), nunca o conteúdo da anterior. */
export function RoutePending() {
  const path = useRouterState({ select: (s) => s.location.pathname })
  const page = [...PAGES].sort((a, b) => b.path.length - a.path.length).find((p) => path === p.path || path.startsWith(`${p.path}/`))
  return (
    <div aria-busy="true">
      {page && page.key !== 'dashboard' && <PageHeader page={page} />}
      <div className="route-pending" role="status">
        <span className="sr-only">Carregando…</span>
      </div>
    </div>
  )
}
