import { useState, type CSSProperties } from 'react'
import { Heart, Pencil, Plus } from 'lucide-react'
import { Button, Dialog, EmptyState } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useUpdate } from '@/data/hooks'
import type { FitExercise } from '@/domain/entities'
import { catalogRows, inModality, mainMuscle, typesOfRow, worksMuscle, type CatalogRow } from '@/domain/exercises'
import { withLoose } from '@/domain/modalities'
import { prescription, prescriptionLabel } from '@/domain/health'
import { isComposed, movementSteps, type MoveAim, type Movement } from '@/domain/movement/library'
import { fold } from '@/lib/search'
import { cn } from '@/lib/cn'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { PillSelect, ToolbarRow, ToolbarTop } from '../common/Toolbar'
import { useThingViews } from '../common/useThingViews'
import { GroupList } from '../catalog/GroupList'
import { useOpenItem } from '../item/useOpenItem'
import { useKeepReady } from './keepReady'
import { ModalityFilters, NO_FILTER } from './ModalityFilters'
import { useModalities } from './useModalities'
import { MoveStage } from './MoveStage'
import { MediaView, NoDemo, type HealthData } from './parts'
import { AddToSeriesDialog } from './series'

const AIMS: MoveAim[] = ['ansiedade', 'dormir', 'flexibilidade', 'energia', 'cólica', 'costas']
const STEP = 12

