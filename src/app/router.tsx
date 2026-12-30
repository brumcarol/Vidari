import { ErrorScreen } from './ErrorScreen'
import { createRootRoute, createRoute, createRouter, lazyRouteComponent, Link, redirect } from '@tanstack/react-router'
import { validateReviewSearch } from '@/features/reviews/ReviewsHub'
import { PAGES } from '@/config/navigation'
import { AppShell } from './shell/AppShell'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { AppearancePage, ConfigPage, TrashPage, validateAppearanceSearch, VaultSystemPage } from '@/features/settings/SettingsPage'
import { InboxPage } from '@/features/inbox/InboxPage'
import { PlaceholderPage } from '@/features/placeholder/PlaceholderPage'
import { RoutePending } from './shell/RoutePending'
import { CalendarPage, validateCalendarSearch } from '@/features/calendar/CalendarPage'
import { PendingPage } from '@/features/pending/PendingPage'
import { HabitsPage } from '@/features/habits/HabitsPage'
import { HousePage } from '@/features/house/HousePage'
import { CatalogPage } from '@/features/house/CatalogPage'
import { HousePlanPage, HouseRoutinePage } from '@/features/house/HouseRoutinePage'
import { GoalsPage } from '@/features/goals/GoalsPage'
import { ItemRoutePage, validateItemSearch } from '@/features/item/ItemRoute'
import { ExplorePage } from '@/features/explore/ExplorePage'
import { InspirationsPage } from '@/features/inspirations/InspirationsPage'
import { GenresMediaPage, GenresMusicPage, GenresPage } from '@/features/genres/GenresPage'
import { CollectionsPage } from '@/features/watch/CollectionsPage'
import { WatchPage } from '@/features/watch/WatchPage'
import { ReviewsPage } from '@/features/watch/ReviewsPage'
import { validateWatchSearch, WatchListPage } from '@/features/watch/WatchListPage'
import { LibraryPage } from '@/features/books/LibraryPage'
import { BooksPage, validateBookSearch } from '@/features/books/BooksPage'
import { ShelfPage } from '@/features/books/ShelfPage'
import { validateDaySearch, validateWritingsSearch, validateNotebookSearch as validateNotebookDaySearch } from '@/features/journal/search'
import { validateReadingSearch } from '@/features/reading/search'
import { validateFoodSearch } from '@/features/food/search'
import { AlbumReviewsPage, AllReviewsPage, PlaceReviewsPage, PurchaseReviewsPage, WishReviewsPage } from '@/features/reviews/AllReviewsPage'
import { SagasPage, validateSagasSearch } from '@/features/books/SagasPage'
import { WishlistPage } from '@/features/wishlist/WishlistPage'
import { HobbiesPage, validateHobbySearch } from '@/features/hobbies/HobbiesPage'
import { MusicPage, validateMusicSearch } from '@/features/music/MusicPage'
import { ListenPage } from '@/features/music/ListenPage'
import { SoundsPage, validateSoundSearch } from '@/features/music/SoundsPage'
import { PlannerPage } from '@/features/routine/PlannerPage'
import { FinanceOverviewPage } from '@/features/finance/FinanceOverviewPage'
import { IncomesPage } from '@/features/finance/IncomesPage'
import { BillsPage } from '@/features/finance/BillsPage'
import { ExpensesPage } from '@/features/finance/ExpensesPage'
import { InvestmentsPage } from '@/features/finance/InvestmentsPage'
import { PoemsHome } from '@/features/poems/PoemsHome'
import { PoemRoutePage, validatePoemSearch } from '@/features/poems/PoemPage'
import { PoemLibraryPage } from '@/features/poems/LibraryPage'
import { PoemCollectionsPage, validateCollectionSearch } from '@/features/poems/CollectionsPage'
import { PoemFragmentsPage } from '@/features/poems/FragmentsPage'
import { PoemLabPage } from '@/features/poems/LabPage'
import { PoemWorkshopPage, validateWorkshopSearch } from '@/features/poems/WorkshopPage'
import { PoemMapPage } from '@/features/poems/MapPage'
import { validateVisualSearch } from '@/features/visual/search'
import { validateWardrobeSearch } from '@/features/wardrobe/search'
import { validateArchiveSearch, validateJourneysSearch, validateReviewsSearch, validateSessionSearch, validateToolsSearch } from '@/features/diary/search'

