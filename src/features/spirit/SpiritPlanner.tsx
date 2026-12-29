import { useState } from 'react'
import { Plus } from 'lucide-react'
import { DAY_PERIOD_LABELS, type RoutineBlock } from '@/domain/entities'
import { AREA_COLOR, type SpiritArea } from '@/domain/practices'
import { useMiniBox } from '../routine/miniBox'
import { MiniRoutinesSection } from '../routine/MiniRoutinesPage'
import { WeekPlanner } from '../routine/WeekPlanner'
import { useSpiritWeek } from '../routine/weekSources'
import type { SpiritData } from './data'
import { PracticeItem, PracticeSheet, usePractices } from './Practices'

/** Montar a rotina de Bruxaria, de Pombagira ou das duas: a mesma grade das outras páginas, com as rotinas automáticas embaixo. */
export function SpiritPlanner({ area, data }: { area?: SpiritArea; data: SpiritData }) {
  const p = usePractices(data, area)
  const [cards, setCards] = useState(false)
  const [edit, setEdit] = useState<RoutineBlock | null>(null)
  const [add, setAdd] = useState<Partial<RoutineBlock> | null>(null)
  const week = useSpiritWeek(AREA_COLOR[area ?? 'bruxaria'], area)
  const source = {
    ...week,
    items: week.items.map((i) => {
      const b = p.blocks.find((x) => x.id === i.id)
      return { ...i, ...(b ? { color: p.colorOf(b), onEdit: () => setEdit(b), sub: [p.typeOf(b)?.title, i.sub, p.periods.items[i.slot] ? DAY_PERIOD_LABELS[p.periods.items[i.slot]!].toLowerCase() : null].filter(Boolean).join(' · ') } : {}) }
    }),
  }
  const minis = { ...useMiniBox('espiritualidade'), more: { open: cards, toggle: () => setCards((v) => !v) } }
  const auto = p.blocks.filter((b) => !!b.moonPhases?.length)
  return (
    <>
      <WeekPlanner
        sources={[source, minis]}
        byItem
        foot={
          <section className="card" aria-label="Rotinas automáticas">
            <div className="pra-hd">
              <h2 className="pra-h">Rotinas automáticas</h2>
              <button type="button" className="text-add" onClick={() => setAdd({ frequency: 'semanal' })}>
                <Plus aria-hidden /> Nova
              </button>
            </div>
            <p className="mb-3 mt-1 text-sm text-muted">Você escolhe o dia da semana e a Lua, e elas entram sozinhas no calendário quando os dois combinam.</p>
            <div className="pra-auto">
              {auto.map((b) => (
                <PracticeItem key={b.id} b={b} p={p} onOpen={setEdit} next />
              ))}
            </div>
            {!auto.length && <p className="m-0 text-sm text-muted">Nenhuma ainda.</p>}
          </section>
        }
      />
      {cards && <MiniRoutinesSection />}
      <PracticeSheet key={edit?.id ?? 'nova'} block={edit} draft={add} area={area} data={data} p={p} onClose={() => (setEdit(null), setAdd(null))} />
    </>
  )
}
