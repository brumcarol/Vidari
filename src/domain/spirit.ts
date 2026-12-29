import { SPREADS } from './cards'
import { Seasons } from 'astronomy-engine'
import type { RoutineBlock, SpiritBook, SpiritField, SpiritKind, SpiritNode, SpiritRecord, SpiritStudy } from './entities'
import { brtISO, nextPhaseAt } from '@/lib/moon'
import { blocksToPlain, stableId } from './studies'
import { ARCANOS_MAIORES, bookInfo, BOOKS, DECK_BOOKS, DECK_GRIMOIRES, CAMPOS_CARTA, CAMPOS_CELEBRACAO, CAMPOS_CIGANO, CAMPOS_PROPRIEDADE, CIGANO, ESBA_KEYS, ESBAS, GRIMORIO_BRUXARIA, GRIMORIO_POMBAGIRA, makeFields, MODELOS_GRIMORIO, MODELOS_SOMBRAS, NAIPES, PROPRIEDADES, SABAS, SOMBRAS_BRUXARIA, SOMBRAS_POMBAGIRA, TIPOS, VALORES, type SeedChapter } from './spirit-catalog'

export const SPIRIT_COLOR = '#9b3f96'
export const SPIRIT_ROOT = '/pilares/espiritualidade'
export const STUDY_STATE: Record<SpiritStudy, { label: string; color: string }> = {
  nao_estudado: { label: 'Pendente', color: '#8a8698' },
  em_andamento: { label: 'Estudando', color: '#6b4c9a' },
  estudado: { label: 'Concluído', color: '#3f8f5a' },
  revisar: { label: 'Precisa revisar', color: '#b4466e' },
}
export const PRACTICE_STATUS: Record<string, { label: string; color: string }> = {
  experimentar: { label: 'Quero experimentar', color: '#7a4fa0' },
  preparado: { label: 'Preparado', color: '#4778d0' },
  andamento: { label: 'Em andamento', color: '#b0642c' },
  realizado: { label: 'Realizado', color: '#3f8f5a' },
  arquivado: { label: 'Arquivado', color: '#8a8698' },
}
export const DOUBT_STATUS: Record<string, { label: string; color: string }> = { pendente: { label: 'Pendente', color: '#b0642c' }, pesquisa: { label: 'Em pesquisa', color: '#4778d0' }, respondida: { label: 'Respondida', color: '#3f8f5a' } }
export const ORIGIN_LABEL = { documentado: 'Conhecimento documentado', tradicao: 'Tradição', interpretacao: 'Interpretação', pessoal: 'Observação pessoal' } as const
export const KIND_LABEL: Record<SpiritKind, string> = { livro: 'Livro', capitulo: 'Capítulo', pagina: 'Página', ficha: 'Ficha', pratica: 'Prática', modelo: 'Modelo de ficha', carta: 'Carta', metodo: 'Método de tiragem', celebracao: 'Celebração', propriedade: 'Propriedade mágica', tipo: 'Tipo de prática', duvida: 'Dúvida', fonte: 'Fonte' }
export const RECORD_LABEL: Record<SpiritRecord['kind'], string> = { realizacao: 'Prática', ano: 'Celebração', tiragem: 'Tiragem', sonho: 'Sonho' }
export const AREA_NAME: Record<string, string> = { bruxaria: 'Bruxaria', pombagira: 'Pombagira', taro: 'Tarô', cigano: 'Baralho Cigano' }

