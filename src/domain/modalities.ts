import { fold } from '@/lib/search'
import { modalityColor } from './health'
import { YOGA_STYLES } from './movement/yoga'
import type { Movement, MoveGroup } from './movement/library'

/**
 * As modalidades dos treinos (31/12, D377): antes fixas no código, agora dela. Nome, cor, tipos e partes do corpo ficam
 * na preferência `treinos-modalidades`; sem nada guardado, valem estas. O `id` não muda quando ela troca o nome:
 * é ele que liga os exercícios prontos à modalidade.
 */
export type ModalityType = { id: string; name: string; note?: string }
export type Modality = { id: string; name: string; color: string; types: ModalityType[]; parts: string[]; /** veio só do que está escrito num exercício ou treino, ainda sem cadastro */ loose?: boolean }

export const BASE_MODALITIES: Modality[] = [
  { id: 'Musculação', name: 'Musculação', color: '#c0642c', types: [], parts: ['Abdômen', 'Quadríceps', 'Posterior', 'Glúteos', 'Panturrilhas', 'Ombros', 'Tríceps', 'Bíceps', 'Costas', 'Peito'] },
  { id: 'Yoga', name: 'Yoga', color: '#8a5fb0', types: YOGA_STYLES.map(([name, note]) => ({ id: name, name, note })), parts: ['Corpo todo', 'Coluna', 'Quadril', 'Ombros', 'Peito', 'Abdômen', 'Pernas', 'Equilíbrio'] },
  { id: 'Pilates', name: 'Pilates', color: '#c2577f', types: [], parts: ['Abdômen', 'Glúteos', 'Coluna', 'Pernas', 'Quadril', 'Braços', 'Costas'] },
  { id: 'Postura', name: 'Postura', color: '#b0703a', types: [], parts: ['Pescoço', 'Ombros', 'Costas', 'Coluna', 'Abdômen', 'Quadril', 'Pés'] },
  { id: 'Alongamento', name: 'Alongamento', color: '#3f8f8f', types: [], parts: ['Pescoço', 'Ombros', 'Peito', 'Costas', 'Coluna', 'Quadril', 'Posterior', 'Quadríceps', 'Panturrilhas'] },
]
export const BASE_IDS = BASE_MODALITIES.map((m) => m.id)
const OF_GROUP: Record<MoveGroup, string> = { Academia: 'Musculação', Yoga: 'Yoga', Pilates: 'Pilates', 'Postura e coluna': 'Postura', Alongamento: 'Alongamento' }
export const groupModality = (m: Movement) => OF_GROUP[m.group]

const same = (a: string, b: string) => fold(a.trim()) === fold(b.trim())
/** A modalidade de um exercício ou treino: a que ela escreveu; sem isso, a do movimento. Nome que não está cadastrado vira uma solta. */
export function modalityOf(list: Modality[], written: string | null | undefined, m?: Movement): Modality | undefined {
  const own = written?.trim() ?? ''
  const byId = (id: string) => list.find((x) => x.id === id)
  const found = own ? (list.find((x) => same(x.name, own)) ?? list.find((x) => same(x.id, own))) : undefined
  if (found) return found
  if (m && !m.id.startsWith('novo:')) return byId(groupModality(m))
  if (same(own, 'mobilidade')) return byId('Postura')
  if (same(own, 'respiração')) return byId('Yoga')
  if (own) return { id: `solta:${fold(own)}`, name: own, color: modalityColor(own), types: [], parts: ['Corpo todo', 'Pernas', 'Abdômen', 'Costas', 'Braços'], loose: true }
  return m ? byId(groupModality(m)) : undefined
}
/** As cadastradas e, no fim, as que só existem escritas em algum exercício ou treino. */
export function withLoose(list: Modality[], used: (Modality | undefined)[]): Modality[] {
  const out = [...list]
  for (const m of used) if (m?.loose && !out.some((x) => x.id === m.id)) out.push(m)
  return out
}
