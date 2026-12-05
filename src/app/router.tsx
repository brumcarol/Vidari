import { createRootRoute, createRoute, createRouter, Link, redirect } from '@tanstack/react-router'
import { PAGES } from '@/config/navigation'
import { AppShell } from './shell/AppShell'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { SettingsPage, type SettingsSection } from '@/features/settings/SettingsPage'
import { GuidePage } from '@/features/guide/GuidePage'
import { HelpPage } from '@/features/help/HelpPage'
import { VaultPage } from '@/features/vault/VaultPage'
import { InboxPage } from '@/features/inbox/InboxPage'
import { PlaceholderPage } from '@/features/placeholder/PlaceholderPage'
import { CalendarPage, validateCalendarSearch } from '@/features/calendar/CalendarPage'
import { PendingPage } from '@/features/pending/PendingPage'
import { HabitsPage } from '@/features/habits/HabitsPage'
import { HousePage } from '@/features/house/HousePage'
import { CatalogPage } from '@/features/house/CatalogPage'
import { HouseRoutinePage } from '@/features/house/HouseRoutinePage'
import { GoalsPage } from '@/features/goals/GoalsPage'
import { ItemRoutePage, validateItemSearch } from '@/features/item/ItemRoute'
import { ExplorePage } from '@/features/explore/ExplorePage'
import { InspirationsPage } from '@/features/inspirations/InspirationsPage'
import { GenresPage } from '@/features/genres/GenresPage'
import { WatchPage } from '@/features/watch/WatchPage'
import { ReviewsPage } from '@/features/watch/ReviewsPage'
import { validateWatchSearch, WatchListPage } from '@/features/watch/WatchListPage'
import { LibraryPage } from '@/features/books/LibraryPage'
import { BooksPage, validateBookSearch } from '@/features/books/BooksPage'
import { ShelfPage } from '@/features/books/ShelfPage'
import { BookReviewsPage } from '@/features/books/BookReviewsPage'
import { AllReviewsPage, PlaceReviewsPage } from '@/features/reviews/AllReviewsPage'
import { WishlistPage } from '@/features/wishlist/WishlistPage'
import { HobbiesPage, validateHobbySearch } from '@/features/hobbies/HobbiesPage'
import { MusicPage, validateMusicSearch } from '@/features/music/MusicPage'
import { ListenPage } from '@/features/music/ListenPage'
import { SoundsPage, validateSoundSearch } from '@/features/music/SoundsPage'

const FilmsPage = () => <WatchListPage kind="filme" />
const SeriesPage = () => <WatchListPage kind="serie" />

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

const SPECIAL: Record<string, () => React.JSX.Element> = { inbox: InboxPage, guia: GuidePage, ajuda: HelpPage, cofre: VaultPage, calendario: CalendarPage, pendencias: PendingPage, habitos: HabitsPage, casa: HousePage, 'casa-catalogo': CatalogPage, 'casa-rotina': HouseRoutinePage, metas: GoalsPage, explorar: ExplorePage, 'explorar-avaliacoes': PlaceReviewsPage, avaliacoes: AllReviewsPage, inspiracoes: InspirationsPage, generos: GenresPage, assistir: WatchPage, 'assistir-filmes': FilmsPage, 'assistir-series': SeriesPage, 'assistir-avaliacoes': ReviewsPage, biblioteca: LibraryPage, 'biblioteca-livros': BooksPage, 'biblioteca-estante': ShelfPage, 'biblioteca-avaliacoes': BookReviewsPage, hobbies: HobbiesPage, wishlist: WishlistPage, ouvir: ListenPage, musica: MusicPage, sons: SoundsPage }
/** Páginas que viraram aba de outra: o endereço antigo leva para a aba (ex.: /rotina → Calendário, visão diária). */
const INSIDE: Record<string, { to: string; search: Record<string, string> }> = { rotina: { to: '/calendario', search: { visao: 'dia' } } }
/** Páginas que guardam a visão e a data na URL (ex.: /calendario?visao=dia&data=2026-12-03). */
const SEARCH: Record<string, (s: Record<string, unknown>) => Record<string, unknown>> = { calendario: validateCalendarSearch, 'assistir-filmes': validateWatchSearch, 'assistir-series': validateWatchSearch, 'biblioteca-livros': validateBookSearch, hobbies: validateHobbySearch, musica: validateMusicSearch, sons: validateSoundSearch }

/** Páginas provisórias: rotas geradas a partir do menu, prontas para receber o conteúdo real. */
const pageRoutes = PAGES.filter((p) => !['dashboard', 'configuracoes'].includes(p.key)).map((p) => {
  const Special = SPECIAL[p.key]
  return createRoute({
    getParentRoute: () => rootRoute,
    path: p.path,
    staticData: { pageKey: p.key },
    validateSearch: SEARCH[p.key],
    beforeLoad: INSIDE[p.key]
      ? () => {
          throw redirect({ ...(INSIDE[p.key] as { to: '/' }), replace: true })
        }
      : undefined,
    component: Special ?? (() => <PlaceholderPage pageKey={p.key} />),
  })
})

/** O endereço antigo /musica (antes de Ouvir) leva para Música ou Sons, na mesma aba. */
const oldMusicRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/musica',
  validateSearch: (s: Record<string, unknown>) => s,
  beforeLoad: ({ search }) => {
    const aba = typeof search.aba === 'string' ? search.aba : undefined
    if (aba === 'sons' || aba === 'frequencias') throw redirect({ to: '/ouvir/sons', search: aba === 'sons' ? {} : { aba }, replace: true } as never)
    throw redirect({ to: '/ouvir/musica', search: { ...(aba ? { aba } : {}), ...(typeof search.item === 'string' ? { item: search.item } : {}) }, replace: true } as never)
  },
})

/** Página completa de cada coisa: /ver/<tipo>/<id> (atividade, tarefa, hábito, meta, álbum…). */
const itemRoute = createRoute({ getParentRoute: () => rootRoute, path: '/ver/$tipo/$id', component: ItemRoutePage, validateSearch: validateItemSearch, staticData: { pageKey: 'item' } })

const routeTree = rootRoute.addChildren([dashboardRoute, settingsRoute, oldMusicRoute, itemRoute, ...pageRoutes])

export const router = createRouter({ routeTree, defaultPreload: 'intent', scrollRestoration: true })
