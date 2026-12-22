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
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36 tablet:pt-7">
        <GeneralPlanner head={<PageHeader page={pageByKey('montar-rotina')!} bare />} cards={cards} onCards={() => setCards((v) => !v)} />
        {cards && <MiniRoutinesSection />}
      </div>
    </>
  )
}
