import type { NoteBlock, NoteMark, StudyArea, StudyGroup, StudyLevel, StudyNote, StudyStatus, StudyTopic } from './entities'
import { CONTINENTS, COUNTRY_SECTIONS, CURIOSITY_CATEGORIES, flagOf, LANGUAGES, LEVEL_CONTENT, LEVELS, PERSONAL_CATEGORIES } from './studies-catalog'

/**
 * Pilar Estudos: regras (status, progresso, níveis, Fichário) e a estrutura inicial.
 * Tudo é calculado do que ela registrou: nada é inventado.
 */

export const STUDY_COLOR = '#4778d0'

export const AREA_LABELS: Record<StudyArea, string> = { idiomas: 'Idiomas', pessoais: 'Estudos Pessoais', curiosidades: 'Curiosidades', paises: 'Países' }
export const AREA_ICONS: Record<StudyArea, string> = { idiomas: '🗣️', pessoais: '🧠', curiosidades: '✨', paises: '🌍' }
export const AREA_PATHS: Record<StudyArea, string> = { idiomas: '/pilares/estudos/idiomas', pessoais: '/pilares/estudos/pessoais', curiosidades: '/pilares/estudos/curiosidades', paises: '/pilares/estudos/paises' }

export const STATUS_LABELS: Record<StudyStatus, string> = { nao_iniciei: 'Não iniciei', ja_iniciei: 'Já iniciei', em_andamento: 'Em andamento', concluido: 'Concluído', revisado: 'Revisado' }
export const STATUS_COLORS: Record<StudyStatus, string> = { nao_iniciei: '#8a8698', ja_iniciei: '#b07a1a', em_andamento: '#4778d0', concluido: '#3f8f5a', revisado: '#7a4fa0' }
export const STATUS_ORDER: StudyStatus[] = ['nao_iniciei', 'ja_iniciei', 'em_andamento', 'concluido', 'revisado']
export const isDone = (s: StudyStatus) => s === 'concluido' || s === 'revisado'
export const isStarted = (s: StudyStatus) => s !== 'nao_iniciei'

/** O que muda junto com o status: a data de início ao começar e a de conclusão ao concluir (sem apagar o que ela escreveu). */
export function statusPatch(t: Pick<StudyTopic, 'startedOn' | 'completedOn'>, status: StudyStatus, today: string): Partial<StudyTopic> {
  const p: Partial<StudyTopic> = { status }
  if (isStarted(status) && !t.startedOn) p.startedOn = today
  if (isDone(status) && !t.completedOn) p.completedOn = today
  if (!isDone(status) && t.completedOn) p.completedOn = null
  if (status === 'revisado') p.reviewed = true
  return p
}

/** Números de um conjunto de tópicos (só os principais: subtópicos não contam duas vezes). */
export function topicStats(topics: StudyTopic[]) {
  const main = topics.filter((t) => !t.deletedAt && !t.parentId)
  const n = main.length
  const started = main.filter((t) => isStarted(t.status)).length
  const done = main.filter((t) => isDone(t.status)).length
  return {
    total: n,
    started,
    doing: main.filter((t) => t.status === 'em_andamento' || t.status === 'ja_iniciei').length,
    done,
    reviewed: main.filter((t) => t.reviewed || t.status === 'revisado').length,
    studied: main.filter((t) => t.studied).length,
    exercised: main.filter((t) => t.exercised).length,
    pct: n ? Math.round((done / n) * 100) : 0,
  }
}

/** O nível em que ela está num idioma: o que ela escolheu no lápis; sem escolha, o mais alto com algum tópico começado. */
export function currentLevel(lang: StudyGroup, topics: StudyTopic[]): StudyLevel | null {
  const chosen = lang.meta?.level
  if (typeof chosen === 'string' && LEVELS.some((l) => l.key === chosen)) return chosen as StudyLevel
  let best: StudyLevel | null = null
  for (const l of LEVELS) if (topics.some((t) => !t.deletedAt && t.level === l.key && isStarted(t.status))) best = l.key
  return best
}

/* ---------- O caderno ---------- */

