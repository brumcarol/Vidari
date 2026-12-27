import { PlaceReviews } from '../explore/PlaceReviews'
import { ReviewsPageShell } from './ReviewsHub'

/** Avaliações (Interesses): filmes, séries, livros, sagas, lugares e álbuns juntos, com as subpáginas Escritas e Para escrever. */
export function AllReviewsPage() {
  return <ReviewsPageShell pageKey="avaliacoes" scope={['filme', 'serie', 'livro', 'saga', 'lugar', 'album', 'desejo', 'compra']} emptyPending="Nada pendente. Filmes, séries, livros e sagas terminados, lugares visitados, álbuns e compras aparecem aqui pedindo a avaliação." />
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

/** Avaliações da Wishlist: o que ela achou do que comprou e chegou (27/12). */
export function WishReviewsPage() {
  return <ReviewsPageShell pageKey="wishlist-avaliacoes" scope={['desejo']} emptyPending="Nada pendente. O que você marcar como comprado na Wishlist aparece aqui pedindo a avaliação." />
}

/** Avaliações de Compras: as da Wishlist e das Compras gerais; do Mercado, só o que ela escolher no Histórico. */
export function PurchaseReviewsPage() {
  return <ReviewsPageShell pageKey="compras-avaliacoes" scope={['desejo', 'compra']} emptyPending="Nada pendente. O que você comprar nas Compras gerais e na Wishlist aparece aqui. Do Mercado, toque na estrela de um item no Histórico." />
}