/** Diário terapêutico: cada página só é baixada quando abre (o app principal continua leve). */
const CardsPage = lazyRouteComponent(() => import('@/features/finance/CardsPage'), 'CardsPage')
const MedsPage = lazyRouteComponent(() => import('@/features/health/MedsPage'), 'MedsPage')
const FoodPage = lazyRouteComponent(() => import('@/features/food/FoodPages'), 'FoodPage')
const ShopPage = lazyRouteComponent(() => import('@/features/food/ShopPages'), 'ShopPage')
const DiaryHome = lazyRouteComponent(() => import('@/features/diary/DiaryHome'), 'DiaryHome')
const JourneysPage = lazyRouteComponent(() => import('@/features/diary/JourneysPage'), 'JourneysPage')
const SessionPage = lazyRouteComponent(() => import('@/features/diary/SessionPage'), 'SessionPage')
const EmotionalPage = lazyRouteComponent(() => import('@/features/diary/EmotionalPage'), 'EmotionalPage')
const ToolsPage = lazyRouteComponent(() => import('@/features/diary/ToolsPage'), 'ToolsPage')
const EvolutionPage = lazyRouteComponent(() => import('@/features/diary/EvolutionPage'), 'EvolutionPage')
const DiaryReviewsPage = lazyRouteComponent(() => import('@/features/diary/ReviewsPage'), 'ReviewsPage')
const ArchivePage = lazyRouteComponent(() => import('@/features/diary/ArchivePage'), 'ArchivePage')
const JournalHome = lazyRouteComponent(() => import('@/features/journal/JournalHome'), 'JournalHome')
const JournalDayPage = lazyRouteComponent(() => import('@/features/journal/DayPage'), 'DayPage')
const WritingsPage = lazyRouteComponent(() => import('@/features/journal/WritingsPage'), 'WritingsPage')
const JournalArchivePage = lazyRouteComponent(() => import('@/features/journal/ArchivePage'), 'JournalArchivePage')
const JournalRetroPage = lazyRouteComponent(() => import('@/features/journal/RetroPage'), 'RetroPage')
const ReadingDiaryPage = lazyRouteComponent(() => import('@/features/reading/ReadingDiaryPage'), 'ReadingDiaryPage')
const BeautyHome = lazyRouteComponent(() => import('@/features/beauty/pages'), 'BeautyHome')
const BeautyCatalogPage = lazyRouteComponent(() => import('@/features/beauty/pages'), 'BeautyCatalogPage')
const BeautyRoutinePage = lazyRouteComponent(() => import('@/features/beauty/pages'), 'BeautyRoutinePage')
const BeautyProductsPage = lazyRouteComponent(() => import('@/features/beauty/pages'), 'BeautyProductsPage')
const VisualPage = lazyRouteComponent(() => import('@/features/visual/VisualPage'), 'VisualPage')
const WardrobePage = lazyRouteComponent(() => import('@/features/wardrobe/WardrobePage'), 'WardrobePage')
const HealthHome = lazyRouteComponent(() => import('@/features/health/HealthHome'), 'HealthHome')
const SpecialtiesPage = lazyRouteComponent(() => import('@/features/health/DoctorsPage'), 'SpecialtiesPage')
const ProsPage = lazyRouteComponent(() => import('@/features/health/DoctorsPage'), 'ProsPage')
const DoctorsPage = lazyRouteComponent(() => import('@/features/health/DoctorsPage'), 'DoctorsPage')
const TrainingPage = lazyRouteComponent(() => import('@/features/health/TrainingPage'), 'TrainingPage')
const TrainingRoutinePage = lazyRouteComponent(() => import('@/features/health/TrainingPage'), 'TrainingRoutinePage')
const WorkoutCatalogPage = lazyRouteComponent(() => import('@/features/health/TrainingPage'), 'WorkoutCatalogPage')
const ExerciseCatalogPage = lazyRouteComponent(() => import('@/features/health/TrainingPage'), 'ExerciseCatalogPage')
const TrainingEvolutionPage = lazyRouteComponent(() => import('@/features/health/EvolutionPage'), 'TrainingEvolutionPage')
const TrainingPlanPage = lazyRouteComponent(() => import('@/features/health/TrainingPage'), 'TrainingPlanPage')
const OccurrencesPage = lazyRouteComponent(() => import('@/features/health/OccurrencesPage'), 'OccurrencesPage')
const ProgressPage = lazyRouteComponent(() => import('@/features/health/ProgressPage'), 'ProgressPage')
const StudiesHome = lazyRouteComponent(() => import('@/features/studies/StudiesHome'), 'StudiesHome')
const LanguagesPage = lazyRouteComponent(() => import('@/features/studies/pages'), 'LanguagesPage')
const PersonalPage = lazyRouteComponent(() => import('@/features/studies/pages'), 'PersonalPage')
const CuriositiesPage = lazyRouteComponent(() => import('@/features/studies/pages'), 'CuriositiesPage')
const CountriesPage = lazyRouteComponent(() => import('@/features/studies/pages'), 'CountriesPage')
const StudyLibraryPage = lazyRouteComponent(() => import('@/features/studies/Fichario'), 'BibliotecaPage')
const BinderPage = lazyRouteComponent(() => import('@/features/studies/Fichario'), 'FicharioPage')
const StudyMaterialsPage = lazyRouteComponent(() => import('@/features/studies/Fichario'), 'MateriaisPage')
const StudyCalendarPage = lazyRouteComponent(() => import('@/features/studies/pages'), 'StudyCalendarPage')

