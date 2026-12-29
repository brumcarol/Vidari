import { lazy, Suspense, useEffect } from 'react'
import { useCollection } from '@/data/hooks'
import { useParams, useSearch } from '@tanstack/react-router'
import { CalendarItemPage } from './CalendarItemPage'
import { GoalPage, ProjectPage } from './GoalPage'
import { HouseTaskPage } from './HouseTaskPage'
import { ArtistPage } from './ArtistItemPage'
import { AuthorPage } from './AuthorItemPage'
import { AlbumPage, PlaylistPage, TrackPage } from './MusicItemPages'
import { InspirationPage, PlacePage, WishPage } from './OtherItemPages'
import { ItemHero, ItemPage, useGoBack } from './ItemShell'
import { WithItemProps } from '../common/customProps'
import { MiniRoutinePage } from '../routine/MiniRoutinePage'
import { useNavigate } from '@tanstack/react-router'
import { SagaPage } from '../books/SagaPage'
import { PlaceItemPage } from '../explore/PlaceItemPage'
import { ReviewReadPage } from '../reviews/ReviewReadPage'
import { shelfRoute } from './shelf-route'
import { GenrePage } from '../genres/GenrePage'

/** Os tipos de página completa que abrem em /ver/<tipo>/<id>. */
export const ITEM_KINDS = ['atividade', 'tarefa', 'habito', 'compromisso', 'casa', 'meta', 'projeto', 'musica', 'album', 'artista', 'autor', 'playlist', 'desejo', 'inspiracao', 'lugar', 'item', 'mini', 'saga', 'genero', 'cuidado', 'produto', 'beleza', 'profissional', 'consulta', 'treino', 'exercicio', 'estudo', 'episodio', 'peca', 'look', 'paleta', 'referencia', 'painel', 'entrada', 'conta', 'gasto', 'investimento', 'espirito'] as const
export type ItemKind = (typeof ITEM_KINDS)[number]
export type ItemSearch = { data?: string; aba?: string }
export const validateItemSearch = (s: Record<string, unknown>): ItemSearch => ({
  data: typeof s.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.data) ? s.data : undefined,
  aba: typeof s.aba === 'string' ? s.aba : undefined,
})

// Beleza: as páginas carregam só quando abrem (14/12)
const ProductPage = lazy(() => import('../beauty/ItemPages').then((m) => ({ default: m.ProductPage })))
const BeautyTaskPage = lazy(() => import('../beauty/ItemPages').then((m) => ({ default: m.BeautyTaskPage })))
// 'cuidado' ficou como apelido de 'beleza' (links antigos): o cuidado agora é o item do Catálogo de beleza
const BEAUTY = { cuidado: BeautyTaskPage, produto: ProductPage, beleza: BeautyTaskPage } as const

// Saúde: as páginas grandes de profissional, consulta, treino e exercício (17/12)
const HEALTH = {
  profissional: lazy(() => import('../health/ItemPages').then((m) => ({ default: m.ProPage }))),
  consulta: lazy(() => import('../health/ItemPages').then((m) => ({ default: m.HealthItemPage }))),
  treino: lazy(() => import('../health/ItemPages').then((m) => ({ default: m.SessionPage }))),
  exercicio: lazy(() => import('../health/ItemPages').then((m) => ({ default: m.ExercisePage }))),
  // 22/12: o episódio de uma ocorrência tem paginazinha e página grande
  episodio: lazy(() => import('../health/EpisodePage').then((m) => ({ default: m.EpisodePage }))),
} as const

// Estudos: a página (o caderno) de cada tópico ou país (20/12)
const StudyTopicPage = lazy(() => import('../studies/TopicPage').then((m) => ({ default: m.StudyTopicPage })))

// 22/12: peças e looks do Guarda-roupa; paletas, referências e painéis da Identidade Visual abrem para ver
const BEAUTY_MORE = {
  peca: lazy(() => import('../wardrobe/ItemPages').then((m) => ({ default: m.PecaPage }))),
  look: lazy(() => import('../wardrobe/ItemPages').then((m) => ({ default: m.LookPage }))),
  paleta: lazy(() => import('../visual/ItemPages').then((m) => ({ default: m.PaletaPage }))),
  referencia: lazy(() => import('../visual/ItemPages').then((m) => ({ default: m.RefPage }))),
  painel: lazy(() => import('../visual/ItemPages').then((m) => ({ default: m.PainelPage }))),
} as const

// 22/12: entradas, contas fixas, gastos e investimentos de Finanças abrem para ver
const FIN = {
  entrada: lazy(() => import('../finance/FinItemPages').then((m) => ({ default: m.IncomeItemPage }))),
  conta: lazy(() => import('../finance/FinItemPages').then((m) => ({ default: m.BillItemPage }))),
  gasto: lazy(() => import('../finance/FinItemPages').then((m) => ({ default: m.ExpenseItemPage }))),
  investimento: lazy(() => import('../finance/FinItemPages').then((m) => ({ default: m.InvestmentItemPage }))),
} as const

// Espiritualidade (28/12): o endereço leva para o livro (ou a página) onde a ficha ou o registro mora
const SpiritRedirect = lazy(() => import('../spirit/SpiritRedirect').then((m) => ({ default: m.SpiritRedirect })))

const CAL = { atividade: 'routine', tarefa: 'task', habito: 'habit', compromisso: 'event' } as const

