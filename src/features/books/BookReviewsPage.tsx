import { pageByKey } from '@/config/navigation'
import { PageHeader } from '../common/PageHeader'
import { ReviewsHub } from '../reviews/ReviewsHub'

/** Avaliações da Biblioteca: os livros lidos que faltam escrever e as escritas guiadas já feitas. */
export function BookReviewsPage() {
  const page = pageByKey('biblioteca-avaliacoes')!
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <ReviewsHub scope={['livro']} emptyPending="Nada pendente. Quando você marcar um livro como Lido, ele aparece aqui pedindo a avaliação." />
      </div>
    </>
  )
}