// Espiritualidade (28/12): os quatro livros, as páginas e a Roda do Ano, cada parte baixada só quando abre
const SpiritHome = lazyRouteComponent(() => import('@/features/spirit/SpiritHome'), 'SpiritHome')
const WitchPage = lazyRouteComponent(() => import('@/features/spirit/TraditionPage'), 'WitchPage')
const TraditionPart = lazyRouteComponent(() => import('@/features/spirit/TraditionPage'), 'TraditionPart')
const SpiritLibraryPage = lazyRouteComponent(() => import('@/features/spirit/SpiritLibrary'), 'SpiritLibraryPage')
const WitchCalendarPage = lazyRouteComponent(() => import('@/features/spirit/SpiritCalendarPage'), 'WitchCalendarPage')
const PombagiraCalendarPage = lazyRouteComponent(() => import('@/features/spirit/SpiritCalendarPage'), 'PombagiraCalendarPage')
const TRADITION_PARTS = [...['bruxaria', 'pombagira'].flatMap((a) => ['estudos', 'biblioteca', 'praticas', 'montar', 'propriedades'].map((p) => `${a}-${p}`)), 'espiritual-praticas', 'espiritual-montar']
const PombagiraPage = lazyRouteComponent(() => import('@/features/spirit/TraditionPage'), 'PombagiraPage')
const spiritBook = (name: 'WitchGrimoire' | 'WitchShadows' | 'PombagiraGrimoire' | 'PombagiraShadows') => lazyRouteComponent(() => import('@/features/spirit/BookPage'), name)
const SpiritCalendarPage = lazyRouteComponent(() => import('@/features/spirit/SpiritCalendarPage'), 'SpiritCalendarPage')
const ConnectionPage = lazyRouteComponent(() => import('@/features/spirit/ConnectionPage'), 'ConnectionPage')
const TarotPage = lazyRouteComponent(() => import('@/features/spirit/CardsPage'), 'TarotPage')
const GypsyPage = lazyRouteComponent(() => import('@/features/spirit/CardsPage'), 'GypsyPage')
const TarotShadows = lazyRouteComponent(() => import('@/features/spirit/BookPage'), 'TarotShadows')
const TarotGrimoire = lazyRouteComponent(() => import('@/features/spirit/BookPage'), 'TarotGrimoire')
const GypsyGrimoire = lazyRouteComponent(() => import('@/features/spirit/BookPage'), 'GypsyGrimoire')
const GypsyShadows = lazyRouteComponent(() => import('@/features/spirit/BookPage'), 'GypsyShadows')
const DECK_PARTS = PAGES.filter((p) => p.parent === 'taro' || p.parent === 'baralho-cigano').map((p) => p.key)
const DreamsPage = lazyRouteComponent(() => import('@/features/spirit/DreamsPage'), 'DreamsPage')
const YearPage = lazyRouteComponent(() => import('@/features/spirit/YearPage'), 'YearPage')
const PropertiesPage = lazyRouteComponent(() => import('@/features/spirit/PropertiesPage'), 'PropertiesPage')
/** p = a página ou ficha aberta; r = o registro aberto; parte = a aba; v = a seção do livro; ano = o ano da Rota. */
const ArtistsPage = lazyRouteComponent(() => import('@/features/music/ArtistsPage'), 'ArtistsPage')
const AuthorsPage = lazyRouteComponent(() => import('@/features/books/AuthorsPage'), 'AuthorsPage')
const PeoplePage = lazyRouteComponent(() => import('@/features/people/PeoplePage'), 'PeoplePage')
const TripsPage = lazyRouteComponent(() => import('@/features/trips/TripsPage'), 'TripsPage')
const DocumentsPage = lazyRouteComponent(() => import('@/features/documents/DocumentsPage'), 'DocumentsPage')
const LifePage = lazyRouteComponent(() => import('@/features/life/LifePage'), 'LifePage')
/** id = a pessoa, a viagem, o documento ou o marco aberto; parte = a aba (viagens). */
const validateIdSearch = (s: Record<string, unknown>) => ({
  ...(typeof s.id === 'string' && /^[0-9a-f-]{36}$/.test(s.id) ? { id: s.id } : {}),
  ...(typeof s.parte === 'string' && /^[a-z]{1,20}$/.test(s.parte) ? { parte: s.parte } : {}),
})
const MonthFavoritesPage = lazyRouteComponent(() => import('@/features/monthfav/MonthFavoritesPage'), 'MonthFavoritesPage')
/** m = o mês da edição; f = o favorito aberto; parte = a aba; novo = abre a lateral de adicionar. */
const validateFavSearch = (s: Record<string, unknown>) => ({
  ...(/^\d{4}-(0[1-9]|1[0-2])$/.test(String(s.m)) ? { m: String(s.m) } : {}),
  ...(typeof s.f === 'string' && /^[0-9a-f-]{36}$/.test(s.f) ? { f: s.f } : {}),
  ...(typeof s.parte === 'string' && /^[a-z]{1,20}$/.test(s.parte) ? { parte: s.parte } : {}),
})
const PlanningPage = lazyRouteComponent(() => import('@/features/planning/PlanningPage'), 'PlanningPage')
/** parte = a aba; m = o mês; s = a semana; e = a etapa; sub = a parte da etapa. */
const validatePlanSearch = (s: Record<string, unknown>) => ({
  ...(['mes', 'semana', 'historico', 'ajustes'].includes(String(s.parte)) ? { parte: String(s.parte) } : {}),
  ...(/^\d{4}-(0[1-9]|1[0-2])$/.test(String(s.m)) ? { m: String(s.m) } : {}),
  ...(/^\d{4}-\d{2}-\d{2}$/.test(String(s.s)) ? { s: String(s.s) } : {}),
  ...(typeof s.e === 'string' && /^[a-z0-9-]{1,60}$/.test(s.e) ? { e: s.e } : {}),
  ...(typeof s.sub === 'string' && /^[a-z0-9-]{1,60}$/.test(s.sub) ? { sub: s.sub } : {}),
})
const validateSpiritSearch = (s: Record<string, unknown>) => ({
  ...(typeof s.p === 'string' && /^[0-9a-f-]{36}$/.test(s.p) ? { p: s.p } : {}),
  ...(typeof s.r === 'string' && /^[0-9a-f-]{36}$/.test(s.r) ? { r: s.r } : {}),
  ...(typeof s.parte === 'string' && /^[a-z-]{1,30}$/.test(s.parte) ? { parte: s.parte } : {}),
  ...(typeof s.v === 'string' && /^[a-z-]{1,30}$/.test(s.v) ? { v: s.v } : {}),
  ...(typeof s.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.d) ? { d: s.d } : {}),
  ...(Number.isInteger(Number(s.ano)) && Number(s.ano) >= 1900 && Number(s.ano) <= 2300 ? { ano: Number(s.ano) } : {}),
})

