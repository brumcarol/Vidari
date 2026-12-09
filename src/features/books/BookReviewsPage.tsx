import { ReviewsPageShell } from '../reviews/ReviewsHub'

/** Avaliações da Biblioteca: livros e sagas (Tudo, Livros, Sagas), os que faltam escrever e as escritas guiadas já feitas. */
export function BookReviewsPage() {
  return <ReviewsPageShell pageKey="biblioteca-avaliacoes" scope={['livro', 'saga']} emptyPending="Nada pendente. Quando você marcar um livro como Lido, ou terminar todos os livros de uma saga, ele aparece aqui pedindo a avaliação." />
}