/** O texto puro do caderno (para a busca e o trecho do Fichário). */
export function blocksToPlain(blocks: NoteBlock[]): string {
  return blocks
    .map((b) => (b.type === 'columns' ? (b.kids ?? []).map((k) => blocksToPlain(k)).join('\n') : b.type === 'table' ? (b.rows ?? []).map((r) => r.join(' | ')).join('\n') : [b.text, b.body, b.type === 'link' ? b.url : null].filter(Boolean).join(' ')))
    .filter((s) => s.trim())
    .join('\n')
}

/** Tem algo escrito por ela (os títulos do modelo do país sozinhos não contam). */
export function hasContent(blocks: NoteBlock[]): boolean {
  return blocks.some((b) => {
    if (b.type === 'divider' || b.type === 'sheet') return false
    if (b.type === 'columns') return (b.kids ?? []).some((k) => hasContent(k))
    if (b.type === 'table') return (b.rows ?? []).some((r) => r.some((c) => c.trim()))
    if (b.type === 'image' || b.type === 'page') return !!(b.ref || b.url)
    if (b.type === 'link') return !!(b.url || b.text.trim())
    if ((b.type === 'h1' || b.type === 'h2' || b.type === 'h3' || b.type === 'h4') && COUNTRY_SECTIONS.includes(b.text.trim())) return false
    return !!(b.text.trim() || b.body?.trim())
  })
}

