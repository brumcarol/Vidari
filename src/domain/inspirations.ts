import { INSPIRATION_NETWORKS, type Inspiration, type InspirationLinks } from './entities'
import { PILLAR_KEYS, PILLARS, type PillarKey } from './pillars'

/** Grupo da categoria: um pilar, a Casa, ou "Outros". */
export type InspirationGroup = PillarKey | 'casa' | 'outros'
export const INSPIRATION_GROUPS: InspirationGroup[] = [...PILLAR_KEYS, 'casa', 'outros']
export const groupLabel = (g: InspirationGroup) => (g === 'casa' ? 'Casa' : g === 'outros' ? 'Outros' : PILLARS[g].name)
export const groupOf = (i: Pick<Inspiration, 'pillar' | 'area'>): InspirationGroup => i.pillar ?? (i.area === 'casa' ? 'casa' : 'outros')
export const groupFields = (g: InspirationGroup) => (g === 'casa' ? { pillar: null, area: 'casa' } : g === 'outros' ? { pillar: null, area: null } : { pillar: g, area: null })

const byOrder = (a: Inspiration, b: Inspiration) => Number(b.favorite) - Number(a.favorite) || a.position - b.position || a.name.localeCompare(b.name, 'pt-BR')
export const categoriesOf = (all: Inspiration[]) => all.filter((i) => !i.parentId).sort(byOrder)
export const childrenOf = (all: Inspiration[], id: string) => all.filter((i) => i.parentId === id).sort(byOrder)

/** Quantos links preenchidos. */
export function linkCount(l: InspirationLinks | null | undefined) {
  if (!l) return 0
  return INSPIRATION_NETWORKS.filter((n) => l[n]?.url).length + (l.outros?.filter((o) => o.url).length ?? 0)
}

/** Busca no nome e na descrição, sem acento. Uma categoria aparece se ela ou uma subcategoria bate. */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export function matches(i: Inspiration, q: string) {
  const t = fold(q.trim())
  return !t || fold(`${i.name} ${i.description ?? ''}`).includes(t)
}

/** Link que dá para abrir: só http(s). */
export const safeUrl = (u: string | null | undefined) => (u && /^https?:\/\/\S+$/i.test(u.trim()) ? u.trim() : null)
