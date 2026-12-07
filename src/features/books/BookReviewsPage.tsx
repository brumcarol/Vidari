import { ReviewsPageShell } from '../reviews/ReviewsHub'

/** Avaliações da Biblioteca: os livros lidos que faltam escrever e as escritas guiadas já feitas. */
export function BookReviewsPage() {
  return <ReviewsPageShell pageKey="biblioteca-avaliacoes" scope={['livro']} emptyPending="Nada pendente. Quando você marcar um livro como Lido, ele aparece aqui pedindo a avaliação." />
}
