import { pageByKey } from '@/config/navigation'
import { PageHeader } from '../common/PageHeader'
import { ReviewsHub } from './ReviewsHub'

/** Avaliações (Interesses): filmes, séries, livros e lugares juntos, com as abas "Escritas" e "Para escrever". */
export function AllReviewsPage() {
  const page = pageByKey('avaliacoes')!
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <ReviewsHub scope={['filme', 'serie', 'livro', 'lugar']} emptyPending="Nada pendente. Filmes, séries e livros terminados e lugares visitados aparecem aqui pedindo a avaliação." />
      </div>
    </>
  )
}

/** Avaliações do Explorar: os lugares visitados. */
export function PlaceReviewsPage() {
  const page = pageByKey('explorar-avaliacoes')!
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <ReviewsHub scope={['lugar']} emptyPending="Nada pendente. Quando você marcar um lugar como visitado, ele aparece aqui pedindo a avaliação." />
      </div>
    </>
  )
}
