import type { SpiritNode, SpiritRecord } from './entities'
import { newId } from '@/lib/id'
import { moonDay } from '@/lib/moon'
import { matchesQuery } from '@/lib/search'
import type { SheetBlock } from './sheet'

/** O caderno dos sonhos (28/12): as perguntas de cada aba, o desenho e os filtros. Tudo fica em `data` do registro do sonho. */
const words = (x: unknown): string[] => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string' && !!y.trim()) : [])
const str = (x: unknown) => (typeof x === 'string' ? x : '')
export const wordsOf = (r: SpiritRecord, k: string) => words(r.data[k])
const text = (id: string, title: string, icon: string, value = ''): SheetBlock => ({ id, title, icon, kind: 'texto', wide: true, text: value })
const valid = (x: unknown): x is SheetBlock[] => Array.isArray(x) && x.every((b) => b && typeof b === 'object' && typeof (b as SheetBlock).id === 'string' && typeof (b as SheetBlock).title === 'string')
/** O texto principal mora também em `descricao` e `interpretacao`, que a busca e os calendários já leem. */
const mirror = (blocks: SheetBlock[], id: string, value: string) => blocks.map((b) => (b.id === id ? { ...b, text: value } : b))

export const dreamAsks = (r: SpiritRecord): SheetBlock[] =>
  valid(r.data.sonho)
    ? mirror(r.data.sonho, 'sonhei', str(r.data.descricao))
    : [text('sonhei', 'O que eu sonhei', 'cloud-moon', str(r.data.descricao)), text('quem', 'Quem estava lá', 'users', [...wordsOf(r, 'pessoas'), ...wordsOf(r, 'animais')].join(', ')), text('onde', 'Onde era', 'map-pin', wordsOf(r, 'lugares').join(', ')), text('acordei', 'Como eu acordei', 'sunrise', wordsOf(r, 'sensacoes').join(', '))]
export const dreamSays = (r: SpiritRecord): SheetBlock[] =>
  valid(r.data.diz) ? mirror(r.data.diz, 'significa', str(r.data.interpretacao)) : [text('juntando', 'Juntando tudo', 'sparkles'), text('significa', 'O que eu acho que significa', 'feather', str(r.data.interpretacao)), text('depois', 'Aconteceu alguma coisa depois?', 'hourglass')]
const textOf = (b: SheetBlock[], id: string) => b.find((x) => x.id === id)?.text ?? ''
export const saveAsks = (b: SheetBlock[]) => ({ sonho: b, descricao: textOf(b, 'sonhei') })
export const saveSays = (b: SheetBlock[]) => ({ diz: b, interpretacao: textOf(b, 'significa') })

export const FEELINGS = ['calma', 'livre', 'medo', 'inquieta', 'saudade', 'alegria']
export const SHARP = ['Bem nítido', 'Mais ou menos', 'Quase apagado']
export const DREAM_TYPES = ['Comum', 'Recorrente', 'Lúcido', 'Pesadelo']
export const typeOfDream = (r: SpiritRecord) => str(r.data.tipo) || (r.data.recorrente === true ? 'Recorrente' : 'Comum')

/* ---------- O desenho ---------- */

