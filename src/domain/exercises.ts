import type { FitExercise } from '@/domain/entities'
import { fold } from '@/lib/search'
import { isComposed, MOVEMENTS, movementOf, movementSteps, type Movement } from '@/domain/movement/library'
import { BASE_MODALITIES, groupModality, modalityOf, type Modality } from '@/domain/modalities'

/**
 * O catálogo de exercícios num lugar só (28/12, item 115): os que já vêm prontos e os dela, com os mesmos filtros.
 * O pronto só entra no banco quando ela guarda ou põe num treino.
 */
export type CatalogRow = { id: string; name: string; /** a modalidade onde ele aparece */ mod?: Modality; kind: string; region: string; works: string; ex?: FitExercise; m?: Movement }

export function catalogRows(mine: FitExercise[], mods: Modality[] = BASE_MODALITIES): CatalogRow[] {
  const row = (id: string, name: string, mod: Modality | undefined, region: string, works: string): CatalogRow => ({ id, name, mod, kind: mod?.name ?? 'Outros', region, works })
  const own = mine.map((ex): CatalogRow => {
    const m = movementOf(ex)
    return { ...row(ex.id, ex.name, modalityOf(mods, ex.modality, m), ex.region ?? '', m?.works ?? ''), ex, m }
  })
  const has = new Set(own.map((r) => r.m?.id))
  return [...own, ...MOVEMENTS.filter((m) => !has.has(m.id)).map((m) => ({ ...row(`pronto:${m.id}`, m.name, modalityOf(mods, groupModality(m)), m.region, m.works), m }))]
}
/** Os tipos de um exercício: os que ela marcou; senão, os que já vêm com a postura. */
export const typesOfRow = (r: CatalogRow, chosen: Record<string, string[]>) => (r.ex && chosen[r.ex.id]) || (r.m && !isComposed(r.m) ? r.m.styles : undefined) || []
/** Está nesta modalidade? As posturas que o yoga usa e moram em outra (gato e vaca, joelhos no peito…) aparecem nas duas. */
export const inModality = (r: CatalogRow, mod: string) => r.mod?.id === mod || (mod === 'Yoga' && !!r.m?.styles?.length && !isComposed(r.m))

/** Os músculos do filtro e como eles aparecem escritos nos exercícios. */
const MUSCLES: Record<string, RegExp> = {
  Abdômen: /abdom|barriga|obliquo|core/,
  Quadríceps: /quadriceps|coxas \(frente/,
  Posterior: /posterior|coxas \(atras/,
  Glúteos: /glute/,
  Panturrilhas: /panturrilha/,
  Ombros: /ombro|deltoide/,
  Tríceps: /triceps/,
  Bíceps: /biceps/,
  Costas: /costas|lombar|dorsal|coluna/,
  Peito: /peito/,
  Coxas: /coxa|quadriceps|posterior|perna|adutor/,
  Braços: /braco|biceps|triceps|punho/,
  Quadril: /quadril|virilha/,
  Coluna: /coluna|lombar/,
  Pernas: /perna|coxa|quadriceps|posterior|panturrilha|adutor/,
  Pés: /\bpes?\b|tornozelo|canela/,
  Equilíbrio: /equilibrio/,
  Pescoço: /pescoco|trapezio/,
  'Corpo todo': /corpo todo|folego/,
}
export const MUSCLE_NAMES = Object.keys(MUSCLES)
/** Uma parte que ela escreveu e não está na lista vale pelo próprio nome. */
const has = (muscle: string, text: string) => (MUSCLES[muscle] ? MUSCLES[muscle].test(fold(text)) : fold(text).includes(fold(muscle.trim())))
/** O músculo principal do exercício (e não um que só ajuda): estes vêm primeiro no filtro. */
export const mainMuscle = (r: Pick<CatalogRow, 'region'>, muscle: string) => has(muscle, r.region)
export const worksMuscle = (r: Pick<CatalogRow, 'region' | 'works'>, muscle: string) => has(muscle, `${r.region} ${r.works}`)

/** O exercício pronto, do jeito que ele fica guardado no catálogo dela (com o nome que ela deu à modalidade). */
export const readyRecord = (m: Movement, mods: Modality[] = BASE_MODALITIES) => ({
  name: m.name,
  modality: mods.find((x) => x.id === m.modality)?.name ?? m.modality,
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
