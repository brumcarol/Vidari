import { createRootRoute, createRoute, createRouter, Link } from '@tanstack/react-router'
import { PAGES } from '@/config/navigation'
import { AppShell } from './shell/AppShell'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { SettingsPage, type SettingsSection } from '@/features/settings/SettingsPage'
import { GuidePage } from '@/features/guide/GuidePage'
import { HelpPage } from '@/features/help/HelpPage'
import { VaultPage } from '@/features/vault/VaultPage'
import { InboxPage } from '@/features/inbox/InboxPage'
import { PlaceholderPage } from '@/features/placeholder/PlaceholderPage'

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    /** chave da página (usada para personalização por página) */
    pageKey?: string
  }
}

const rootRoute = createRootRoute({
  component: AppShell,
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-4xl font-semibold">Página não encontrada</h1>
      <Link to="/" className="font-semibold text-brand">
        Voltar ao Dashboard
      </Link>
    </div>
  ),
})

const dashboardRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: DashboardPage, staticData: { pageKey: 'dashboard' } })

const SECTIONS: SettingsSection[] = ['aparencia', 'regiao', 'dados', 'lixeira', 'sobre']
const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/configuracoes',
  component: SettingsPage,
  staticData: { pageKey: 'configuracoes' },
  validateSearch: (s: Record<string, unknown>): { secao?: SettingsSection; pagina?: string } => ({
    secao: SECTIONS.includes(s.secao as SettingsSection) ? (s.secao as SettingsSection) : undefined,
    pagina: typeof s.pagina === 'string' && PAGES.some((p) => p.key === s.pagina) ? s.pagina : undefined,
  }),
})

const SPECIAL: Record<string, () => React.JSX.Element> = { inbox: InboxPage, guia: GuidePage, ajuda: HelpPage, cofre: VaultPage }

/** Páginas provisórias: rotas geradas a partir do menu, prontas para receber o conteúdo real. */
const pageRoutes = PAGES.filter((p) => !['dashboard', 'configuracoes'].includes(p.key)).map((p) => {
  const Special = SPECIAL[p.key]
  return createRoute({
    getParentRoute: () => rootRoute,
    path: p.path,
    staticData: { pageKey: p.key },
    component: Special ?? (() => <PlaceholderPage pageKey={p.key} />),
  })
})

const routeTree = rootRoute.addChildren([dashboardRoute, settingsRoute, ...pageRoutes])

export const router = createRouter({ routeTree, defaultPreload: 'intent', scrollRestoration: true })