/** Estudos: ?g=<id> abre o idioma, a categoria ou o continente. */
const validateStudySearch = (s: Record<string, unknown>) => ({
  ...(typeof s.g === 'string' && /^[0-9a-f-]{36}$/.test(s.g) ? { g: s.g } : {}),
  ...(s.v === 'pesquisar' ? { v: 'pesquisar' as const, ...(typeof s.t === 'string' && /^[0-9a-f-]{36}$/.test(s.t) ? { t: s.t } : {}) } : {}),
})
const validateScopeSearch = (s: Record<string, unknown>) => ({
  ...(typeof s.a === 'string' && ['idiomas', 'pessoais', 'curiosidades', 'paises'].includes(s.a) ? { a: s.a } : {}),
  ...validateStudySearch(s),
  ...(typeof s.l === 'string' && /^[A-C][12]?$/.test(s.l) ? { l: s.l } : {}),
  ...(typeof s.t === 'string' && /^[0-9a-f-]{36}$/.test(s.t) ? { t: s.t } : {}),
})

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

/**
 * Sistema (22/12): virou só uma categoria do menu; Aparência, Configurações, Lixeira e Cofre são páginas comuns (/sistema/…).
 * O Guia saiu. Os endereços antigos (/sistema e as abas ?aba=, /configuracoes, /guia, /cofre, /ajuda, /sistema/guia) levam para a página certa.
 */
