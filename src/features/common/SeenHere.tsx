import { useContext } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useSeenDays } from '../calendar/useDayMarks'
import { useInPeek } from '../item/peek'
import { dateShort, relativeDay, todayISO } from '@/lib/format'
import { ItemPropsTarget } from './customProps'

/** “Última vez” (28/12): os dias em que esta coisa apareceu no app; tocar num deles abre a página do dia. */
export function SeenHere() {
  const target = useContext(ItemPropsTarget)
  return target ? <Days tipo={target.scope} id={target.id} /> : null
}
function Days({ tipo, id }: { tipo: string; id: string }) {
  const today = todayISO()
  const days = useSeenDays(tipo, id).filter((d) => d <= today)
  const peek = useInPeek()
  const navigate = useNavigate()
  if (!days.length) return null
  const shown = days.slice(0, peek ? 5 : 12)
  return (
    <section className="item-panel seen" aria-label="Última vez">
      <h2 className="item-panel-title">
        Última vez: {(relativeDay(days[0]!, today) ?? dateShort(days[0]!)).toLowerCase()}
        <small>{days.length === 1 ? 'um dia' : `${days.length} dias no total`}</small>
      </h2>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((d) => (
          <button key={d} type="button" className="chip" aria-label={`Abrir o dia ${dateShort(d)}`} onClick={() => void navigate({ to: '/palavras/meu-diario/dia' as never, search: { d } as never })}>
            {dateShort(d)}
          </button>
        ))}
        {days.length > shown.length && <small className="self-center text-muted">e mais {days.length - shown.length}</small>}
      </div>
    </section>
  )
}
