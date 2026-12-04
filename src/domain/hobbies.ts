import type { Hobby, HobbyLog, HobbyPhoto, HobbyStatus } from './entities'

/**
 * Hobbies (modelo de Filmes): catálogo com status, fotos do que ela fez e diário de prática.
 * - Anotar um dia no diário passa "Quero aprender" ou "Pausado" para "Praticando" e atualiza a última vez.
 * - As fotos ficam em ordem de data (a evolução); a capa é a escolhida ou a foto mais nova.
 */

/** Como se sentiu praticando (chips do diário). */
export const HOBBY_FEELINGS = ['relaxada', 'focada', 'orgulhosa', 'inspirada', 'feliz', 'desafiada', 'frustrada', 'cansada'] as const

export const HOBBY_STATUS_LABELS: Record<HobbyStatus, string> = { quero: 'Quero aprender', praticando: 'Praticando', pausado: 'Pausado' }

export function hobbyCounts(hobbies: Pick<Hobby, 'status'>[]) {
  const n = (s: HobbyStatus) => hobbies.filter((h) => h.status === s).length
  return { todos: hobbies.length, quero: n('quero'), praticando: n('praticando'), pausado: n('pausado') }
}

/** Datas que acompanham a troca de status. */
export function hobbyStatusPatch(h: Pick<Hobby, 'startedOn'>, status: HobbyStatus, today: string): Partial<Hobby> {
  return status === 'praticando' ? { status, startedOn: h.startedOn ?? today } : { status }
}

/** Fotos da mais antiga para a mais nova (sem data vão para o fim, na ordem em que entraram). */
export const photosInOrder = (photos: HobbyPhoto[]) => photos.map((p, i) => ({ p, i })).sort((a, b) => (a.p.date ?? '9999').localeCompare(b.p.date ?? '9999') || a.i - b.i).map((x) => x.p)

/** A capa: a escolhida; sem ela, a foto mais nova. */
export function coverOf(h: Pick<Hobby, 'cover' | 'photos'>): string | null {
  return h.cover || photosInOrder(h.photos).at(-1)?.ref || null
}

export const logsInOrder = (journal: HobbyLog[]) => [...journal].sort((a, b) => b.date.localeCompare(a.date))
export const lastPracticedOf = (journal: HobbyLog[]) => logsInOrder(journal)[0]?.date ?? null

/** Anotar (ou trocar) um dia de prática no diário. */
export function logPractice(h: Pick<Hobby, 'journal' | 'status' | 'startedOn'>, entry: HobbyLog, today: string): Partial<Hobby> {
  const journal = [...h.journal.filter((l) => l.id !== entry.id), entry]
  const patch: Partial<Hobby> = { journal, lastPracticed: lastPracticedOf(journal) }
  if (h.status !== 'praticando' && entry.date >= today) Object.assign(patch, hobbyStatusPatch(h, 'praticando', today))
  else if (h.status === 'quero') Object.assign(patch, hobbyStatusPatch(h, 'praticando', entry.date))
  return patch
}

export function removePractice(h: Pick<Hobby, 'journal'>, id: string): Partial<Hobby> {
  const journal = h.journal.filter((l) => l.id !== id)
  return { journal, lastPracticed: lastPracticedOf(journal) }
}

/** Minutos de prática num mês ("2026-12"). */
export const minutesInMonth = (journal: HobbyLog[], month: string) => journal.filter((l) => l.date.startsWith(month)).reduce((s, l) => s + (l.minutes ?? 0), 0)

/** "1h30", "45 min". */
export function fmtMinutes(m: number) {
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`
}

/** "hoje", "ontem", "há 3 dias". */
export function agoLabel(date: string | null | undefined, today: string) {
  if (!date) return null
  const d = Math.round((Date.parse(today) - Date.parse(date)) / 86400000)
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`
}

export const categoriesOf = (hobbies: Pick<Hobby, 'category'>[]) => [...new Set(hobbies.map((h) => h.category?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'pt-BR'))

/** Itens da Wishlist ligados a um hobby guardam a área "h:<id do hobby>". */
export const hobbyWishArea = (hobbyId: string) => `h:${hobbyId}`

/** "Arte · aquarela" → categoria "Arte", subcategoria "aquarela" (também aceita "›" e "/"). */
export function splitCategory(c: string | null | undefined): { cat: string; sub: string } {
  const [cat = '', ...rest] = (c ?? '').split(/\s*[·›/]\s*/)
  return { cat: cat.trim(), sub: rest.join(' · ').trim() }
}
/** As categorias e, para cada uma, as subcategorias usadas. */
export function categoryTree(hobbies: Pick<Hobby, 'category'>[]): { cat: string; subs: string[] }[] {
  const map = new Map<string, Set<string>>()
  for (const h of hobbies) {
    const { cat, sub } = splitCategory(h.category)
    if (!cat) continue
    if (!map.has(cat)) map.set(cat, new Set())
    if (sub) map.get(cat)!.add(sub)
  }
  const cmp = (a: string, b: string) => a.localeCompare(b, 'pt-BR')
  return [...map.entries()].map(([cat, subs]) => ({ cat, subs: [...subs].sort(cmp) })).sort((a, b) => cmp(a.cat, b.cat))
}

/** Materiais como etiquetas: guardados no texto separados por " · " (vírgula fica dentro do material, ex.: "pincéis 2, 6 e 10"). */
export const materialsOf = (s: string | null | undefined) => (s ?? '').split(/\s*·\s*|\n|;/).map((x) => x.trim()).filter(Boolean)
export const materialsToText = (v: string[]) => (v.length ? v.join(' · ') : null)
