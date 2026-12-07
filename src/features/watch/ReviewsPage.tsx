import { ReviewsPageShell } from '../reviews/ReviewsHub'

/** Avaliações de Assistir: o que falta escrever e o que já foi escrito (filmes, séries, temporadas, episódios e franquias). */
export function ReviewsPage() {
  return <ReviewsPageShell pageKey="assistir-avaliacoes" scope={['filme', 'serie']} emptyPending="Nada pendente. Quando você marcar um filme, uma série, uma temporada ou uma franquia inteira como terminada, ela aparece aqui pedindo a avaliação." />
}
