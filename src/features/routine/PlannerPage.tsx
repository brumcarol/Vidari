import { useEffect, useState } from 'react'
import { pageByKey } from '@/config/navigation'
import { PageHeader } from '../common/PageHeader'
import { GeneralPlanner } from './GeneralPlanner'
import { MiniRoutinesSection } from './MiniRoutinesPage'

/** Calendário › Montar a rotina (22/12, prévia aprovada): a semana inteira para encaixar, com as mini rotinas na mesma página. */
export function PlannerPage() {
  // os cartões das mini rotinas (marcar os passos, buscar e mudar a ordem) ficam guardados num botão
  const [cards, setCards] = useState(() => window.location.hash === '#mini-rotinas')
  useEffect(() => {
    if (window.location.hash === '#mini-rotinas') document.getElementById('mini-rotinas')?.scrollIntoView({ block: 'start' })
  }, [])
  return (
    <>
      <PageHeader page={pageByKey('montar-rotina')!} />
      <div className="mx-auto flex max-w-[1320px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <GeneralPlanner />
        <button type="button" className="btn btn-secondary btn-sm self-start" aria-expanded={cards} onClick={() => setCards((v) => !v)}>
          {cards ? 'Fechar os cartões das mini rotinas' : 'Ver as mini rotinas em cartões'}
        </button>
        {cards && <MiniRoutinesSection />}
      </div>
    </>
  )
}
