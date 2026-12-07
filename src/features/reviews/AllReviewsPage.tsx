import { ReviewsPageShell } from './ReviewsHub'

/** Avaliações (Interesses): filmes, séries, livros e lugares juntos, com as subpáginas Escritas e Para escrever. */
export function AllReviewsPage() {
  return <ReviewsPageShell pageKey="avaliacoes" scope={['filme', 'serie', 'livro', 'lugar']} emptyPending="Nada pendente. Filmes, séries e livros terminados e lugares visitados aparecem aqui pedindo a avaliação." />
}

/** Avaliações do Explorar: os lugares visitados. */
export function PlaceReviewsPage() {
  return <ReviewsPageShell pageKey="explorar-avaliacoes" scope={['lugar']} emptyPending="Nada pendente. Quando você marcar um lugar como visitado, ele aparece aqui pedindo a avaliação." />
}
