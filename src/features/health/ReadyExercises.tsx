import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import type { FitExercise } from '@/domain/entities'
import { MOVEMENTS, movementOf, movementSteps, type MoveAim, type MoveGroup, type Movement } from '@/domain/movement/library'
import { CountChips, PillSelect, ToolbarRow } from '../common/Toolbar'
import { MoveStage, MuscleLine } from './MoveStage'

const GROUPS: MoveGroup[] = ['Academia', 'Yoga', 'Postura e coluna', 'Alongamento']
const AIMS: MoveAim[] = ['ansiedade', 'dormir', 'flexibilidade', 'energia', 'cólica', 'costas']

/** Os exercícios que já vêm prontos: ela olha à vontade e só entram no catálogo dela os que ela guardar. */
export function ReadyExercises({ mine }: { mine: FitExercise[] }) {
  const insert = useInsert('fit_exercises')
  const [group, setGroup] = useState<'' | MoveGroup>('')
  const [aim, setAim] = useState<'' | MoveAim>('')
  const [limit, setLimit] = useState(9)
  const has = new Set(mine.map((e) => movementOf(e)?.id))
  const list = MOVEMENTS.filter((m) => (!group || m.group === group) && (!aim || m.aims?.includes(aim)))
  const save = (m: Movement) => {
    insert.mutate({
      name: m.name,
      modality: m.modality,
      region: m.region,
      description: null,
      objective: null,
      media: [],
      guidance: m.care,
      startPosition: null,
      steps: movementSteps(m),
      sets: m.rx.sets ?? null,
      reps: m.rx.reps ?? null,
      load: null,
      duration: m.rx.duration ?? null,
      distance: null,
      restSec: null,
      notes: null,
      adaptations: null,
      movement: m.id,
      favorite: false,
      position: Date.now(),
    })
    toast({ message: `${m.name} está no seu catálogo.` })
  }
  return (
    <section className="mv-ready" aria-label="Exercícios prontos">
      <h2>Já vêm prontos</h2>
      <ToolbarRow label="Filtros dos prontos">
        <CountChips label="Tipo" value={group} options={[{ value: '' as const, label: 'Todos', n: MOVEMENTS.length }, ...GROUPS.map((g) => ({ value: g, label: g, n: MOVEMENTS.filter((m) => m.group === g).length }))]} onChange={(g) => (setGroup(g), setLimit(9))} />
        <PillSelect label="Para" value={aim} options={[{ value: '', label: 'tudo' }, ...AIMS.map((a) => ({ value: a, label: a }))]} onChange={(a) => (setAim(a as '' | MoveAim), setLimit(9))} />
      </ToolbarRow>
      {list.length ? (
        <div className="mv-grid">
          {list.slice(0, limit).map((m) => (
            <article key={m.id} className="mv-card" aria-label={m.name}>
              <MoveStage m={m} />
              <div className="mv-in">
                <h3>{m.name}</h3>
                <MuscleLine m={m} />
                <ol>
                  {movementSteps(m).map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                {has.has(m.id) ? (
                  <span className="mv-has">
                    <Check aria-hidden /> No seu catálogo
                  </span>
                ) : (
                  <Button size="sm" variant="secondary" aria-label={`Guardar ${m.name} no catálogo`} onClick={() => save(m)}>
                    <Plus aria-hidden /> Guardar
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="m-0 text-sm text-muted">Nenhum com esses dois filtros juntos.</p>
      )}
      {list.length > limit && (
        <Button variant="secondary" size="sm" className="self-center" onClick={() => setLimit((n) => n + 9)}>
          Ver mais ({list.length - limit})
        </Button>
      )}
    </section>
  )
}
