import { newId } from '@/lib/id'
import type { SpiritNode } from './entities'
import type { SheetBlock } from './sheet'

/** As folhas de Propriedades e práticas (28/12): sobre, melhor momento e correspondências, guardados em `meta` da propriedade. */
const LOOK: Record<string, [icon: string, color: string]> = {
  Proteção: ['shield', '#4a3a7c'], Banimento: ['wind', '#4c5268'], 'Limpeza energética': ['droplets', '#3f7a94'], Vitalidade: ['sun', '#b8603c'], Coragem: ['flame', '#a8443c'], Sabedoria: ['book-open', '#4f6fae'], Intuição: ['eye', '#6b4c9a'], Amor: ['heart', '#a83f62'], Glamour: ['sparkles', '#a0527c'], Harmonia: ['leaf', '#5b8f6e'], Alegria: ['smile', '#c06a4a'], Equilíbrio: ['scale', '#5d6cae'], Manifestação: ['star', '#7a4fa0'], Prosperidade: ['coins', '#4f7d5a'], Cura: ['hand-heart', '#3f8478'], Comunicação: ['message-circle-question', '#4a78b0'],
  Banho: ['droplets', '#4a78b0'], Óleo: ['flask-conical', '#8a6a3c'], Spray: ['wind', '#4f8a8a'], Poção: ['flask-conical', '#7a4fa0'], Jars: ['inbox', '#a8603f'], Talismã: ['gem', '#3f7a78'], Amuleto: ['shield', '#4f5f94'], Feitiço: ['wand-sparkles', '#6b4c9a'], Encantamento: ['sparkles', '#a0527c'], Ritual: ['flame', '#8e3a5c'],
}
const TONES = ['#5d6cae', '#8a63bd', '#a0527c', '#3f7a78', '#a8603f']
export const lookOf = (n: SpiritNode) => {
  const l = LOOK[n.title]
  return { icon: n.icon || l?.[0] || 'gem', color: n.color || l?.[1] || TONES[[...n.title].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length]! }
}

const text = (id: string, title: string, icon?: string, value = ''): SheetBlock => ({ id, title, ...(icon ? { icon } : {}), kind: 'texto', wide: true, text: value })
const valid = (x: unknown): x is SheetBlock[] => Array.isArray(x) && x.every((b) => b && typeof b === 'object' && typeof (b as SheetBlock).id === 'string' && typeof (b as SheetBlock).title === 'string')
/** As perguntas do Sobre. O que ela já tinha escrito na ficha antiga entra junto. */
export function aboutOf(n: SpiritNode): SheetBlock[] {
  if (valid(n.meta.sobre)) return n.meta.sobre
  const old = n.fields.filter((f) => f.value.trim() && f.type !== 'fotos')
  const first = old.find((f) => /^o que é para mim$/i.test(f.label))
  return [text('oque', 'O que é, para mim', 'feather', first?.value), text('quando', 'Quando eu uso', 'clock'), text('cuidados', 'Cuidados', 'shield'), ...old.filter((f) => f !== first).map((f) => text(`campo-${f.id}`, f.label, undefined, f.value))]
}

export type Moment = { lua: string[]; hora: string[]; dias: number[] }
export const momentOf = (n: SpiritNode): Moment => {
  const m = (n.meta.momento ?? {}) as Partial<Moment>
  return { lua: Array.isArray(m.lua) ? m.lua : [], hora: Array.isArray(m.hora) ? m.hora : [], dias: Array.isArray(m.dias) ? m.dias : [] }
}

export type Match = { id: string; t: string; /** a página do Grimório ou do Livro das Sombras */ node?: string; color?: string }
export type MatchGroup = { id: string; title: string; icon: string; color: string; items: Match[] }
const G = (id: string, title: string, icon: string, color: string): MatchGroup => ({ id, title, icon, color, items: [] })
const GROUPS = [G('ervas', 'Ervas', 'leaf', '#5b8f5e'), G('cristais', 'Cristais', 'gem', '#5a78b8'), G('cores', 'Cores', 'palette', '#b0587a'), G('planetas', 'Planetas', 'orbit', '#6b5ab0'), G('dias', 'Dias', 'calendar-days', '#4f6fae'), G('elementos', 'Elementos', 'flame', '#b8603c'), G('divindades', 'Divindades', 'crown', '#8a5aa0')]
export const matchesOf = (n: SpiritNode): MatchGroup[] => (Array.isArray(n.meta.correspondencias) ? (n.meta.correspondencias as MatchGroup[]) : GROUPS)
const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
export const sameName = (a: string, b: string) => fold(a) === fold(b)
export const newMatch = (t: string, node?: SpiritNode): Match => ({ id: newId().slice(0, 8), t: (node?.title ?? t).trim().slice(0, 200), ...(node ? { node: node.id } : {}) })
export const newMatchGroup = (title: string, i: number): MatchGroup => G(newId().slice(0, 8), title.trim().slice(0, 200), 'sparkles', TONES[i % TONES.length]!)
/** As fichas do Grimório já ligadas a esta propriedade entram sozinhas no grupo com o nome do modelo ou do capítulo delas. */
export function linkedMatches(groups: MatchGroup[], fichas: { n: SpiritNode; names: string[] }[]): { group: string | null; n: SpiritNode }[] {
  const used = new Set(groups.flatMap((g) => g.items.map((x) => x.node)))
  return fichas.filter((f) => !used.has(f.n.id)).map((f) => ({ n: f.n, group: groups.find((g) => f.names.some((x) => fold(x).startsWith(fold(g.title).slice(0, 5))))?.id ?? null }))
}