export const areaOfBook = (b: SpiritBook): string | null => bookInfo(b)?.area ?? (b === 'taro' || b === 'cigano' ? b : b === 'ano' ? 'bruxaria' : null)
export const bookLabel = (b: SpiritBook) => bookInfo(b)?.name ?? { taro: 'Tarô', cigano: 'Baralho Cigano', ano: 'Roda do Ano', catalogo: 'Propriedades e práticas' }[b as 'taro']
const PATH: Partial<Record<SpiritBook, string>> = { taro: `${SPIRIT_ROOT}/taro`, cigano: `${SPIRIT_ROOT}/baralho-cigano`, ano: `${SPIRIT_ROOT}/rota-do-ano`, catalogo: `${SPIRIT_ROOT}/propriedades` }
/** O endereço de uma página ou ficha (sempre o registro original). */
export const nodeRoute = (n: Pick<SpiritNode, 'id' | 'book' | 'kind'> & { meta?: SpiritNode['meta'] }) => ({ to: (inDeckBook(n) ? DECK_BOOKS[n.book as 'taro'].path : n.meta?.grimorio === true ? DECK_GRIMOIRES[n.book as 'taro'].path : bookInfo(n.book)?.path) ?? PATH[n.book]!, search: n.kind === 'livro' ? {} : { p: n.id } })
/** Mora no Livro das Sombras do Tarô ou do Baralho (e não entre as cartas): a capa, as folhas soltas e o que nasceu lá. */
export function inDeckBook(n: Pick<SpiritNode, 'book' | 'kind'> & { meta?: SpiritNode['meta'] }) {
  return (n.book === 'taro' || n.book === 'cigano') && n.meta?.grimorio !== true && (n.kind === 'livro' || n.kind === 'pagina' || n.kind === 'ficha' || n.kind === 'pratica' || (n.kind === 'capitulo' && n.meta?.sombras === true))
}
/** Um grupo de cartas de verdade (Copas, Arcanos Maiores…), e não um capítulo dos livros do baralho. */
export const isDeckGroup = (n: SpiritNode) => n.kind === 'capitulo' && !inDeckBook(n) && n.meta.grimorio !== true
/** O endereço de um registro com data: abre a ficha dele, ou a página de Sonhos, Tarô ou Baralho. */
export function recordRoute(r: SpiritRecord, byId: Map<string, SpiritNode>) {
  const n = r.nodeId ? byId.get(r.nodeId) : undefined
  if (r.kind === 'sonho') return { to: `${SPIRIT_ROOT}/sonhos`, search: { r: r.id } }
  if (r.kind === 'tiragem') return { to: DECK_BOOKS[r.area === 'cigano' ? 'cigano' : 'taro'].path, search: { r: r.id } }
  if (n) return { to: nodeRoute(n).to, search: { p: n.id, r: r.id } }
  return { to: `${SPIRIT_ROOT}/conexao-espiritual`, search: { r: r.id } }
}

/* ---------- Árvore ---------- */

export const TREE_KINDS: SpiritKind[] = ['capitulo', 'pagina', 'ficha', 'pratica']
export const byOrder = (a: SpiritNode, b: SpiritNode) => a.position - b.position || a.createdAt.localeCompare(b.createdAt)
/** Os filhos de cada página. Quem perdeu o capítulo (foi para a Lixeira) aparece na raiz, nunca some. */
export function kidsMap(nodes: SpiritNode[]): Map<string, SpiritNode[]> {
  const ids = new Set(nodes.map((n) => n.id))
  const m = new Map<string, SpiritNode[]>()
  for (const n of [...nodes].sort(byOrder)) {
    const k = n.parentId && ids.has(n.parentId) ? n.parentId : `raiz:${n.book}`
    m.set(k, [...(m.get(k) ?? []), n])
  }
  return m
}
export function subtree(id: string, kids: Map<string, SpiritNode[]>): SpiritNode[] {
  const out: SpiritNode[] = []
  const seen = new Set<string>([id])
  const walk = (x: string) => {
    for (const k of kids.get(x) ?? []) {
      if (seen.has(k.id)) continue
      seen.add(k.id)
      out.push(k)
      walk(k.id)
    }
  }
  walk(id)
  return out
}
export function pathOf(n: SpiritNode, byId: Map<string, SpiritNode>): SpiritNode[] {
  const out: SpiritNode[] = []
  let p = n.parentId ? byId.get(n.parentId) : undefined
  for (let i = 0; p && i < 30 && !out.includes(p); i++) {
    out.unshift(p)
    p = p.parentId ? byId.get(p.parentId) : undefined
  }
  return out
}
/** Dá para pôr `id` dentro de `target`? (nunca dentro dele mesmo) */
export const canMoveInto = (id: string, target: string | null, kids: Map<string, SpiritNode[]>) => target !== id && !subtree(id, kids).some((n) => n.id === target)
/** A posição entre dois vizinhos. */
export function positionAt(list: SpiritNode[], index: number): number {
  const a = list[index - 1]?.position
  const b = list[index]?.position
  if (a === undefined && b === undefined) return 0
  if (a === undefined) return b! - 1
  if (b === undefined) return a + 1
  return (a + b) / 2
}