const SETTINGS_SECTIONS = ['regiao', 'dados', 'sobre']
const systemTarget = (key: string, search: Record<string, unknown>): { to: string; search: Record<string, string> } => {
  const aba = typeof search.aba === 'string' ? search.aba : key
  const pagina: Record<string, string> = typeof search.pagina === 'string' && PAGES.some((p) => p.key === search.pagina) ? { pagina: search.pagina } : {}
  if (aba === 'cofre') return { to: '/sistema/cofre', search: {} }
  if (aba === 'lixeira' || search.secao === 'lixeira') return { to: '/sistema/lixeira', search: {} }
  if (aba === 'aparencia' || search.secao === 'aparencia') return { to: '/sistema/aparencia', search: pagina }
  if (aba === 'configuracoes' && !SETTINGS_SECTIONS.includes(search.secao as string)) return { to: '/sistema/aparencia', search: pagina }
  return { to: '/sistema/configuracoes', search: {} }
}
const oldSystemRoutes = ['/sistema', '/configuracoes', '/guia', '/cofre', '/ajuda', '/sistema/guia'].map((path) =>
  createRoute({
    getParentRoute: () => rootRoute,
    path,
    validateSearch: (s: Record<string, unknown>) => s,
    beforeLoad: ({ search }) => {
      throw redirect({ ...(systemTarget(path.split('/').pop() ?? '', search) as { to: '/' }), replace: true })
    },
  }),
)

