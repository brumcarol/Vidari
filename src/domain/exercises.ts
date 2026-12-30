import type { FitExercise } from '@/domain/entities'
import { fold } from '@/lib/search'
import { MOVEMENTS, movementOf, movementSteps, type MoveGroup, type Movement } from '@/domain/movement/library'

/**
 * O catálogo de exercícios num lugar só (28/12, item 115): os que já vêm prontos e os dela, com os mesmos filtros.
 * O pronto só entra no banco quando ela guarda ou põe num treino.
 */
export type CatalogRow = { id: string; name: string; kind: string; region: string; works: string; ex?: FitExercise; m?: Movement }

export const KINDS = ['Musculação', 'Yoga', 'Pilates', 'Postura', 'Alongamento'] as const
const OF_GROUP: Record<MoveGroup, string> = { Academia: 'Musculação', Yoga: 'Yoga', Pilates: 'Pilates', 'Postura e coluna': 'Postura', Alongamento: 'Alongamento' }

/** O filtro onde o exercício aparece: a modalidade que ela escreveu; sem modalidade, a do movimento. */
export function kindOf(ex: { modality?: string | null }, m?: Movement): string {
  const own = ex.modality?.trim() ?? ''
  const same = KINDS.find((k) => fold(k) === fold(own))
  if (same) return same
  if (m && !m.id.startsWith('novo:')) return OF_GROUP[m.group]
  if (fold(own) === 'mobilidade') return 'Postura'
  if (fold(own) === 'respiracao') return 'Yoga'
  return own || (m ? OF_GROUP[m.group] : 'Outros')
}

export function catalogRows(mine: FitExercise[]): CatalogRow[] {
  const own = mine.map((ex): CatalogRow => {
    const m = movementOf(ex)
    return { id: ex.id, name: ex.name, kind: kindOf(ex, m), region: ex.region ?? '', works: m?.works ?? '', ex, m }
  })
  const has = new Set(own.map((r) => r.m?.id))
  return [...own, ...MOVEMENTS.filter((m) => !has.has(m.id)).map((m): CatalogRow => ({ id: `pronto:${m.id}`, name: m.name, kind: OF_GROUP[m.group], region: m.region, works: m.works, m }))]
}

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
  Braços: /braco|biceps|triceps/,
  Quadril: /quadril/,
  Pescoço: /pescoco|trapezio/,
  'Corpo todo': /corpo todo|folego/,
}
export const MUSCLE_NAMES = Object.keys(MUSCLES)
export const MAIN_MUSCLES = MUSCLE_NAMES.slice(0, 10)
/** O músculo principal do exercício (e não um que só ajuda): estes vêm primeiro no filtro. */
export const mainMuscle = (r: CatalogRow, muscle: string) => !!MUSCLES[muscle]?.test(fold(r.region))
export const worksMuscle = (r: CatalogRow, muscle: string) => !!MUSCLES[muscle]?.test(fold(`${r.region} ${r.works}`))

/** O exercício pronto, do jeito que ele fica guardado no catálogo dela. */
export const readyRecord = (m: Movement) => ({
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