/** Já tem alguma coisa escrita? (texto, campo ou foto) */
export const isWritten = (n: SpiritNode) => !!n.plain?.trim() || !!n.summary?.trim() || n.fields.some((f) => f.value.trim() || f.photos?.length)
/** O texto todo, para a busca do livro. */
export const nodeText = (n: SpiritNode) => [n.title, n.subtitle, n.summary, n.plain, ...n.fields.flatMap((f) => [f.label, f.value]), ...n.materials.map((m) => m.name), ...n.resources.map((r) => r.label), blocksToPlain(n.studyBlocks)].filter(Boolean).join('\n')
/** O pedacinho do texto em volta do que foi buscado. */
export function snippet(text: string, q: string, around = 60): string {
  const f = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const i = f(text).indexOf(f(q.trim()))
  if (i < 0) return text.slice(0, around * 2).trim()
  return `${i > around ? '…' : ''}${text.slice(Math.max(0, i - around), i + q.length + around).replace(/\s+/g, ' ').trim()}…`
}
/** Aplica um modelo a uma ficha: os campos do modelo entram e o que já estava escrito fica. */
export function applyTemplate(current: SpiritField[], template: SpiritField[]): SpiritField[] {
  const key = (f: SpiritField) => f.label.trim().toLowerCase()
  const mine = new Map(current.map((f) => [key(f), f]))
  const out = template.map((t) => ({ ...t, value: mine.get(key(t))?.value ?? '', photos: mine.get(key(t))?.photos }))
  const used = new Set(template.map(key))
  return [...out, ...current.filter((f) => !used.has(key(f)) && (f.value.trim() || f.photos?.length))]
}

/* ---------- Datas das celebrações ---------- */

const seasonCache = new Map<number, string[]>()
/** Os quatro dias de equinócio e solstício do ano (horário de Brasília), calculados com a astronomy-engine. */
export function seasonDays(year: number): string[] {
  const hit = seasonCache.get(year)
  if (hit) return hit
  const s = Seasons(year)
  const out = [s.mar_equinox, s.jun_solstice, s.sep_equinox, s.dec_solstice].map((t) => brtISO(t.date))
  seasonCache.set(year, out)
  return out
}
const fullCache = new Map<number, string[]>()
/** Os dias de Lua cheia do ano (horário de Brasília). */
export function fullMoons(year: number): string[] {
  const hit = fullCache.get(year)
  if (hit) return hit
  const out: string[] = []
  let t = new Date(`${year}-01-01T00:00:00-03:00`)
  for (let i = 0; i < 15; i++) {
    const at = nextPhaseAt(180, t)
    const iso = brtISO(at)
    if (Number(iso.slice(0, 4)) > year) break
    out.push(iso)
    t = new Date(at.getTime() + 86_400_000)
  }
  fullCache.set(year, out)
  return out
}
export type CelebMeta = { group?: 'saba' | 'esba'; season?: number; md?: string; month?: number; dates?: Record<string, string> }
export const celebMeta = (n: SpiritNode) => n.meta as CelebMeta
/** Quando a celebração cai naquele ano: a data que ela escolheu, a estação, a data fixa ou a Lua cheia do mês. */
export function celebrationDate(n: SpiritNode, year: number): string | null {
  const m = celebMeta(n)
  const own = m.dates?.[String(year)]
  if (own) return own
  if (typeof m.season === 'number') return seasonDays(year)[m.season] ?? null
  if (m.md) return `${year}-${m.md}`
  if (m.month) return fullMoons(year).find((d) => Number(d.slice(5, 7)) === m.month) ?? null
  return null
}
export const celebrationsOf = (nodes: SpiritNode[], year: number) =>
  nodes
    .filter((n) => n.kind === 'celebracao' && !n.deletedAt)
    .map((n) => ({ node: n, date: celebrationDate(n, year) }))
    .sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9') || byOrder(a.node, b.node))