/** O trecho para mostrar no Fichário (começo do texto, sem os títulos). */
export function excerpt(blocks: NoteBlock[], max = 180): string {
  const text = flatBlocks(blocks)
    .filter((b) => !['h1', 'h2', 'h3', 'h4', 'divider', 'image', 'page', 'table', 'sheet'].includes(b.type))
    .map((b) => b.text.trim())
    .filter(Boolean)
    .join(' · ')
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

/** Os blocos com os de dentro das colunas no lugar delas (uma coluna depois da outra). */
export function flatBlocks(blocks: NoteBlock[]): NoteBlock[] {
  return blocks.flatMap((b) => (b.type === 'columns' ? (b.kids ?? []).flat() : [b]))
}

/* ---------- Cores e estilos de pedaços do texto (21/12) ---------- */

export type MarkStyle = Omit<NoteMark, 's' | 'e'>
const STYLE_KEYS = ['c', 'h', 'b', 'i', 'u', 'x'] as const
const sameStyle = (a: MarkStyle, b: MarkStyle) => STYLE_KEYS.every((k) => (a[k] ?? undefined) === (b[k] ?? undefined))
const cleanStyle = (st: MarkStyle): MarkStyle => {
  const out: MarkStyle = {}
  for (const k of STYLE_KEYS) if (st[k]) (out as Record<string, unknown>)[k] = st[k]
  return out
}
const isPlain = (st: MarkStyle) => STYLE_KEYS.every((k) => !st[k])

/** O estilo de cada letra (para juntar e separar os pedaços). */
function perChar(len: number, marks: NoteMark[] | undefined): MarkStyle[] {
  const out: MarkStyle[] = Array.from({ length: len }, () => ({}))
  for (const m of marks ?? []) for (let i = Math.max(0, m.s); i < Math.min(len, m.e); i++) out[i] = { ...out[i], ...cleanStyle(m) }
  return out
}
function toMarks(chars: MarkStyle[]): NoteMark[] | undefined {
  const out: NoteMark[] = []
  chars.forEach((st, i) => {
    if (isPlain(st)) return
    const last = out[out.length - 1]
    if (last && last.e === i && sameStyle(last, st)) last.e = i + 1
    else out.push({ s: i, e: i + 1, ...cleanStyle(st) })
  })
  return out.length ? out : undefined
}

/** Põe (ou tira, com valor vazio) um estilo de `s` até `e`. */
export function applyMark(marks: NoteMark[] | undefined, len: number, s: number, e: number, style: MarkStyle): NoteMark[] | undefined {
  const chars = perChar(len, marks)
  for (let i = Math.max(0, s); i < Math.min(len, e); i++) {
    const next = { ...chars[i] } as Record<string, unknown>
    for (const [k, v] of Object.entries(style)) {
      if (v) next[k] = v
      else delete next[k]
    }
    chars[i] = next as MarkStyle
  }
  return toMarks(chars)
}

/** Tira todos os estilos de `s` até `e`. */
export const clearMarks = (marks: NoteMark[] | undefined, len: number, s: number, e: number) => applyMark(marks, len, s, e, { c: undefined, h: undefined, b: undefined, i: undefined, u: undefined, x: undefined })

/** O estilo comum de `s` até `e` (para os botões aparecerem marcados). */
export function styleAt(marks: NoteMark[] | undefined, len: number, s: number, e: number): MarkStyle {
  const chars = perChar(len, marks).slice(s, Math.max(s + 1, e))
  if (!chars.length) return {}
  return chars.reduce((acc, st) => {
    const out: MarkStyle = {}
    for (const k of STYLE_KEYS) if (acc[k] && acc[k] === st[k]) (out as Record<string, unknown>)[k] = acc[k]
    return out
  })
}

/** Depois de digitar: o que vem depois da mudança anda junto; o que foi apagado some. */
export function shiftMarks(marks: NoteMark[] | undefined, before: string, after: string): NoteMark[] | undefined {
  if (!marks?.length || before === after) return marks
  let p = 0
  while (p < before.length && p < after.length && before[p] === after[p]) p++
  let q = 0
  while (q < before.length - p && q < after.length - p && before[before.length - 1 - q] === after[after.length - 1 - q]) q++
  const cutEnd = before.length - q
  const chars = perChar(before.length, marks)
  // o texto novo herda o estilo da letra de antes (como num editor de texto)
  const inherit = p > 0 ? chars[p - 1]! : {}
  const inserted = Array.from({ length: after.length - p - q }, () => ({ ...inherit }))
  const next = [...chars.slice(0, p), ...inserted, ...chars.slice(cutEnd)]
  return toMarks(next)
}

/** Separa os estilos em dois blocos (Enter no meio do texto). */
export function splitMarks(marks: NoteMark[] | undefined, len: number, at: number): [NoteMark[] | undefined, NoteMark[] | undefined] {
  const chars = perChar(len, marks)
  return [toMarks(chars.slice(0, at)), toMarks(chars.slice(at))]
}

/** Junta os estilos de dois blocos (Backspace no começo). */
export function joinMarks(a: NoteMark[] | undefined, aLen: number, b: NoteMark[] | undefined, bLen: number): NoteMark[] | undefined {
  return toMarks([...perChar(aLen, a), ...perChar(bLen, b)])
}

/** O texto em pedaços, cada um com o seu estilo (para desenhar). */
export function markRuns(text: string, marks: NoteMark[] | undefined): { t: string; st: MarkStyle }[] {
  const chars = perChar(text.length, marks)
  const out: { t: string; st: MarkStyle }[] = []
  chars.forEach((st, i) => {
    const last = out[out.length - 1]
    if (last && sameStyle(last.st, st)) last.t += text[i]
    else out.push({ t: text[i]!, st })
  })
  return out
}

/* ---------- Páginas do caderno ---------- */

/** Uma página do caderno: o marcador (bloco “sheet”) e os blocos até a próxima. A primeira pode não ter marcador. */
export type NotePage = { id: string; title: string; blocks: NoteBlock[]; marker: NoteBlock | null }

/** Separa o caderno nas páginas (cada bloco “sheet” começa uma). Sem marcador nenhum, é uma página só. */
export function splitPages(blocks: NoteBlock[]): NotePage[] {
  const pages: NotePage[] = []
  let cur: NotePage | null = null
  for (const b of blocks) {
    if (b.type === 'sheet') {
      cur = { id: b.id, title: b.text.trim() || `Página ${pages.length + 1}`, blocks: [], marker: b }
      pages.push(cur)
    } else {
      if (!cur) {
        cur = { id: 'p0', title: 'Página 1', blocks: [], marker: null }
        pages.push(cur)
      }
      cur.blocks.push(b)
    }
  }
  return pages.length ? pages : [{ id: 'p0', title: 'Página 1', blocks: [], marker: null }]
}

/** Junta as páginas de volta num caderno só. A primeira sem marcador ganha um quando houver mais de uma página ou quando ela ganha um nome. */
export function joinPages(pages: NotePage[]): NoteBlock[] {
  return pages.flatMap((p, i) => {
    const marker = p.marker ?? (pages.length > 1 || i > 0 || p.title !== `Página ${i + 1}` ? { id: newBlockId(), type: 'sheet' as const, text: p.title } : null)
    return marker ? [{ ...marker, text: p.title }, ...p.blocks] : p.blocks
  })
}

/** Troca os blocos de uma página (pelo índice) e devolve o caderno inteiro. */
export function setPageBlocks(blocks: NoteBlock[], index: number, next: NoteBlock[]): NoteBlock[] {
  const pages = splitPages(blocks)
  if (!pages[index]) return blocks
  pages[index] = { ...pages[index]!, blocks: next }
  return joinPages(pages)
}

/** As seções de uma página (títulos grandes e médios). */
export const pageSections = (blocks: NoteBlock[]) => blocks.filter((b) => (b.type === 'h1' || b.type === 'h2') && b.text.trim())

/** Uma tabela nova do caderno: cabeçalho e duas linhas vazias, três colunas de texto. */
export const newTable = (): Pick<NoteBlock, 'rows' | 'cols'> => ({ rows: [['Coluna 1', 'Coluna 2', 'Coluna 3'], ['', '', ''], ['', '', '']], cols: ['texto', 'texto', 'texto'] })

let blockSeq = 0
export const newBlockId = () => `b${Date.now().toString(36)}${(blockSeq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Um quadro ou uma galeria que já nasce com nome, status e data (dá para mudar tudo). */
export const boardTable = (v: 'quadro' | 'galeria'): Pick<NoteBlock, 'rows' | 'cols' | 'tview'> => ({ rows: [['Nome', 'Status', 'Data'], ['', 'Para fazer', ''], ['', 'Fazendo', '']], cols: ['texto', 'status', 'data'], tview: { v } })
/** O caderno novo de um país já vem com os títulos das seções (ela escreve embaixo de cada um). */
export function countryTemplate(): NoteBlock[] {
  return COUNTRY_SECTIONS.flatMap((s) => [
    { id: newBlockId(), type: 'sheet' as const, text: s },
    { id: newBlockId(), type: 'p' as const, text: '' },
  ])
}

/**
 * Caderno antigo do país (uma folha só, com as seções em títulos) → uma página por seção.
 * O que estava escrito vai junto para a página da seção; nada se perde. Se já tem páginas, fica como está.
 */
export function sectionsToPages(blocks: NoteBlock[]): NoteBlock[] {
  if (blocks.some((b) => b.type === 'sheet') || !blocks.some((b) => b.type === 'h2')) return blocks
  const out: NoteBlock[] = []
  let started = false
  for (const b of blocks) {
    if (b.type === 'h2') {
      out.push({ id: newBlockId(), type: 'sheet', text: b.text.trim() || 'Seção' })
      started = true
    } else if (started || b.text.trim() || b.type !== 'p') {
      if (!started) {
        out.push({ id: newBlockId(), type: 'sheet', text: 'Geral' })
        started = true
      }
      out.push(b)
    }
  }
  // página sem nada embaixo ganha uma linha vazia para escrever
  return out.flatMap((b, i) => (b.type === 'sheet' && (i === out.length - 1 || out[i + 1]!.type === 'sheet') ? [b, { id: newBlockId(), type: 'p' as const, text: '' }] : [b]))
}

/* ---------- Caminho e Fichário ---------- */

export type Crumb = { label: string; groupId?: string; topicId?: string; area?: StudyArea }

/** De onde é o tópico: área › idioma › nível › categoria (ou continente) › tópico pai. */
export function topicPath(t: StudyTopic, groups: StudyGroup[], topics: StudyTopic[]): Crumb[] {
  const out: Crumb[] = [{ label: AREA_LABELS[t.area], area: t.area }]
  const g = groups.find((x) => x.id === t.groupId)
  const parent = g?.parentId ? groups.find((x) => x.id === g.parentId) : null
  if (parent) out.push({ label: parent.name, groupId: parent.id })
  if (t.level) out.push({ label: LEVELS.find((l) => l.key === t.level)?.name ?? t.level })
  if (g) out.push({ label: g.name, groupId: g.id })
  const chain: StudyTopic[] = []
  let p = t.parentId ? topics.find((x) => x.id === t.parentId) : undefined
  while (p && chain.length < 10) {
    chain.unshift(p)
    p = p.parentId ? topics.find((x) => x.id === p!.parentId) : undefined
  }
  for (const c of chain) out.push({ label: c.title, topicId: c.id })
  return out
}

export type BinderEntry = { topic: StudyTopic; note: StudyNote; path: Crumb[]; excerpt: string; updatedAt: string }

/** As anotações do Fichário: os cadernos com algo escrito (os mesmos registros, sem cópia). */
export function binderEntries(groups: StudyGroup[], topics: StudyTopic[], notes: StudyNote[]): BinderEntry[] {
  const byId = new Map(topics.filter((t) => !t.deletedAt).map((t) => [t.id, t]))
  const out: BinderEntry[] = []
  for (const n of notes) {
    if (n.deletedAt) continue
    const t = byId.get(n.topicId)
    if (!t || !hasContent(n.blocks)) continue
    out.push({ topic: t, note: n, path: topicPath(t, groups, topics), excerpt: excerpt(n.blocks), updatedAt: n.updatedAt })
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/** A divisória de cada anotação: área, depois o primeiro grupo (idioma, categoria ou continente) e o segundo (nível ou categoria). */
export function binderKeys(e: BinderEntry, groups: StudyGroup[]): { area: StudyArea; d1: string | null; d2: string | null } {
  const g = groups.find((x) => x.id === e.topic.groupId)
  if (!g) return { area: e.topic.area, d1: null, d2: null }
  if (g.parentId) return { area: e.topic.area, d1: g.parentId, d2: e.topic.level ? `nivel:${e.topic.level}` : g.id }
  return { area: e.topic.area, d1: g.id, d2: null }
}

/* ---------- Estrutura inicial ---------- */

/** Um uuid fixo a partir de um texto (o mesmo texto dá sempre o mesmo id: rodar de novo não duplica). */
export function stableId(seed: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  let h3 = 0x9e3779b9
  let h4 = 0x85ebca6b
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = Math.imul(h2 ^ c, 0x5bd1e995)
    h3 = Math.imul(h3 ^ c, 0x27d4eb2d)
    h4 = Math.imul(h4 ^ c, 0x165667b1)
    h1 ^= h4 >>> 15
    h2 ^= h1 >>> 13
    h3 ^= h2 >>> 16
    h4 ^= h3 >>> 11
  }
  const hex = [h1, h2, h3, h4].map((h) => (h >>> 0).toString(16).padStart(8, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${'89ab'[parseInt(hex[16]!, 16) % 4]}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

type GroupRow = Omit<StudyGroup, 'createdAt' | 'updatedAt'>
type TopicRow = Omit<StudyTopic, 'createdAt' | 'updatedAt'>

const group = (id: string, o: Partial<GroupRow> & Pick<GroupRow, 'area' | 'kind' | 'name' | 'builtinKey' | 'position'>): GroupRow => ({ id, parentId: null, level: null, description: null, color: null, icon: null, meta: {}, hidden: false, deletedAt: null, ...o })
const topic = (id: string, o: Partial<TopicRow> & Pick<TopicRow, 'area' | 'title' | 'builtinKey' | 'position'>): TopicRow => ({
  id,
  groupId: null,
  parentId: null,
  kind: 'topico',
  level: null,
  description: null,
  objective: null,
  status: 'nao_iniciei',
  studied: false,
  exercised: false,
  reviewed: false,
  startedOn: null,
  completedOn: null,
  favorite: false,
  info: {},
  deletedAt: null,
  ...o,
})

/** Versão da estrutura inicial (sobe quando entrar algo novo; o que já existe nunca é recriado). */
export const SEED_VERSION = 1

/** Todos os registros da estrutura inicial, com ids fixos por pessoa (`owner`). */
export function seedRows(owner: string): { groups: GroupRow[]; topics: TopicRow[] } {
  const id = (k: string) => stableId(`${owner}|estudos|${k}`)
  const groups: GroupRow[] = []
  const topics: TopicRow[] = []

  LANGUAGES.forEach((lang, li) => {
    const lk = `idioma:${lang.key}`
    const langId = id(lk)
    groups.push(group(langId, { area: 'idiomas', kind: 'idioma', name: lang.name, color: lang.colors[0], icon: lang.flag, meta: { reference: lang.reference, flag: lang.flag, colors: lang.colors }, builtinKey: lk, position: li }))
    let gp = 0
    for (const lv of LEVEL_CONTENT)
      lv.categories.forEach((cat) => {
        const ck = `${lk}:${lv.level}:${cat.name}`
        const catId = id(ck)
        groups.push(group(catId, { area: 'idiomas', kind: 'categoria', parentId: langId, level: lv.level, name: cat.name, builtinKey: ck, position: gp++ }))
        cat.topics.forEach((t, ti) => {
          const title = typeof t === 'string' ? t : lang.key === 'en' ? t.en : t.outros
          const tk = `${ck}:${typeof t === 'string' ? t : t.en}`
          topics.push(topic(id(tk), { area: 'idiomas', groupId: catId, level: lv.level, title, builtinKey: tk, position: ti }))
        })
      })
  })

  const cats = (area: 'pessoais' | 'curiosidades', list: typeof PERSONAL_CATEGORIES) =>
    list.forEach((c, ci) => {
      const ck = `${area}:${c.key}`
      const catId = id(ck)
      groups.push(group(catId, { area, kind: 'categoria', name: c.name, icon: c.icon, color: c.color, builtinKey: ck, position: ci }))
      c.topics.forEach((t, ti) => topics.push(topic(id(`${ck}:${ti}:${t}`), { area, groupId: catId, title: t, builtinKey: `${ck}:${ti}:${t}`, position: ti })))
    })
  cats('pessoais', PERSONAL_CATEGORIES)
  cats('curiosidades', CURIOSITY_CATEGORIES)

  CONTINENTS.forEach((cont, ci) => {
    const ck = `paises:${cont.key}`
    const contId = id(ck)
    groups.push(group(contId, { area: 'paises', kind: 'continente', name: cont.name, color: cont.color, icon: '🌍', builtinKey: ck, position: ci }))
    cont.countries.forEach((c, i) => {
      const tk = `pais:${c.iso}`
      topics.push(topic(id(tk), { area: 'paises', kind: 'pais', groupId: contId, title: c.name, info: { flag: flagOf(c.iso), iso: c.iso, c1: c.colors[0], c2: c.colors[1] }, builtinKey: tk, position: i }))
    })
  })
  return { groups, topics }
}

/* ---------- Ordem ---------- */

export const byPosition = <T extends { position: number; createdAt?: string }>(a: T, b: T) => a.position - b.position || (a.createdAt ?? '').localeCompare(b.createdAt ?? '')

/** Os tópicos de um idioma (pelas categorias dos níveis). */
export function languageTopics(lang: StudyGroup, groups: StudyGroup[], topics: StudyTopic[]): StudyTopic[] {
  const ids = new Set(groups.filter((g) => !g.deletedAt && (g.parentId === lang.id || g.id === lang.id)).map((g) => g.id))
  return topics.filter((t) => !t.deletedAt && t.groupId && ids.has(t.groupId))
}

/** A última atualização de um tópico: o que mudou por último, o tópico ou o caderno. */
export const lastUpdate = (t: StudyTopic, note: StudyNote | undefined) => (note && note.updatedAt > t.updatedAt ? note.updatedAt : t.updatedAt)

/* ---------- Páginas dentro de páginas (caderno como o Notion, 21/12) ---------- */

/** Até quantos níveis uma página pode ficar dentro de outra. */
export const MAX_PAGE_DEPTH = 3

/** O nível da página na árvore (0 = página de cima). Fica no recuo do marcador da página. */
export const pageDepth = (p: NotePage) => Math.max(0, Math.min(MAX_PAGE_DEPTH, p.marker?.indent ?? 0))

/** A página com outro nível (cria o marcador se ela ainda não tinha). */
export function withDepth(p: NotePage, depth: number): NotePage {
  const d = Math.max(0, Math.min(MAX_PAGE_DEPTH, depth))
  if (d === pageDepth(p)) return p
  const base = p.marker ?? { id: p.id === 'p0' ? newBlockId() : p.id, type: 'sheet' as const, text: p.title }
  const rest = { ...base }
  delete rest.indent
  return { ...p, id: base.id, marker: d ? { ...rest, indent: d } : rest }
}

/** Deixa a árvore coerente: a primeira página fica em cima, e nenhuma pula um nível. */
export function normalizeDepths(pages: NotePage[]): NotePage[] {
  let prev = -1
  return pages.map((p) => {
    const d = Math.min(pageDepth(p), prev + 1)
    prev = d
    return withDepth(p, d)
  })
}

/** Onde terminam as páginas de dentro de uma página (o índice logo depois da última). */
export function subtreeEnd(pages: NotePage[], i: number): number {
  const d = pages[i] ? pageDepth(pages[i]!) : 0
  let j = i + 1
  while (j < pages.length && pageDepth(pages[j]!) > d) j++
  return j
}

/** As páginas logo de dentro de uma página (um nível abaixo). */
export function childPages(pages: NotePage[], i: number): number[] {
  const d = pageDepth(pages[i]!)
  const out: number[] = []
  for (let j = i + 1; j < subtreeEnd(pages, i); j++) if (pageDepth(pages[j]!) === d + 1) out.push(j)
  return out
}

/** O caminho até a página (as páginas de fora dela, de cima para baixo). */
export function pageAncestors(pages: NotePage[], i: number): number[] {
  const out: number[] = []
  let d = pages[i] ? pageDepth(pages[i]!) : 0
  for (let j = i - 1; j >= 0 && d > 0; j--) {
    if (pageDepth(pages[j]!) < d) {
      out.unshift(j)
      d = pageDepth(pages[j]!)
    }
  }
  return out
}

/**
 * Move uma página (junto com as de dentro dela) para dentro de outra (`inside`) ou para logo antes dela (`before`).
 * Devolve as páginas novas e onde a página movida foi parar.
 */
export function movePage(pages: NotePage[], from: number, target: number, mode: 'inside' | 'before'): { pages: NotePage[]; at: number } {
  const end = subtreeEnd(pages, from)
  if (target >= from && target < end) return { pages, at: from }
  const block = pages.slice(from, end)
  const rest = [...pages.slice(0, from), ...pages.slice(end)]
  const t = target > from ? target - block.length : target
  const tp = rest[t]
  if (!tp) return { pages, at: from }
  const baseDepth = mode === 'inside' ? pageDepth(tp) + 1 : pageDepth(tp)
  const delta = baseDepth - pageDepth(block[0]!)
  const moved = block.map((p) => withDepth(p, pageDepth(p) + delta))
  const at = mode === 'inside' ? subtreeEnd(rest, t) : t
  const next = normalizeDepths([...rest.slice(0, at), ...moved, ...rest.slice(at)])
  return { pages: next, at }
}

/** Põe uma página nova dentro de outra, depois das que já estão lá. */
export function insertSubpage(pages: NotePage[], parent: number, page: NotePage): { pages: NotePage[]; at: number } {
  const at = subtreeEnd(pages, parent)
  const child = withDepth(page, pageDepth(pages[parent]!) + 1)
  return { pages: [...pages.slice(0, at), child, ...pages.slice(at)], at }
}

/* ---------- Página do continente (22/12) ---------- */

/** O tópico “Sobre o continente”: o caderno, o status e os materiais do continente (fica no grupo do continente, mas não conta como país). */
/** O título antigo do caderno do continente (até 22/12); agora ele leva o nome do continente. */
export const CONTINENT_TOPIC_TITLE = 'Sobre o continente'
export const isContinentTopic = (t: Pick<StudyTopic, 'info'>) => t.info?.continente === '1'
/** Os países (e os subtópicos deles), sem o tópico de cada continente. */
export const countryTopics = (topics: StudyTopic[]) => topics.filter((t) => t.area === 'paises' && !isContinentTopic(t))
