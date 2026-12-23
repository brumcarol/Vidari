import { PlaceReviews } from '../explore/PlaceReviews'
import { ReviewsPageShell } from './ReviewsHub'

/** Avaliações (Interesses): filmes, séries, livros, sagas, lugares e álbuns juntos, com as subpáginas Escritas e Para escrever. */
export function AllReviewsPage() {
  return <ReviewsPageShell pageKey="avaliacoes" scope={['filme', 'serie', 'livro', 'saga', 'lugar', 'album']} emptyPending="Nada pendente. Filmes, séries, livros e sagas terminados, lugares visitados e álbuns aparecem aqui pedindo a avaliação." />
}

/** Avaliações do Explorar: os lugares visitados e os itens e produtos juntos, cada lugar com o que ela pediu lá (prévia de 22/12). */
export function PlaceReviewsPage() {
  return (
    <ReviewsPageShell
      pageKey="explorar-avaliacoes"
      scope={['lugar']}
      emptyPending=""
      replace={<PlaceReviews />}
    />
  )
}

/** Avaliações do Ouvir: os álbuns (a 3ª subpágina do Ouvir, prévia de 09/12). */
export function AlbumReviewsPage() {
  return <ReviewsPageShell pageKey="ouvir-avaliacoes" scope={['album']} emptyPending="Nada pendente. Os álbuns que você puser em Música aparecem aqui pedindo a avaliação." />
}