/** O que se celebra num dia. */
export const celebrationsOn = (nodes: SpiritNode[], iso: string) => nodes.filter((n) => n.kind === 'celebracao' && !n.deletedAt && celebrationDate(n, Number(iso.slice(0, 4))) === iso)

/* ---------- Estrutura inicial ---------- */

export const SPIRIT_SEED = 5
type NodeRow = Omit<SpiritNode, 'createdAt' | 'updatedAt'>
const blank = { subtitle: null, summary: null, icon: null, color: null, image: null, look: {}, blocks: [], plain: null, fields: [], templateId: null, propertyIds: [], typeId: null, status: null, study: 'nao_estudado' as const, studyBlocks: [], resources: [], materials: [], meta: {}, favorite: false, position: 0 }
/** Uma página nova, com tudo vazio. */
export const newNode = (p: Pick<SpiritNode, 'book' | 'kind' | 'title'> & Partial<SpiritNode>) => ({ ...blank, parentId: null, builtinKey: null, ...p })

export function spiritSeed(owner: string): NodeRow[] {
  const out: NodeRow[] = []
  const id = (k: string) => stableId(`espirito|${owner}|${k}`)
  const add = (key: string, p: Pick<SpiritNode, 'book' | 'kind' | 'title'> & Partial<SpiritNode>) => {
    out.push({ ...newNode(p), id: id(key), builtinKey: key } as NodeRow)
    return id(key)
  }
  TIPOS.forEach((t, i) => add(`tipo:${t}`, { book: 'catalogo', kind: 'tipo', title: t, position: i }))
  PROPRIEDADES.forEach((t, i) => add(`propriedade:${t}`, { book: 'catalogo', kind: 'propriedade', title: t, position: i, fields: makeFields(CAMPOS_PROPRIEDADE) }))
  for (const b of BOOKS) {
    add(`livro:${b.book}`, { book: b.book, kind: 'livro', title: b.name, icon: b.icon })
    const models = b.part === 'grimorio' ? MODELOS_GRIMORIO : MODELOS_SOMBRAS
    models.forEach((m, i) => add(`modelo:${b.book}:${m.key}`, { book: b.book, kind: 'modelo', title: m.name, position: i, fields: makeFields(m.fields) }))
    const fieldsOf = (k?: string) => makeFields(models.find((m) => m.key === k)?.fields ?? [])
    const walk = (list: (SeedChapter | string)[], parent: string | null, path: string) =>
      list.forEach((raw, i) => {
        const c: SeedChapter = typeof raw === 'string' ? { t: raw } : raw
        const kind = c.kind ?? 'capitulo'
        const key = `${b.book}:${c.k ?? `${path}${c.t}`}`
        const tpl = c.tpl ? id(`modelo:${b.book}:${c.tpl}`) : null
        const nid = add(key, {
          book: b.book,
          kind,
          title: c.t,
          parentId: parent,
          icon: c.icon ?? null,
          position: i,
          templateId: tpl,
          typeId: c.type ? id(`tipo:${c.type}`) : null,
          fields: kind === 'ficha' ? fieldsOf(c.tpl) : [],
          meta: { ...(c.shows ? { shows: c.shows } : {}), ...(c.byProperty ? { byProperty: true } : {}) },
        })
        if (c.kids) walk(c.kids, nid, `${path}${c.t}/`)
      })
    walk({ 'bruxaria-grimorio': GRIMORIO_BRUXARIA, 'bruxaria-sombras': SOMBRAS_BRUXARIA, 'pombagira-grimorio': GRIMORIO_POMBAGIRA, 'pombagira-sombras': SOMBRAS_POMBAGIRA }[b.book as 'bruxaria-grimorio'], null, '')
  }
  // Tarô: 22 maiores e 56 menores, cada carta no seu grupo
  const major = add('taro:maiores', { book: 'taro', kind: 'capitulo', title: 'Arcanos Maiores', position: 0 })
  ARCANOS_MAIORES.forEach((t, i) => add(`taro:M${i}`, { book: 'taro', kind: 'carta', title: t, parentId: major, position: i, fields: makeFields(CAMPOS_CARTA), meta: { n: i, arcano: 'maior' } }))
  const minor = add('taro:menores', { book: 'taro', kind: 'capitulo', title: 'Arcanos Menores', position: 1 })
  NAIPES.forEach((s, si) => {
    const g = add(`taro:naipe:${s}`, { book: 'taro', kind: 'capitulo', title: s, parentId: minor, position: si, meta: { naipe: s } })
    VALORES.forEach((v, i) => add(`taro:${s}:${i + 1}`, { book: 'taro', kind: 'carta', title: `${v} de ${s}`, parentId: g, position: i, fields: makeFields(CAMPOS_CARTA), meta: { n: i + 1, arcano: 'menor', naipe: s } }))
  })
  const deck = add('cigano:cartas', { book: 'cigano', kind: 'capitulo', title: 'Cartas', position: 0 })
  CIGANO.forEach((t, i) => add(`cigano:${i + 1}`, { book: 'cigano', kind: 'carta', title: t, parentId: deck, position: i, fields: makeFields(CAMPOS_CIGANO), meta: { n: i + 1 } }))
  out.push(...spreadSeed(owner))
  // Roda do Ano
  SABAS.forEach((s, i) => add(`saba:${s.name}`, { book: 'ano', kind: 'celebracao', title: s.name, position: i, fields: makeFields(CAMPOS_CELEBRACAO), meta: { group: 'saba', ...(s.season !== undefined ? { season: s.season } : {}), ...(s.md ? { md: s.md } : {}) } }))
  ESBAS.forEach((t, i) => add(`esba:${ESBA_KEYS[i]}`, { book: 'ano', kind: 'celebracao', title: t, position: 100 + i, fields: makeFields(CAMPOS_CELEBRACAO), meta: { group: 'esba', month: i + 1 } }))
  out.push(...bookLeaves(owner, out as SpiritNode[]), ...deckBooks(owner))
  return out
}