/** Página completa de qualquer coisa: escolhe o desenho certo pelo tipo do endereço. */
export function ItemRoutePage() {
  const { tipo, id } = useParams({ strict: false }) as { tipo: string; id: string }
  const search = useSearch({ strict: false }) as ItemSearch
  return <ItemView tipo={tipo} id={id} search={search} />
}

/** O desenho de cada tipo (usado na página grande e na paginazinha). */
export function ItemView({ tipo, id, search }: { tipo: string; id: string; search: ItemSearch }) {
  return (
    <WithItemProps tipo={tipo} id={id}>
      <ItemViewInner tipo={tipo} id={id} search={search} />
    </WithItemProps>
  )
}

function ItemViewInner({ tipo, id, search }: { tipo: string; id: string; search: ItemSearch }) {
  if (tipo in CAL) return <CalendarItemPage key={`${tipo}-${id}`} kind={CAL[tipo as keyof typeof CAL]} id={id} date={search.data} />
  if (tipo === 'meta') return <GoalPage key={id} id={id} />
  if (tipo === 'projeto') return <ProjectPage key={id} id={id} />
  if (tipo === 'casa') return <HouseTaskPage key={id} id={id} />
  if (tipo === 'musica') return <TrackPage key={id} id={id} tab={search.aba} />
  if (tipo === 'album') return <AlbumPage key={id} id={id} tab={search.aba} />
  if (tipo === 'autor') return <AuthorPage key={id} id={id} />
  if (tipo === 'artista') return <ArtistPage key={id} id={id} />
  if (tipo === 'playlist') return <PlaylistPage key={id} id={id} />
  if (tipo === 'desejo') return <WishPage key={id} id={id} />
  if (tipo === 'inspiracao') return <InspirationPage key={id} id={id} />
  if (tipo === 'lugar') return <PlacePage key={id} id={id} tab={search.aba} />
  if (tipo === 'item') return <PlaceItemPage key={id} id={id} tab={search.aba} />
  if (tipo === 'avaliacao') return <ReviewReadPage key={id} id={id} />
  if (tipo === 'saga') return <SagaRoutePage key={id} id={id} />
  if (tipo === 'genero') return <GenreRoutePage key={id} id={id} />
  if (tipo in BEAUTY) {
    const Page = BEAUTY[tipo as keyof typeof BEAUTY]
    return (
      <Suspense fallback={<p className="item-empty">Carregando…</p>}>
        <Page key={id} id={id} />
      </Suspense>
    )
  }
  if (tipo === 'estudo')
    return (
      <Suspense fallback={<p className="item-empty">Carregando…</p>}>
        <StudyTopicPage key={id} id={id} />
      </Suspense>
    )
  if (tipo === 'espirito')
    return (
      <Suspense fallback={<p className="item-empty">Abrindo…</p>}>
        <SpiritRedirect key={id} id={id} />
      </Suspense>
    )
  if (tipo in BEAUTY_MORE) {
    const Page = BEAUTY_MORE[tipo as keyof typeof BEAUTY_MORE]
    return (
      <Suspense fallback={<p className="item-empty">Carregando…</p>}>
        <Page key={id} id={id} />
      </Suspense>
    )
  }
  if (tipo in HEALTH) {
    const Page = HEALTH[tipo as keyof typeof HEALTH]
    return (
      <Suspense fallback={<p className="item-empty">Carregando…</p>}>
        <Page key={id} id={id} />
      </Suspense>
    )
  }
  if (tipo in FIN) {
    const Page = FIN[tipo as keyof typeof FIN]
    return (
      <Suspense fallback={<p className="item-empty">Carregando…</p>}>
        <Page key={id} id={id} />
      </Suspense>
    )
  }
  if (tipo === 'titulo' || tipo === 'livro' || tipo === 'leitura' || tipo === 'hobby') return <ShelfRedirect tipo={tipo} id={id} />
  if (tipo === 'mini') return <MiniRoutinePage key={id} id={id} tab={search.aba} />
  return <Unknown />
}

/** Filmes, séries, livros e hobbies têm a página grande dentro da estante deles: o endereço /ver leva para lá (28/12). */
function ShelfRedirect({ tipo, id }: { tipo: 'titulo' | 'livro' | 'leitura' | 'hobby'; id: string }) {
  const navigate = useNavigate()
  const titles = useCollection('titles').data
  const kind = titles?.find((x) => x.id === id)?.kind
  const wait = tipo === 'titulo' && !titles
  useEffect(() => {
    if (!wait) void navigate({ ...shelfRoute(tipo, id, kind), replace: true } as never)
  }, [wait, navigate, tipo, id, kind])
  return <p className="item-empty">Carregando…</p>
}

/** A página grande da saga: “← Voltar” leva de volta para onde ela estava (ou para Sagas). */
function SagaRoutePage({ id }: { id: string }) {
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/biblioteca/sagas' } as never))
  return <SagaPage sagaId={id} onBack={back} backLabel="Voltar" />
}

/** A página de cada gênero e subgênero: “← Voltar” leva de volta (ou para Gêneros). */
function GenreRoutePage({ id }: { id: string }) {
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/generos' } as never))
  return <GenrePage id={id} onBack={back} />
}

function Unknown() {
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/' }))
  return (
    <ItemPage color="var(--v-brand)" label="Página não encontrada">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind="VIDARI" title="Página não encontrada" />
    </ItemPage>
  )
}
