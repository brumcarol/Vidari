import { pageByKey } from '@/config/navigation'
import { PageHeader } from '../common/PageHeader'
import { ReviewsHub } from '../reviews/ReviewsHub'

/** Avaliações de Assistir: o que falta escrever e o que já foi escrito (filmes, séries, temporadas, episódios e franquias). */
export function ReviewsPage() {
  const page = pageByKey('assistir-avaliacoes')!
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <ReviewsHub scope={['filme', 'serie']} emptyPending="Nada pendente. Quando você marcar um filme, uma série, uma temporada ou uma franquia inteira como terminada, ela aparece aqui pedindo a avaliação." />
      </div>
    </>
  )
}