/** Versão 5 (29/12): as capas dos Grimórios e dos Livros das Sombras do Tarô e do Baralho, com os capítulos que não são de cartas. */
export const deckBooks = (owner: string): NodeRow[] =>
  (['taro', 'cigano'] as const).flatMap((book) =>
    ([
      ['sombras:capa', -1, { kind: 'livro', title: DECK_BOOKS[book].name, icon: DECK_BOOKS[book].icon }],
      ['sombras:tiragens', -1, { kind: 'capitulo', title: 'Tiragens', icon: '🔮', meta: { sombras: true, tiragens: true } }],
      ['grimorio:capa', -1, { kind: 'livro', title: DECK_GRIMOIRES[book].name, icon: DECK_GRIMOIRES[book].icon, meta: { grimorio: true } }],
      ['grimorio:metodos', 500, { kind: 'capitulo', title: 'Tipos de tiragem', icon: '🎴', meta: { grimorio: true, metodos: true } }],
      ['grimorio:significados', 501, { kind: 'capitulo', title: 'Significados', icon: '👁️', meta: { grimorio: true, significados: true } }],
    ] as const).map(([k, position, p]) => {
      const key = `${book}:${k}`
      return { ...newNode({ book, position, ...p }), id: stableId(`espirito|${owner}|${key}`), builtinKey: key } as NodeRow
    }),
  )