const SPECIAL: Record<string, (() => React.JSX.Element) | ReturnType<typeof lazyRouteComponent>> = { 'financas-cartoes': CardsPage, 'saude-remedios': MedsPage, artistas: ArtistsPage, 'biblioteca-autores': AuthorsPage, pessoas: PeoplePage, viagens: TripsPage, documentos: DocumentsPage, 'linha-da-vida': LifePage, planejamento: PlanningPage, 'favoritos-do-mes': MonthFavoritesPage, espiritualidade: SpiritHome, bruxaria: WitchPage, pombagira: PombagiraPage, 'bruxaria-grimorio': spiritBook('WitchGrimoire'), 'bruxaria-sombras': spiritBook('WitchShadows'), 'pombagira-grimorio': spiritBook('PombagiraGrimoire'), 'pombagira-sombras': spiritBook('PombagiraShadows'), 'calendario-espiritual': SpiritCalendarPage, 'biblioteca-espiritual': SpiritLibraryPage, 'bruxaria-calendario': WitchCalendarPage, 'pombagira-calendario': PombagiraCalendarPage, ...Object.fromEntries(TRADITION_PARTS.map((k) => [k, TraditionPart])), 'conexao-espiritual': ConnectionPage, taro: TarotPage, 'baralho-cigano': GypsyPage, ...Object.fromEntries(DECK_PARTS.map((k) => [k, k.startsWith('taro') ? TarotPage : GypsyPage])), 'taro-sombras': TarotShadows, 'baralho-cigano-sombras': GypsyShadows, 'taro-grimorio': TarotGrimoire, 'baralho-cigano-grimorio': GypsyGrimoire, 'estoque-espiritual': FoodPage, sonhos: DreamsPage, 'rota-do-ano': YearPage, 'propriedades-magicas': PropertiesPage, 'montar-rotina': PlannerPage, aparencia: AppearancePage, configuracoes: ConfigPage, lixeira: TrashPage, cofre: VaultSystemPage, inbox: InboxPage, calendario: CalendarPage, pendencias: PendingPage, habitos: HabitsPage, casa: HousePage, 'casa-catalogo': CatalogPage, 'casa-rotina': HouseRoutinePage, 'casa-montar': HousePlanPage, metas: GoalsPage, explorar: ExplorePage, 'explorar-avaliacoes': PlaceReviewsPage, avaliacoes: AllReviewsPage, 'wishlist-avaliacoes': WishReviewsPage, 'compras-avaliacoes': PurchaseReviewsPage, inspiracoes: InspirationsPage, generos: GenresPage, 'generos-midia': GenresMediaPage, 'generos-musica': GenresMusicPage, assistir: WatchPage, 'assistir-filmes': FilmsPage, 'assistir-series': SeriesPage, 'assistir-colecoes': CollectionsPage, 'assistir-avaliacoes': ReviewsPage, biblioteca: LibraryPage, 'biblioteca-livros': BooksPage, 'biblioteca-estante': ShelfPage, 'biblioteca-sagas': SagasPage, 'biblioteca-avaliacoes': ReadingDiaryPage, 'diario-leitura': ReadingDiaryPage, 'diario-pessoal': JournalHome, 'diario-pessoal-dia': JournalDayPage, 'diario-pessoal-arquivo': JournalArchivePage, 'diario-pessoal-tudo': WritingsPage, 'diario-pessoal-retrospectiva': JournalRetroPage, hobbies: HobbiesPage, wishlist: WishlistPage, ouvir: ListenPage, musica: MusicPage, sons: SoundsPage, 'ouvir-avaliacoes': AlbumReviewsPage, financas: FinanceOverviewPage, 'financas-entradas': IncomesPage, 'financas-fixas': BillsPage, 'financas-variaveis': ExpensesPage, 'financas-investimentos': InvestmentsPage, poemas: PoemsHome, 'poemas-biblioteca': PoemLibraryPage, 'poemas-colecoes': PoemCollectionsPage, 'poemas-fragmentos': PoemFragmentsPage, 'poemas-laboratorio': PoemLabPage, 'poemas-oficina': PoemWorkshopPage, 'poemas-mapa': PoemMapPage, diario: DiaryHome, 'diario-jornadas': JourneysPage, 'diario-emocional': EmotionalPage, 'diario-ferramentas': ToolsPage, 'diario-evolucao': EvolutionPage, 'diario-revisoes': DiaryReviewsPage, 'diario-arquivo': ArchivePage, beleza: BeautyHome, 'beleza-catalogo': BeautyCatalogPage, 'beleza-rotina': BeautyRoutinePage, 'beleza-produtos': BeautyProductsPage, 'identidade-visual': VisualPage, 'guarda-roupa': WardrobePage, saude: HealthHome, 'saude-medicos': DoctorsPage, 'saude-especialidades': SpecialtiesPage, 'saude-profissionais': ProsPage, 'saude-treinos': TrainingPage, 'treinos-rotina': TrainingRoutinePage, 'treinos-catalogo': WorkoutCatalogPage, 'treinos-exercicios': ExerciseCatalogPage, 'treinos-montar': TrainingPlanPage, 'treinos-evolucao': TrainingEvolutionPage, 'saude-ocorrencias': OccurrencesPage, 'saude-progresso': ProgressPage, estudos: StudiesHome, 'estudos-idiomas': LanguagesPage, 'estudos-pessoais': PersonalPage, 'estudos-curiosidades': CuriositiesPage, 'estudos-paises': CountriesPage, 'estudos-biblioteca': StudyLibraryPage, 'estudos-materiais': StudyMaterialsPage, 'estudos-fichario': BinderPage, 'estudos-calendario': StudyCalendarPage, alimentacao: FoodPage, 'alimentacao-refeicoes': FoodPage, 'alimentacao-receitas': FoodPage, 'alimentacao-biblioteca': FoodPage, 'alimentacao-estoque': FoodPage, 'casa-estoque': FoodPage, 'alimentacao-mercado': FoodPage, mercado: ShopPage, 'compras-gerais': ShopPage, 'compras-mercado': ShopPage, 'compras-listas': ShopPage }
/** Páginas que viraram aba de outra: o endereço antigo leva para a aba (ex.: /rotina → Calendário, visão diária). */
const INSIDE: Record<string, { to: string; search: Record<string, string> }> = { rotina: { to: '/calendario', search: { visao: 'dia' } } }
/** Páginas que guardam a visão e a data na URL (ex.: /calendario?visao=dia&data=2026-12-03). */
const SEARCH: Record<string, (s: Record<string, unknown>) => Record<string, unknown>> = { 'financas-cartoes': (s) => ({ ...(typeof s.cartao === 'string' ? { cartao: s.cartao } : {}), ...(typeof s.fatura === 'string' && /^\d{4}-\d{2}$/.test(s.fatura) ? { fatura: s.fatura } : {}) }), 'saude-remedios': (s) => ({ ...(typeof s.tomei === 'string' ? { tomei: s.tomei } : {}), ...(typeof s.adiar === 'string' ? { adiar: s.adiar } : {}) }), pessoas: validateIdSearch, viagens: validateIdSearch, documentos: validateIdSearch, 'linha-da-vida': validateIdSearch, planejamento: validatePlanSearch, 'favoritos-do-mes': validateFavSearch, 'bruxaria': validateSpiritSearch, 'pombagira': validateSpiritSearch, 'bruxaria-grimorio': validateSpiritSearch, 'bruxaria-sombras': validateSpiritSearch, 'pombagira-grimorio': validateSpiritSearch, 'pombagira-sombras': validateSpiritSearch, 'conexao-espiritual': validateSpiritSearch, 'taro': validateSpiritSearch, ...Object.fromEntries(DECK_PARTS.map((k) => [k, validateSpiritSearch])), 'estoque-espiritual': validateFoodSearch, 'baralho-cigano': validateSpiritSearch, 'sonhos': validateSpiritSearch, 'rota-do-ano': validateSpiritSearch, 'propriedades-magicas': validateSpiritSearch, ...Object.fromEntries(TRADITION_PARTS.map((k) => [k, validateSpiritSearch])), ...Object.fromEntries(['calendario-espiritual', 'bruxaria-calendario', 'pombagira-calendario'].map((k) => [k, (s: Record<string, unknown>) => validateCalendarSearch(s) as Record<string, unknown>])), 'saude-especialidades': (s) => (typeof s.esp === 'string' ? { esp: s.esp } : {}), 'casa-catalogo': (s) => (typeof s.comodo === 'string' && /^[\w-]{1,40}$/.test(s.comodo) ? { comodo: s.comodo } : {}), aparencia: validateAppearanceSearch, generos: (s) => (typeof s.g === 'string' ? { g: s.g } : {}), calendario: validateCalendarSearch, 'assistir-filmes': validateWatchSearch, 'assistir-series': validateWatchSearch, 'assistir-colecoes': validateWatchSearch, 'biblioteca-livros': validateBookSearch, hobbies: validateHobbySearch, musica: validateMusicSearch, sons: validateSoundSearch, 'wishlist-avaliacoes': validateReviewSearch, 'compras-avaliacoes': validateReviewSearch, avaliacoes: validateReviewSearch, 'assistir-avaliacoes': validateReviewSearch, 'biblioteca-avaliacoes': validateReadingSearch, 'diario-leitura': validateReadingSearch, 'diario-pessoal-dia': validateDaySearch, 'diario-pessoal-tudo': validateWritingsSearch, 'explorar-avaliacoes': validateReviewSearch, 'ouvir-avaliacoes': validateReviewSearch, 'biblioteca-sagas': validateSagasSearch, 'poemas-colecoes': validateCollectionSearch, 'poemas-oficina': validateWorkshopSearch, 'diario-jornadas': validateJourneysSearch, 'diario-ferramentas': validateToolsSearch, 'diario-revisoes': validateReviewsSearch, 'diario-arquivo': validateArchiveSearch, 'beleza-produtos': (s) => (typeof s.area === 'string' ? { area: s.area } : {}), 'identidade-visual': validateVisualSearch, 'guarda-roupa': validateWardrobeSearch, 'saude-ocorrencias': (s) => ({ ...(typeof s.id === 'string' ? { id: s.id } : {}), ...(typeof s.ep === 'string' ? { ep: s.ep } : {}) }), 'estudos-idiomas': validateStudySearch, 'estudos-pessoais': validateStudySearch, 'estudos-curiosidades': validateStudySearch, 'estudos-paises': validateStudySearch, 'estudos-materiais': validateScopeSearch, 'estudos-fichario': validateScopeSearch, 'estudos-biblioteca': validateScopeSearch, alimentacao: validateFoodSearch, 'alimentacao-refeicoes': validateFoodSearch, 'alimentacao-receitas': validateFoodSearch, 'alimentacao-biblioteca': validateFoodSearch, 'casa-estoque': validateFoodSearch, 'alimentacao-estoque': validateFoodSearch, 'alimentacao-mercado': validateFoodSearch, mercado: validateFoodSearch, 'compras-gerais': validateFoodSearch, 'compras-mercado': validateFoodSearch, 'compras-listas': validateFoodSearch }