/** Catálogo de exercícios (28/12, item 115): os prontos e os dela juntos, por tipo e, na musculação, por músculo. */
export function ExercisesTab({ data, onNew }: { data: HealthData; onNew: (modality: string | null) => void }) {
  const openItem = useOpenItem()
  const update = useUpdate('fit_exercises')
  const keep = useKeepReady()
  const { list: saved, chosen } = useModalities()
  const [q, setQ] = useState('')
  const [f, setF] = useState(NO_FILTER)
  const [aim, setAim] = useState<'' | MoveAim>('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [limit, setLimit] = useState(STEP)
  const [put, setPut] = useState<FitExercise | null>(null)
  const v = useThingViews('treinos-exercicios', 'Catálogo de exercícios', 'cada exercício num cartão, com a demonstração')

  const rows = catalogRows(data.exercises, saved)
  const mods = withLoose(saved, rows.map((r) => r.mod))
  const mod = mods.find((m) => m.id === f.mod)
  const on = f.parts
  const fq = fold(q.trim())
  const list = rows.filter(
    (r) =>
      (!mod || inModality(r, mod.id)) &&
      (!f.type || typesOfRow(r, chosen).includes(f.type)) &&
      (!on.length || on.some((m) => worksMuscle(r, m))) &&
      (!aim || r.m?.aims?.includes(aim)) &&
      (!onlyFav || r.ex?.favorite) &&
      (!fq || fold(`${r.name} ${r.region} ${r.works} ${r.kind} ${r.ex?.modality ?? ''}`).includes(fq)),
  )
  const first = (r: CatalogRow) => (on.some((m) => mainMuscle(r, m)) ? 0 : 1)
  if (on.length) list.sort((a, b) => first(a) - first(b))
  const again = <A,>(set: (a: A) => void) => (a: A) => (set(a), setLimit(STEP))
  const save = (m: Movement) => {
    const ex = keep(m)
    toast({ message: `${m.name} está no seu catálogo.` })
    return ex
  }
  const color = (r: CatalogRow) => r.mod?.color ?? '#6f8aa8'
  /** os tipos escritos no cartão, só quando a modalidade escolhida tem tipos */
  const typeNames = (r: CatalogRow) => (mod?.types ?? []).filter((t) => typesOfRow(r, chosen).includes(t.id)).map((t) => t.name)
  const usedIn = (id: string) => data.sessions.filter((s) => s.items.some((it) => it.exerciseId === id)).length
  const open = (r: CatalogRow) => (r.ex ? openItem('exercicio', r.ex.id) : setPeek(r))
  const [peek, setPeek] = useState<CatalogRow | null>(null)
  return (
    <section className="flex flex-col gap-3" aria-label="Catálogo de exercícios">
      <ToolbarTop tabs={v.tabs}>
        <SearchBox className="tb-search" label="Buscar exercício" value={q} onChange={again(setQ)} />
        {v.menu}
        <Button size="sm" onClick={() => (setAim(''), setQ(''), setOnlyFav(false), setF({ ...f, type: '', parts: [] }), onNew(mod?.name ?? null))}>
          <Plus /> Exercício
        </Button>
      </ToolbarTop>
      <ModalityFilters data={data} mods={mods} value={f} onChange={again(setF)} all={`${rows.length} exercícios`} count={(m) => ((n) => `${n} ${n === 1 ? 'exercício' : 'exercícios'}`)(rows.filter((r) => inModality(r, m.id)).length)} />
      <ToolbarRow label="Filtros dos exercícios">
        <PillSelect label="Para" value={aim} neutral="" options={[{ value: '', label: 'tudo' }, ...AIMS.map((a) => ({ value: a, label: a }))]} onChange={again((a: string) => setAim(a as '' | MoveAim))} />
        <FavFilter on={onlyFav} onChange={again(setOnlyFav)} />
      </ToolbarRow>
      {!list.length ? (
        <EmptyState title="Nenhum exercício com esses filtros">Tire um filtro, ou crie o seu em “Exercício”: ele entra aqui, com a animação feita pelo nome.</EmptyState>
      ) : v.view !== 'cards' ? (
        v.body(
          list.map((r) => ({
            key: r.id,
            title: r.name,
            color: color(r),
            image: r.ex?.media.find((m) => m.type !== 'video')?.ref ?? null,
            status: r.region ? { label: r.region, color: color(r) } : null,
            facts: [{ label: 'Tipo', value: r.kind }, { label: 'Séries', value: rxOf(r) || '—' }, { label: 'Treinos', value: r.ex ? String(usedIn(r.ex.id)) : '—' }],
            note: r.ex?.description ?? (r.works || null),
            group: { key: r.kind, label: r.kind, color: color(r) },
            onOpen: () => open(r),
          })),
        )
      ) : (
        <GroupList id="treinos-exercicios" items={list} name={(r) => r.name} rowKey={(r) => r.id} count={['exercício', 'exercícios']} facts={[{ label: 'Tipo', of: (r) => r.kind }, { label: 'Foco', of: (r) => r.region || null }]}>
          {(items) => (
            <>
              <div className="fit-ex-grid is-one">
                {items.slice(0, limit).map((r) => (
                  <article key={r.id} className="fit-ex" aria-label={r.name} style={{ '--m': color(r) } as CSSProperties}>
                    {!r.ex?.media[0] && r.m && <MoveStage m={r.m} caption={false} />}
                    <button type="button" className="fit-ex-main" onClick={() => open(r)}>
                      {r.ex?.media[0] ? <MediaView media={r.ex.media[0]} className="fit-ex-media" /> : !r.m && <NoDemo compact className="fit-ex-media" />}
                      <span className="fit-ex-text">
                        <b>{r.name}</b>
                        <span className="mv-works">
                          <i aria-hidden /> {r.works || r.region || r.kind}
                        </span>
                        <small className="text-muted">{[r.kind, ...typeNames(r), rxOf(r), r.ex && usedIn(r.ex.id) ? `em ${usedIn(r.ex.id)} ${usedIn(r.ex.id) === 1 ? 'treino' : 'treinos'}` : null].filter(Boolean).join(' · ')}</small>
                      </span>
                    </button>
                    <button type="button" className="tr-put" onClick={() => setPut(r.ex ?? save(r.m!))}>
                      + pôr num treino
                    </button>
                    {r.ex ? (
                      <button type="button" className={cn('fit-fav', r.ex.favorite && 'is-on')} aria-pressed={r.ex.favorite} aria-label={r.ex.favorite ? `Tirar ${r.name} dos favoritos` : `Favoritar ${r.name}`} onClick={() => update.mutate({ id: r.ex!.id, patch: { favorite: !r.ex!.favorite } })}>
                        <Heart className="h-4 w-4" />
                      </button>
                    ) : null}
                  </article>
                ))}
              </div>
              {items.length > limit && (
                <Button variant="secondary" size="sm" className="mx-auto mt-3" onClick={() => setLimit((n) => n + STEP)}>
                  Ver mais ({items.length - limit})
                </Button>
              )}
            </>
          )}
        </GroupList>
      )}
      {put && <AddToSeriesDialog data={data} exercise={put} open onClose={() => setPut(null)} />}
      <Dialog open={!!peek} onOpenChange={(o) => !o && setPeek(null)} title={peek?.name ?? ''} eyebrow={peek?.kind} accent={peek ? color(peek) : undefined}>
        {peek?.m && !isComposed(peek.m) && (
          <div className="ex-peek">
            <MoveStage m={peek.m} />
            <p className="m-0">
              <b>Trabalha:</b> {peek.works}. {rxOf(peek)}
            </p>
            <ol>
              {movementSteps(peek.m).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <p className="m-0">
              <b>Cuidados:</b> {peek.m.care}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  const ex = save(peek.m!)
                  setPeek(null)
                  openItem('exercicio', ex.id)
                }}
              >
                <Pencil /> Deixar do meu jeito
              </Button>
              <Button
                onClick={() => {
                  setPut(save(peek.m!))
                  setPeek(null)
                }}
              >
                <Plus /> Pôr num treino
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </section>
  )
}

const rxOf = (r: CatalogRow) => prescriptionLabel(r.ex ? { ...prescription({ id: 'x', exerciseId: r.ex.id }, r.ex), restSec: null } : (r.m!.rx as never))
