import type { SpiritField, SpiritNode } from './entities'
import { newBlock, type SheetBlock } from './sheet'
import { newId } from '@/lib/id'

/* ---------- As cartas ---------- */

const SUITS: Record<string, string> = { Copas: 'copas', Ouros: 'ouros', Espadas: 'espadas', Paus: 'paus' }
/** O desenho da carta do Tarô (o baralho de 1909, em domínio público); no Cigano, as fotos são dela. */
export function cardArt(n: Pick<SpiritNode, 'book' | 'builtinKey' | 'meta'>): string | null {
  if (n.book !== 'taro' || !n.builtinKey) return null
  const major = /^taro:M(\d+)$/.exec(n.builtinKey)
  if (major) return `/cartas/m${major[1]}.webp`
  const minor = /^taro:(\w+):(\d+)$/.exec(n.builtinKey)
  return minor && SUITS[minor[1]!] ? `/cartas/${SUITS[minor[1]!]}-${minor[2]}.webp` : null
}
export const suitOf = (n: SpiritNode) => (typeof n.meta.naipe === 'string' ? n.meta.naipe : null)
export const SUIT_LOOK: Record<string, { icon: string; color: string }> = { Copas: { icon: 'wine', color: '#3f6fae' }, Paus: { icon: 'wand-sparkles', color: '#a8603f' }, Espadas: { icon: 'swords', color: '#5e6a88' }, Ouros: { icon: 'coins', color: '#4f7a5a' } }

/** Um texto da ficha da carta pelo nome do campo. */
export const fieldOf = (n: SpiritNode, id: string) => n.fields.find((f) => f.id === id)?.value ?? ''
/** Os campos com um texto trocado (o campo nasce se ela tinha tirado). */
export const withField = (n: SpiritNode, id: string, label: string, value: string): SpiritField[] =>
  n.fields.some((f) => f.id === id) ? n.fields.map((f) => (f.id === id ? { ...f, value } : f)) : [...n.fields, { id, label, type: 'longo', origin: null, value }]

const q = (id: string, title: string, icon: string): SheetBlock => ({ id, title, icon, kind: 'texto', wide: true, text: '' })
const valid = (x: unknown): x is SheetBlock[] => Array.isArray(x) && x.every((b) => b && typeof b === 'object' && typeof (b as SheetBlock).title === 'string')
const blocksOr = (key: string, base: SheetBlock[]) => (n: SpiritNode) => (valid(n.meta[key]) ? (n.meta[key] as SheetBlock[]) : base)
/** As perguntas da carta e das tiragens: ela muda o nome, tira e acrescenta. */
export const cardAsks = blocksOr('perguntas', [q('amor', 'No amor', 'heart'), q('trabalho', 'No trabalho e no dinheiro', 'coins'), q('espirito', 'Na espiritualidade', 'moon'), q('conselho', 'Como conselho', 'message-circle-question')])
export const spreadHow = blocksOr('como', [q('serve', 'Para que serve', 'target'), q('embaralhar', 'Como embaralhar', 'repeat'), q('tirar', 'Como tirar', 'hand'), { ...newBlock('lista', 'Passo a passo'), id: 'passos', icon: 'list-checks', wide: true }])
export const spreadRead = blocksOr('ler', [q('geral', 'A leitura geral', 'eye'), q('entre', 'As cartas entre si', 'puzzle'), q('invertidas', 'Invertidas', 'sun-moon')])

/* ---------- Significados: o que observar no desenho ---------- */