/** Páginas provisórias: rotas geradas a partir do menu, prontas para receber o conteúdo real. */
const pageRoutes = PAGES.filter((p) => p.key !== 'dashboard').map((p) => {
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

/** O endereço antigo /wishlist leva para Finanças › Wishlist. */
const oldWishRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/wishlist',
  beforeLoad: () => {
    throw redirect({ to: '/pilares/financas/wishlist', replace: true } as never)
  },
})

/** A antiga “Mercado e cardápio” (15/12): virou Mercado, em Finanças; o cardápio saiu. */
const oldMarketRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/mercado-e-cardapio',
  beforeLoad: () => {
    throw redirect({ to: '/pilares/financas/compras/mercado', replace: true } as never)
  },
})

/** A página Mercado de Finanças virou Compras (22/12): o endereço antigo leva ao Mercado de Compras. */
const oldFinMarketRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/pilares/financas/mercado',
  beforeLoad: () => {
    throw redirect({ to: '/pilares/financas/compras/mercado', replace: true } as never)
  },
})

/** A antiga página Privacidade do Diário (15/12): exportar e apagar foram para o Arquivo pessoal; o texto, para o próprio Arquivo. */
const oldDiaryPrivacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/palavras/diario/privacidade',
  beforeLoad: () => {
    throw redirect({ to: '/palavras/diario/arquivo', replace: true } as never)
  },
})

/** “Tudo que escrevi” saiu de dentro do Diário e virou página de Palavras (31/12). */
const oldWritingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/palavras/meu-diario/tudo',
  validateSearch: validateWritingsSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/palavras/tudo-que-escrevi', search, replace: true } as never)
  },
})

/** A antiga Biblioteca › Avaliações (22/12): virou o Diário de leitura (a mesma página, as mesmas avaliações). */
const oldBookReviewsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/biblioteca/avaliacoes',
  validateSearch: (s: Record<string, unknown>) => s,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/biblioteca/diario-de-leitura', search: { parte: 'avaliacoes', ...validateReadingSearch(search) }, replace: true } as never)
  },
})

