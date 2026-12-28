import { useState, type CSSProperties } from 'react'
import { cap, monthName } from '@/domain/favorites'
import { rangeLabel, weekPeriod, type PlanKind } from '@/domain/planning'
import { progressOf, stepsOf } from '@/domain/planning-stages'
import { dayMonth } from '@/lib/format'
import { bandColor, Pills } from '../monthfav/ui'
import { usePlanNav, type Planning } from './data'

const TONES = ['#5b4590', '#7a2f4c', '#2f6a78', '#94503a', '#3a5fa8', '#2f6b4f']

/** Todos os planejamentos, por mês e por semana de destino. Abrir um não mexe nos outros. */
export function History({ plan }: { plan: Planning }) {
  const nav = usePlanNav()
  const [kind, setKind] = useState<PlanKind>('mes')
  const list = plan.cycles.filter((c) => c.kind === kind).sort((a, b) => b.key.localeCompare(a.key))
  return (
    <>
      <div className="pl-bar">
        <Pills label="Histórico por" value={kind} options={[['mes', 'Meses'], ['semana', 'Semanas']] as const} onChange={setKind} />
      </div>
      {list.length ? (
        <div className="pl-his">
          {list.map((c) => {
            const p = progressOf(stepsOf(c.kind, c.key, plan.prefs, c), c)
            const tone = TONES[(kind === 'mes' ? Number(c.key.slice(5)) - 1 : Number(c.key.slice(8))) % TONES.length]!
            return (
              <button type="button" key={c.id} style={{ '--k': bandColor(tone) } as CSSProperties} onClick={() => nav.go(kind === 'mes' ? { parte: 'mes', m: c.key } : { parte: 'semana', s: c.key })}>
                <b>{kind === 'mes' ? cap(monthName(c.key)) : cap(rangeLabel(weekPeriod(c.key)))}</b>
                <span>{c.key.slice(0, 4)}</span>
                <span>
                  {p.ok} {p.ok === 1 ? 'revisada' : 'revisadas'}, {p.skipped} {p.skipped === 1 ? 'pulada' : 'puladas'}, {p.left} sem ver
                </span>
                <span>{c.done && c.doneAt ? `concluído em ${dayMonth(c.doneAt.slice(0, 10))}` : 'em andamento'}</span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="pl-none">{kind === 'mes' ? 'Os meses que você planejar ficam guardados aqui.' : 'As semanas que você revisar ficam guardadas aqui.'}</p>
      )}
    </>
  )
}