export type Meaning = { id: string; t: string; m: string }
export type MeaningGroup = { id: string; title: string; icon: string; color: string; items: Meaning[] }
const g = (id: string, title: string, icon: string, color: string): MeaningGroup => ({ id, title, icon, color, items: [] })
export const MEANING_GROUPS: Record<'taro' | 'cigano', MeaningGroup[]> = {
  taro: [g('posicao', 'Posição', 'person-standing', '#6b4c9a'), g('direcao', 'Direção', 'compass', '#4f6fae'), g('bracos', 'Braços', 'hand', '#a0527c'), g('cabelo', 'Cabelo', 'sparkles', '#8c5a3c'), g('cores', 'Cores', 'palette', '#3f7a78'), g('lado', 'Lado do corpo', 'scale', '#57508c')],
  cigano: [g('numeros', 'Números', 'dice-5', '#6b4c9a'), g('naipes', 'Naipes', 'spade', '#4f6fae'), g('cores', 'Cores', 'palette', '#3f7a78'), g('combinacoes', 'Combinações', 'puzzle', '#a0527c')],
}
export const newMeaning = (t: string): Meaning => ({ id: newId().slice(0, 8), t: t.trim().slice(0, 200), m: '' })
export const newGroup = (title: string, i: number): MeaningGroup => ({ ...g(newId().slice(0, 8), title.trim().slice(0, 200), 'sparkles', ['#6b4c9a', '#4f6fae', '#a0527c', '#3f7a78', '#57508c'][i % 5]!) })
export const marksOf = (n: SpiritNode): string[] => (Array.isArray(n.meta.simbolos) ? (n.meta.simbolos as string[]).filter((x) => typeof x === 'string') : [])
/** “O que o desenho está dizendo”: os significados marcados, um depois do outro, com as palavras dela. */
export const readingOf = (groups: MeaningGroup[], marks: string[]) =>
  groups
    .flatMap((x) => x.items)
    .filter((x) => marks.includes(x.id) && x.m.trim())
    .map((x) => `${x.t}: ${x.m.trim().replace(/[.\s]+$/, '')}.`)
    .join(' ')

/* ---------- Tipos de tiragem: o desenho da mesa ---------- */

export type Spot = [number, number]
export const SPREADS: { key: string; name: string; layout: Spot[] }[] = [
  { key: 'uma', name: 'Uma carta', layout: [[0, 0]] },
  { key: 'tres', name: 'Três cartas', layout: [[-1, 0], [0, 0], [1, 0]] },
  { key: 'cruz', name: 'Cruz', layout: [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] },
  { key: 'ferradura', name: 'Ferradura', layout: [[-2, 0.8], [-1.6, -0.1], [-0.9, -0.8], [0, -1], [0.9, -0.8], [1.6, -0.1], [2, 0.8]] },
  { key: 'celta', name: 'Cruz Celta', layout: [[-0.8, 0], [-0.8, 0], [-0.8, 1.1], [-1.9, 0], [-0.8, -1.1], [0.3, 0], [1.7, 1.5], [1.7, 0.5], [1.7, -0.5], [1.7, -1.5]] },
  { key: 'casas', name: 'Doze casas', layout: Array.from({ length: 12 }, (_, i): Spot => [+(2 * Math.cos(Math.PI - (i * Math.PI) / 6)).toFixed(3), +(-1.45 * Math.sin(Math.PI - (i * Math.PI) / 6)).toFixed(3)]) },
]
export const positionsOf = (n: SpiritNode): string[] => (Array.isArray(n.meta.positions) ? (n.meta.positions as unknown[]).map((x) => (typeof x === 'string' ? x : '')) : [])
/** O lugar de cada carta na mesa: o desenho guardado; com cartas a mais ou a menos, fileiras de até cinco. */
export function layoutOf(n: SpiritNode): Spot[] {
  const count = positionsOf(n).length
  const saved = n.meta.layout as Spot[] | undefined
  if (Array.isArray(saved) && saved.length === count) return saved
  const rows = Math.ceil(count / 5)
  return Array.from({ length: count }, (_, i): Spot => {
    const r = Math.floor(i / 5)
    const inRow = Math.min(5, count - r * 5)
    return [(i % 5) - (inRow - 1) / 2, (r - (rows - 1) / 2) * 1.3]
  })
}