/** “Lendo agora” e “Meu diário” viraram um caderno só (27/12): os endereços antigos levam para o Diário de leitura. */
const oldReadingRoutes = ['lendo-agora', 'meu-diario'].map((old) =>
  createRoute({
    getParentRoute: () => rootRoute,
    path: `/palavras/diario-de-leitura/${old}`,
    validateSearch: (s: Record<string, unknown>) => s,
    beforeLoad: ({ search }) => {
      throw redirect({ to: '/palavras/diario-de-leitura', search: validateReadingSearch(search), replace: true } as never)
    },
  }),
)

/** Treinos e Alimentação saíram da Saúde e foram para Corpo (22/12): os endereços antigos levam para os novos. */
/** o Caderno e o Hoje do Diário viraram uma página só (23/12) */
const oldJournalNotebookRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/palavras/meu-diario/caderno',
  validateSearch: validateNotebookDaySearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/palavras/meu-diario/dia', search, replace: true } as never)
  },
})
const oldBodyRoutes = (['treinos', 'alimentacao'] as const).map((k) =>
  createRoute({
    getParentRoute: () => rootRoute,
    path: `/pilares/saude/${k}`,
    validateSearch: (s: Record<string, unknown>) => s,
    beforeLoad: ({ search }) => {
      throw redirect({ to: `/corpo/${k}`, search, replace: true } as never)
    },
  }),
)

/** Página completa de cada coisa: /ver/<tipo>/<id> (atividade, tarefa, hábito, meta, álbum…). */
const itemRoute = createRoute({ getParentRoute: () => rootRoute, path: '/ver/$tipo/$id', component: ItemRoutePage, validateSearch: validateItemSearch, staticData: { pageKey: 'item' } })

/** As mini rotinas moram em Calendário › Montar a rotina (22/12): o endereço antigo leva para lá. */
const minisRoute = createRoute({ getParentRoute: () => rootRoute, path: '/calendario/mini-rotinas', beforeLoad: () => { throw redirect({ to: '/calendario/montar-a-rotina', hash: 'mini-rotinas', replace: true } as never) } })

/** Poemas: cada poema (ler ou escrever). /palavras/poemas/poema/novo começa um poema. */
const poemRoute = createRoute({ getParentRoute: () => rootRoute, path: '/palavras/poemas/poema/$id', component: PoemRoutePage, validateSearch: validatePoemSearch, staticData: { pageKey: 'poemas' } })

/** Diário terapêutico: cada capítulo de uma jornada (número) ou a Integração dela (/integracao). */
const diarySessionRoute = createRoute({ getParentRoute: () => rootRoute, path: '/palavras/diario/jornadas/$jornada/$capitulo', component: SessionPage, validateSearch: validateSessionSearch, staticData: { pageKey: 'diario-jornadas' } })

// o caderno de um tópico numa página grande, como no Notion (21/12)
const StudyNotebookPage = lazyRouteComponent(() => import('@/features/studies/NotebookPage'), 'NotebookRoutePage')
const validateNotebookSearch = (s: Record<string, unknown>): { p?: string } => (typeof s.p === 'string' && /^[\w-]{1,40}$/.test(s.p) ? { p: s.p } : {})
const notebookRoute = createRoute({ getParentRoute: () => rootRoute, path: '/pilares/estudos/caderno/$id', component: StudyNotebookPage, validateSearch: validateNotebookSearch, staticData: { pageKey: 'estudos' } })
const routeTree = rootRoute.addChildren([notebookRoute, oldJournalNotebookRoute, dashboardRoute, ...oldSystemRoutes, oldMusicRoute, oldWishRoute, oldDiaryPrivacyRoute, oldWritingsRoute, oldMarketRoute, oldFinMarketRoute, oldBookReviewsRoute, ...oldReadingRoutes, ...oldBodyRoutes, itemRoute, minisRoute, poemRoute, diarySessionRoute, ...pageRoutes])

/**
 * Navegação sem piscar (D203): se a página nova demora (o arquivo dela ainda está chegando), em vez de
 * continuar mostrando a página anterior aparece logo o cabeçalho da página nova; e, com o aparelho parado,
 * os arquivos das páginas que carregam sob demanda já vão sendo baixados.
 */
export const router = createRouter({ routeTree, defaultPreload: 'intent', scrollRestoration: true, defaultPendingMs: 120, defaultPendingMinMs: 150, defaultPendingComponent: RoutePending, defaultErrorComponent: ErrorScreen })

if (typeof window !== 'undefined') {
  const preload = () => {
    for (const c of Object.values(SPECIAL)) void (c as { preload?: () => Promise<void> }).preload?.()
  }
  setTimeout(() => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(preload, { timeout: 5000 }) : preload()), 3000)
}
