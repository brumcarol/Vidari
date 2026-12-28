import { Music2, MoonStar, Sparkles } from 'lucide-react'
import { Button } from '@/design-system/components'
import { addDaysISO, todayISO } from '@/lib/format'
import { DayMarkList } from '../calendar/DayMarks'
import { useCloseDay } from '../dashboard/closeDayState'
import { useMissing } from '../dashboard/CloseDay'
import { PastDays } from '../dashboard/extra/juntos'
import { usePlayedOn } from '../music/played'
import { useMixes } from '../music/useMusicData'
import { useLinkables, useOpenRef } from '../links/useLinkables'

/** O que o resto do app sabe do dia (28/12): fechar o dia, o que apareceu, o que tocou e o mesmo dia em outros tempos. Só leitura. */
export function DayMore({ day }: { day: string }) {
  const today = todayISO()
  const open = useCloseDay((s) => s.open)
  const left = useMissing(day).length
  // dias antigos não cobram nada: só hoje e a última semana
  const can = day <= today && day >= addDaysISO(today, -7) && left > 0
  return (
    <div className="day-more">
      {can && (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => open(day)}>
          <MoonStar aria-hidden /> Fechar o dia ({left})
        </Button>
      )}
      <DayMarkList date={day} title="Também neste dia" listed={['diario', 'terapeutico']} />
      <Played day={day} />
      <PastDays day={day} title="Neste dia, em outros tempos" />
    </div>
  )
}
const TYPES: Record<string, string> = { link: 'playlist', track: 'musica', album: 'album' }
function Played({ day }: { day: string }) {
  const refs = usePlayedOn(day)
  const { ready, own } = useMixes()
  const { find } = useLinkables()
  const openRef = useOpenRef()
  const list = refs.flatMap((r): { r: string; name: string; go?: () => void }[] => {
    const [k, id] = r.split(':') as [string, string]
    if (k === 'mix') {
      const m = [...own, ...ready].find((x) => x.id === id)
      return m ? [{ r, name: m.name}] : []
    }
    const o = find({ type: TYPES[k]!, id })
    return o ? [{ r, name: o.title, go: () => openRef({ type: TYPES[k]!, id }) }] : []
  })
  if (!list.length) return null
  return (
    <section aria-label="O que tocou neste dia">
      <h3>O que tocou</h3>
      <div className="flex flex-wrap gap-1.5">
        {list.map((x) =>
          x.go ? (
            <button key={x.r} type="button" className="chip" onClick={x.go}>
              <Music2 aria-hidden className="h-3.5 w-3.5" /> {x.name}
            </button>
          ) : (
            <span key={x.r} className="chip is-static">
              <Sparkles aria-hidden className="h-3.5 w-3.5" /> {x.name}
            </span>
          ),
        )}
      </div>
    </section>
  )
}