/** Os capítulos dos livros de Bruxaria que têm uma folha para cada Sabá, Esbá ou propriedade. */
const LEAF_CHAPTERS: { book: SpiritBook; of: 'saba' | 'esba' | 'propriedade'; find: (n: SpiritNode) => boolean }[] = [
  ...(['saba', 'esba', 'propriedade'] as const).map((of) => ({ book: 'bruxaria-grimorio' as const, of, find: (n: SpiritNode) => n.meta.shows === of })),
  { book: 'bruxaria-sombras', of: 'saba', find: (n) => n.builtinKey === 'bruxaria-sombras:Rituais grandes/Sabás' },
  { book: 'bruxaria-sombras', of: 'esba', find: (n) => n.builtinKey === 'bruxaria-sombras:Rituais grandes/Esbás' },
]
const leafKind = (n: SpiritNode) => (n.kind === 'propriedade' ? 'propriedade' : n.kind === 'celebracao' ? (celebMeta(n).group ?? 'saba') : null)
/** O capítulo do livro onde mora a folha daquele Sabá, Esbá ou propriedade. */
export const leafChapter = (nodes: SpiritNode[], n: SpiritNode, book: SpiritBook) => {
  const c = LEAF_CHAPTERS.find((x) => x.book === book && x.of === leafKind(n))
  return c && nodes.find((x) => x.book === book && !x.deletedAt && c.find(x))
}
/** A folha dele dentro do livro (não é a página da Roda do Ano nem a de Propriedades). */
export const leafOf = (nodes: SpiritNode[], n: SpiritNode, book: SpiritBook) => nodes.find((x) => x.book === book && !x.deletedAt && x.meta.of === n.id)

/** Versão 4 (29/12): cada Sabá, Esbá e propriedade ganha a folha dele em cada livro, em branco. Folha com o mesmo nome que ela já fez fica como está. */
export function bookLeaves(owner: string, nodes: SpiritNode[]): NodeRow[] {
  const live = nodes.filter((n) => !n.deletedAt)
  return LEAF_CHAPTERS.flatMap(({ book, of, find }) => {
    const chapter = live.find((n) => n.book === book && find(n))
    if (!chapter) return []
    const names = new Set(live.filter((n) => n.parentId === chapter.id).map((n) => n.title.trim().toLowerCase()))
    return live
      .filter((n) => leafKind(n) === of && !names.has(n.title.trim().toLowerCase()))
      .map((n) => {
        const key = `${book}:folha:${n.builtinKey ?? n.id}`
        const month = celebMeta(n).month
        return { ...newNode({ book, kind: 'pagina', title: n.title, parentId: chapter.id, position: n.position, icon: n.icon, image: n.image, color: n.color, meta: { of: n.id, ...(month ? { month } : {}) } }), id: stableId(`espirito|${owner}|${key}`), builtinKey: key } as NodeRow
      })
  })
}

/** Versão 3 (28/12): os tipos de tiragem que já vêm com o desenho da mesa; o que cada posição quer dizer fica para ela. */
export function spreadSeed(owner: string): NodeRow[] {
  return (['taro', 'cigano'] as const).flatMap((book) =>
    SPREADS.map((x, i) => {
      const key = `${book}:tiragem:${x.key}`
      return { ...newNode({ book, kind: 'metodo', title: x.name, position: i, meta: { layout: x.layout, positions: x.layout.map(() => '') } }), id: stableId(`espirito|${owner}|${key}`), builtinKey: key } as NodeRow
    }),
  )
}

/** Versão 2 (28/12): os nomes das Luas e a data de Lughnasadh corrigidos, só onde ela não mudou. */
export function spiritFixes(nodes: SpiritNode[]): { id: string; patch: Partial<SpiritNode> }[] {
  return nodes.flatMap((n): { id: string; patch: Partial<SpiritNode> }[] => {
    if (n.deletedAt) return []
    const i = ESBA_KEYS.findIndex((k) => n.builtinKey === `esba:${k}`)
    if (i >= 0 && n.title === ESBA_KEYS[i] && ESBAS[i] !== n.title) return [{ id: n.id, patch: { title: ESBAS[i]! } }]
    if (n.builtinKey === 'saba:Lughnasadh' && n.meta.md === '02-02') return [{ id: n.id, patch: { meta: { ...n.meta, md: '02-01' } } }]
    return []
  })
}

/* ---------- Rotinas ---------- */

