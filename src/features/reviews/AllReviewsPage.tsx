import { useNavigate, useSearch } from '@tanstack/react-router'
import { PillGroup } from '@/design-system/components'
import { ItemReviews, PlaceReviewCards } from '../explore/ItemReviews'
import { ReviewsPageShell, type ReviewSearch } from './ReviewsHub'

/** Avaliações (Interesses): filmes, séries, livros, sagas, lugares e álbuns juntos, com as subpáginas Escritas e Para escrever. */
export function AllReviewsPage() {
  return <ReviewsPageShell pageKey="avaliacoes" scope={['filme', 'serie', 'livro', 'saga', 'lugar', 'album']} emptyPending="Nada pendente. Filmes, séries, livros e sagas terminados, lugares visitados e álbuns aparecem aqui pedindo a avaliação." />
}

/** Avaliações do Explorar: os lugares visitados. */
export function PlaceReviewsPage() {
  const rs = useSearch({ strict: false }) as ReviewSearch
  const navigate = useNavigate()
  const cat = rs.cat === 'itens' ? 'itens' : 'lugares'
  const tabs = (
    <PillGroup active={cat} className="view-tabs self-start" role="tablist" aria-label="Categorias das Avaliações">
      {(['lugares', 'itens'] as const).map((c) => (
        <button key={c} type="button" role="tab" aria-selected={cat === c} className="view-tab" onClick={() => void navigate({ to: '.', search: c === 'itens' ? { cat: 'itens' } : {} } as never)}>
          {c === 'itens' ? 'Itens e produtos' : 'Lugares'}
        </button>
      ))}
    </PillGroup>
  )
  return (
    <ReviewsPageShell pageKey="explorar-avaliacoes" scope={['lugar']} emptyPending="Nada pendente. Quando você marcar um lugar como visitado, ele aparece aqui pedindo a avaliação." top={tabs} replace={cat === 'itens' ? <ItemReviews /> : undefined} before={cat === 'lugares' ? <PlaceReviewCards /> : undefined} />
  )
}

/** Avaliações do Ouvir: os álbuns (a 3ª subpágina do Ouvir, prévia de 09/12). */
export function AlbumReviewsPage() {
  return <ReviewsPageShell pageKey="ouvir-avaliacoes" scope={['album']} emptyPending="Nada pendente. Os álbuns que você puser em Música aparecem aqui pedindo a avaliação." />
}