/** Os elementos do desenho e as palavras que os chamam. */
export const DRAW: { id: string; icon: string; re: RegExp }[] = [
  { id: 'estrelas', icon: 'sparkles', re: /estrela|noite|ceu/ },
  { id: 'lua', icon: 'moon', re: /\blua/ },
  { id: 'sol', icon: 'sun', re: /\bsol\b|manha|\bdia claro/ },
  { id: 'montanha', icon: 'mountain', re: /montanha|morro|serra|subi/ },
  { id: 'pássaro', icon: 'bird', re: /passar|\bvoa|\bvoo|\basa/ },
  { id: 'árvore', icon: 'tree-pine', re: /arvore|floresta|mata\b|bosque/ },
  { id: 'casa', icon: 'house', re: /\bcasa|quarto|\bsala|cozinha/ },
  { id: 'porta', icon: 'door-open', re: /porta|corredor/ },
  { id: 'água', icon: 'droplets', re: /agua|\bmar\b|\brio|praia|chuva|lago|piscina/ },
  { id: 'pessoa', icon: 'person-standing', re: /pessoa|mulher|homem|\bmae\b|\bpai\b|\bavo\b|amig|crianca|menin|alguem/ },
  { id: 'gato', icon: 'cat', re: /\bgat[oa]/ },
  { id: 'fogo', icon: 'flame', re: /fogo|vela|incendio|queima/ },
  { id: 'chave', icon: 'key-round', re: /chave/ },
  { id: 'flores', icon: 'flower', re: /\bflor|jardim|rosa/ },
]
const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Desenhar a partir do que ela escreveu; sem nenhuma palavra conhecida, só o céu. */
export function drawFrom(r: SpiritRecord): string[] {
  const t = fold([r.title, ...dreamAsks(r).map((b) => b.text ?? ''), ...wordsOf(r, 'simbolos')].join(' '))
  const found = DRAW.filter((d) => d.re.test(t)).map((d) => d.id)
  return found.includes('sol') || found.includes('estrelas') ? found : ['estrelas', ...found]
}
export const drawingOf = (r: SpiritRecord) => (Array.isArray(r.data.desenho) ? words(r.data.desenho) : drawFrom(r))

/* ---------- Símbolos ---------- */

/** O significado que ela escreveu no Grimório para um símbolo do sonho. */
export const symbolNode = (name: string, nodes: SpiritNode[], ids: string[] = []) => {
  const k = fold(name).trim()
  const same = nodes.filter((n) => fold(n.title).trim() === k && n.book.endsWith('-grimorio') && !n.deletedAt)
  return same.find((n) => ids.includes(n.id)) ?? same[0]
}

/* ---------- Filtros ---------- */

export type DreamFilter = { ano: string; mes: string; sentimento: string; simbolo: string; tipo: string; q: string }
export const NO_FILTER: DreamFilter = { ano: '', mes: '', sentimento: '', simbolo: '', tipo: '', q: '' }
export const filterDreams = (all: SpiritRecord[], f: DreamFilter, symbols: (r: SpiritRecord) => string[]) =>
  all.filter(
    (r) =>
      (!f.ano || (r.date ?? '').startsWith(f.ano)) &&
      (!f.mes || (r.date ?? '').slice(5, 7) === f.mes) &&
      (!f.sentimento || wordsOf(r, 'emocoes').includes(f.sentimento)) &&
      (!f.simbolo || symbols(r).includes(f.simbolo)) &&
      (!f.tipo || typeOfDream(r) === f.tipo) &&
      (!f.q.trim() || matchesQuery([r.title, str(r.data.tema), ...symbols(r), ...wordsOf(r, 'emocoes'), ...[...dreamAsks(r), ...dreamSays(r)].map((b) => b.text ?? '')].join(' '), f.q)),
  )

const TONES = ['#4a78b0', '#5b8f8a', '#7a62b4', '#a0527c', '#4f6fae', '#8a63bd']
/** Cada sonho com a sua cor, sempre a mesma. */
export const dreamColor = (id: string) => TONES[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length]!
export const newDream = (date: string): Partial<SpiritRecord> & { kind: 'sonho' } => ({ id: newId(), kind: 'sonho', title: '', date, done: true })

/* ---------- A Lua, em quatro ---------- */
export const MOON4 = ['Nova', 'Crescente', 'Cheia', 'Minguante'] as const
export type Moon4 = (typeof MOON4)[number]
export const moon4 = (phaseName: string): Moon4 => (phaseName === 'Lua nova' ? 'Nova' : phaseName === 'Lua cheia' ? 'Cheia' : /crescente/i.test(phaseName) ? 'Crescente' : 'Minguante')
export const moon4On = (iso: string) => moon4(moonDay(iso).name)
export const PHASE4: Record<Moon4, number> = { Nova: 0, Crescente: 0.25, Cheia: 0.5, Minguante: 0.75 }
/** O ícone da Lua pinta a parte iluminada; nas folhas claras é o contrário, para a cheia ficar clara e a nova, escura. */
export const lightMoon = (phase: number) => (phase + 0.5) % 1