const CRESCENTE = ['Lua crescente', 'Quarto crescente', 'Crescente gibosa']
type RoutineSeed = { key: string; area: 'bruxaria' | 'pombagira'; title: string; frequency: 'diario' | 'semanal' | 'mensal'; weekdays: number[]; moon: string[]; steps?: string[] }
/** As rotinas do pedido dela: dia da semana + fase da Lua. */
export const SPIRIT_ROUTINES: RoutineSeed[] = [
  { key: 'b1', area: 'bruxaria', title: 'Ritual de conexão espiritual', frequency: 'semanal', weekdays: [1], moon: ['Lua cheia', 'Lua nova'] },
  { key: 'b2', area: 'bruxaria', title: 'Ritual de energia e coragem', frequency: 'semanal', weekdays: [2], moon: CRESCENTE },
  { key: 'b3', area: 'bruxaria', title: 'Ritual de clareza mental', frequency: 'semanal', weekdays: [3], moon: [...CRESCENTE, 'Lua nova'] },
  { key: 'b4', area: 'bruxaria', title: 'Ritual de abundância', frequency: 'semanal', weekdays: [4], moon: [...CRESCENTE, 'Lua cheia'] },
  { key: 'b5', area: 'bruxaria', title: 'Ritual de amor e glamour', frequency: 'semanal', weekdays: [5], moon: [] },
  { key: 'b6', area: 'bruxaria', title: 'Ritual de limpeza e proteção', frequency: 'semanal', weekdays: [6], moon: [], steps: ['Limpeza dos cristais', 'Limpeza energética pessoal', 'Limpeza energética da casa', 'Proteção pessoal e da casa'] },
  { key: 'b0', area: 'bruxaria', title: 'Ritual de vitalidade e sucesso', frequency: 'semanal', weekdays: [0], moon: [...CRESCENTE, 'Lua cheia'] },
  { key: 'pd', area: 'pombagira', title: 'Devocional da noite', frequency: 'diario', weekdays: [], moon: [], steps: ['Oração', 'Incenso', 'Vela'] },
  { key: 'p1', area: 'pombagira', title: 'Ritual da segunda-feira', frequency: 'semanal', weekdays: [1], moon: [] },
  { key: 'p5', area: 'pombagira', title: 'Ritual de amor e glamour', frequency: 'semanal', weekdays: [5], moon: [] },
  { key: 'pl', area: 'pombagira', title: 'Ritual da Lua Cheia', frequency: 'mensal', weekdays: [], moon: ['Lua cheia'] },
]
export const routineSeedId = (owner: string, key: string) => stableId(`espirito-rotina|${owner}|${key}`)
export const newRoutine = (p: Pick<RoutineBlock, 'title'> & Partial<RoutineBlock>) => ({ startTime: null, endTime: null, frequency: 'semanal' as const, weekdays: [], monthDays: [], target: null, exdates: [], pillar: 'espiritualidade' as const, spiritual: true, steps: [], moonPhases: [], position: 0, ...p })
export const spiritRoutineSeed = (owner: string) =>
  SPIRIT_ROUTINES.map((r, i) => ({ ...newRoutine({ title: r.title, frequency: r.frequency, weekdays: r.weekdays, moonPhases: r.moon, spiritArea: r.area, position: 5000 + i, steps: (r.steps ?? []).map((t, k) => ({ id: `${r.key}${k}`, title: t })) }), id: routineSeedId(owner, r.key) }))

/** Como fica o ritual da Lua Cheia com a outra conexão que ela escolher. */
export type FullMoonPlan = { mode?: 'junto' | 'sequencia' | 'separado'; with?: string }
export function fullMoonPatch(plan: FullMoonPlan, steps: RoutineBlock['steps']): Pick<RoutineBlock, 'title' | 'steps'> {
  const other = plan.with?.trim()
  const own = (steps ?? []).filter((s) => !s.id.startsWith('lc-'))
  if (!plan.mode || !other) return { title: 'Ritual da Lua Cheia', steps: own }
  if (plan.mode === 'junto') return { title: `Ritual da Lua Cheia, junto com ${other}`, steps: own }
  if (plan.mode === 'sequencia') return { title: `Ritual da Lua Cheia, seguido de ${other}`, steps: [{ id: 'lc-1', title: 'Pombagira' }, ...own, { id: 'lc-2', title: other }] }
  return { title: 'Ritual da Lua Cheia', steps: own }
}
