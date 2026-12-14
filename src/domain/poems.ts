import type { Poem, PoemCollection, PoemFragment, PoemVersion } from './entities'

/**
 * Caderno de Poemas: regras sem tela (testadas em poems.test.ts).
 * O texto do poema nunca é mexido aqui: tudo só lê e conta.
 */

/** Tira acentos e maiúsculas, para buscar e contar palavras. */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR')

/** O primeiro verso com texto. */
export const firstLine = (body: string) => body.split('\n').map((l) => l.trim()).find(Boolean) ?? ''

/** Nome para mostrar: o título, ou o primeiro verso, ou “Sem título”. */
export function poemName(p: Pick<Poem, 'title' | 'body'>) {
  const t = p.title?.trim()
  if (t) return t
  const l = firstLine(p.body)
  return l ? (l.length > 60 ? `${l.slice(0, 58).trimEnd()}…` : l) : 'Sem título'
}

/** As estrofes: blocos separados por uma ou mais linhas em branco. Cada estrofe guarda os versos como estão. */
export function stanzas(body: string): string[][] {
  const out: string[][] = []
  let cur: string[] = []
  for (const line of body.replace(/\r\n?/g, '\n').split('\n')) {
    if (line.trim()) cur.push(line)
    else if (cur.length) {
      out.push(cur)
      cur = []
    }
  }
  if (cur.length) out.push(cur)
  return out
}

/** Os versos com texto, na ordem. */
export const verses = (body: string) => stanzas(body).flat()

const WORD = /[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*/gu
export const wordsOf = (text: string) => text.match(WORD) ?? []

/** Palavras que não contam como tema (artigos, preposições, pronomes, verbos de ligação…). */
const STOP = new Set(
  (
    'a o as os um uma uns umas de do da dos das em no na nos nas num numa por pelo pela pelos pelas para pra pro com sem sob sobre entre ate ' +
    'e ou mas nem que se como quando onde porque pois ja nao sim mais menos muito muita muitos muitas tao tanto so ainda la aqui ali ai ' +
    'eu tu ele ela nos vos eles elas me te se lhe lhes mim ti si comigo contigo meu minha meus minhas teu tua teus tuas seu sua seus suas ' +
    'nosso nossa nossos nossas dele dela deles delas este esta estes estas esse essa esses essas aquele aquela aqueles aquelas isto isso aquilo ' +
    'ser sou es e era foi fui sao estar estou esta estava ter tenho tem tinha ha havia vai vou ir fica todo toda todos todas outro outra ' +
    'qual quais quem cada mesmo mesma lo la los las o'
  ).split(' '),
)
export const isStopword = (w: string) => STOP.has(fold(w))

/** Palavras com sentido que aparecem 2 vezes ou mais no texto (sem ligar para acento e maiúscula). */
export function repeatedWords(body: string, min = 2): { word: string; count: number }[] {
  const counts = new Map<string, { word: string; count: number }>()
  for (const w of wordsOf(body)) {
    if (w.length < 3 || isStopword(w)) continue
    const k = fold(w)
    const c = counts.get(k)
    if (c) c.count++
    else counts.set(k, { word: w.toLocaleLowerCase('pt-BR'), count: 1 })
  }
  return [...counts.values()].filter((c) => c.count >= min).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'pt-BR'))
}

/** Expressões de duas palavras que se repetem (ex.: “de novo” não conta; “mar aberto” sim). */
export function repeatedPairs(body: string, min = 2): { words: string; count: number }[] {
  const counts = new Map<string, { words: string; count: number }>()
  for (const line of verses(body)) {
    const ws = wordsOf(line)
    for (let i = 0; i < ws.length - 1; i++) {
      const a = ws[i]!
      const b = ws[i + 1]!
      if (isStopword(a) && isStopword(b)) continue
      if (a.length < 2 || b.length < 2) continue
      const k = `${fold(a)} ${fold(b)}`
      const c = counts.get(k)
      if (c) c.count++
      else counts.set(k, { words: `${a} ${b}`.toLocaleLowerCase('pt-BR'), count: 1 })
    }
  }
  return [...counts.values()].filter((c) => c.count >= min).sort((a, b) => b.count - a.count)
}

const VOWEL = 'aeiouáàâãéêíóôõúü'
const isV = (c: string) => VOWEL.includes(c)
/** semivogais átonas que formam ditongo com a vogal do lado */
const glide = (c: string) => c === 'i' || c === 'u' || c === 'ü'

/**
 * Sílabas de uma palavra (aproximado, separação gramatical): cada vogal é uma sílaba, menos os ditongos
 * decrescentes (ai, ei, oi, ui, au, eu, ou, iu), os nasais (ão, ãe, õe) e o u de qu/gu. Hiato com acento (saí, baú) conta 2.
 */
export function wordSyllables(word: string): number {
  const w = word.toLocaleLowerCase('pt-BR').replace(/[^a-záàâãéêíóôõúüç]/g, '').replace(/(q|g)u(?=[aeioáéíóâêô])/g, '$1')
  if (!w) return 0
  let n = 0
  let i = 0
  while (i < w.length) {
    if (!isV(w[i]!)) {
      i++
      continue
    }
    n++
    let j = i + 1
    // junta a vogal seguinte quando forma ditongo: a vogal de agora ou a próxima é semivogal sem acento
    while (j < w.length && isV(w[j]!)) {
      const prev = w[j - 1]!
      const cur = w[j]!
      const accentedHiatus = 'íú'.includes(cur)
      if (accentedHiatus) break
      // ditongo decrescente (pai, rei, céu, viu) e os nasais (mão, mãe, põe); "ia", "ua" (dia, rua) ficam separados
      if ((glide(cur) && prev !== cur) || (prev === 'ã' && (cur === 'o' || cur === 'e')) || (prev === 'õ' && cur === 'e')) {
        j++
        continue
      }
      break
    }
    i = j
  }
  return n
}

/**
 * Sílabas poéticas de um verso (aproximado): junta vogal do fim de uma palavra com a vogal do começo da seguinte
 * (elisão: “de amor” = 3) e conta até a última sílaba tônica (palavra paroxítona perde a última; oxítona, nenhuma).
 */
export function verseSyllables(line: string): number {
  const ws = wordsOf(line)
  if (!ws.length) return 0
  let total = 0
  for (let i = 0; i < ws.length; i++) {
    total += wordSyllables(ws[i]!)
    const next = ws[i + 1]
    if (next) {
      const end = fold(ws[i]!).slice(-1)
      const start = fold(next)[0] ?? ''
      // elisão: vogal átona no fim + vogal (ou h) no começo
      if ('aeo'.includes(end) && ('aeiou'.includes(start) || start === 'h')) total--
    }
  }
  return Math.max(1, total - unstressedTail(ws[ws.length - 1]!))
}

/** Quantas sílabas sobram depois da tônica na última palavra (0 oxítona, 1 paroxítona, 2 proparoxítona). */
function unstressedTail(word: string): number {
  const w = word.toLocaleLowerCase('pt-BR')
  const s = wordSyllables(w)
  if (s <= 1) return 0
  // acento gráfico decide
  const acc = w.search(/[áàâéêíóôú]/)
  if (acc >= 0) {
    const after = wordSyllables(w.slice(acc + 1))
    return Math.min(after, s - 1)
  }
  if (/[ãõ]/.test(w)) return 0
  // sem acento: termina em a, e, o, am, em, ens (com ou sem s) = paroxítona; o resto (i, u, l, r, z, x, n…) = oxítona
  if (/(a|e|o|as|es|os|am|em|ens)$/.test(w)) return 1
  return 0
}

/** Onde começa cada núcleo de sílaba (a vogal ou o ditongo), com a mesma regra de `wordSyllables`. */
function nucleiStarts(w: string): number[] {
  const out: number[] = []
  let i = 0
  while (i < w.length) {
    if (!isV(w[i]!) || ((w[i] === 'u' || w[i] === 'ü') && /[qg]/.test(w[i - 1] ?? '') && isV(w[i + 1] ?? ''))) {
      i++
      continue
    }
    out.push(i)
    let j = i + 1
    while (j < w.length && isV(w[j]!)) {
      const prev = w[j - 1]!
      const cur = w[j]!
      if ('íú'.includes(cur)) break
      if ((glide(cur) && prev !== cur) || (prev === 'ã' && (cur === 'o' || cur === 'e')) || (prev === 'õ' && cur === 'e')) {
        j++
        continue
      }
      break
    }
    i = j
  }
  return out
}

/**
 * O som da rima de uma palavra (aproximado): da vogal da sílaba forte até o fim, sem acentos.
 * “embora” e “agora” → “ora”; “mão” e “coração” → “ao”; “amor” e “flor” → “or”.
 */
export function rhymeKey(word: string): string {
  const w = word.toLocaleLowerCase('pt-BR').replace(/[^a-záàâãéêíóôõúüç]/g, '')
  const starts = nucleiStarts(w)
  if (!starts.length) return ''
  const tonic = Math.max(0, starts.length - 1 - unstressedTail(w))
  return fold(w.slice(starts[tonic]))
}

/**
 * As rimas no fim dos versos: para cada verso, a letra do esquema (A, B, C…) quando a última palavra rima com
 * a de outro verso; `null` quando não rima com nenhum. As letras seguem a ordem em que cada rima aparece.
 */
export function rhymeScheme(lines: string[]): (string | null)[] {
  const keys = lines.map((l) => {
    const ws = wordsOf(l)
    return ws.length ? rhymeKey(ws[ws.length - 1]!) : ''
  })
  const count = new Map<string, number>()
  for (const k of keys) if (k) count.set(k, (count.get(k) ?? 0) + 1)
  const letter = new Map<string, string>()
  return keys.map((k) => {
    if (!k || (count.get(k) ?? 0) < 2) return null
    if (!letter.has(k)) letter.set(k, String.fromCharCode(65 + (letter.size % 26)))
    return letter.get(k)!
  })
}

/** Palavras e vocabulário do texto. */
export function vocabulary(body: string) {
  const ws = wordsOf(body)
  const distinct = new Set(ws.map(fold))
  return { words: ws.length, distinct: distinct.size }
}

/** Resumo para a Oficina: versos, estrofes, sílabas por verso, palavras e repetições. */
export function analyzePoem(body: string) {
  const st = stanzas(body)
  const lines = st.flatMap((s, si) => s.map((text) => ({ text, stanza: si, syllables: verseSyllables(text), words: wordsOf(text).length })))
  const syl = lines.map((l) => l.syllables)
  const vocab = vocabulary(body)
  return {
    stanzas: st.map((s) => s.length),
    lines,
    minSyllables: syl.length ? Math.min(...syl) : 0,
    maxSyllables: syl.length ? Math.max(...syl) : 0,
    avgSyllables: syl.length ? syl.reduce((a, b) => a + b, 0) / syl.length : 0,
    ...vocab,
    repeated: repeatedWords(body),
    pairs: repeatedPairs(body),
    /** versos que começam com a mesma palavra (anáfora, de propósito ou não) */
    sameStart: sameStarts(lines.map((l) => l.text)),
  }
}

function sameStarts(lines: string[]) {
  const m = new Map<string, { word: string; count: number }>()
  for (const l of lines) {
    const w = wordsOf(l)[0]
    if (!w) continue
    const k = fold(w)
    const c = m.get(k)
    if (c) c.count++
    else m.set(k, { word: w.toLocaleLowerCase('pt-BR'), count: 1 })
  }
  return [...m.values()].filter((x) => x.count >= 2 && !isStopword(x.word)).sort((a, b) => b.count - a.count)
}

/** As palavras com sentido que mais aparecem em vários textos. */
export function topWords(texts: string[], n = 20): { word: string; count: number }[] {
  const all = new Map<string, { word: string; count: number }>()
  for (const t of texts)
    for (const r of repeatedWords(t, 1)) {
      const k = fold(r.word)
      const c = all.get(k)
      if (c) c.count += r.count
      else all.set(k, { ...r })
    }
  return [...all.values()].filter((x) => x.count >= 2).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'pt-BR')).slice(0, n)
}

/** Expressões de duas palavras que voltam em vários textos. */
export function topPairs(texts: string[], n = 12) {
  const all = new Map<string, { words: string; count: number }>()
  for (const t of texts)
    for (const r of repeatedPairs(t, 1)) {
      if (r.words.split(' ').some(isStopword)) continue
      const k = fold(r.words)
      const c = all.get(k)
      if (c) c.count += r.count
      else all.set(k, { ...r })
    }
  return [...all.values()].filter((x) => x.count >= 2).sort((a, b) => b.count - a.count).slice(0, n)
}

export type DiffOp = { op: 'same' | 'add' | 'del'; text: string }
/** Diferença verso a verso entre duas versões (LCS): o que saiu e o que entrou. */
export function diffLines(a: string, b: string): DiffOp[] {
  const A = a.replace(/\r\n?/g, '\n').split('\n')
  const B = b.replace(/\r\n?/g, '\n').split('\n')
  const n = A.length
  const m = B.length
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i]![j] = A[i] === B[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!)
  const out: DiffOp[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      out.push({ op: 'same', text: A[i]! })
      i++
      j++
    } else if (L[i + 1]![j]! >= L[i]![j + 1]!) out.push({ op: 'del', text: A[i++]! })
    else out.push({ op: 'add', text: B[j++]! })
  }
  while (i < n) out.push({ op: 'del', text: A[i++]! })
  while (j < m) out.push({ op: 'add', text: B[j++]! })
  return out
}

/** Próximo número de versão do poema. */
export const nextVersionNumber = (versions: Pick<PoemVersion, 'poemId' | 'number'>[], poemId: string) => versions.filter((v) => v.poemId === poemId).reduce((n, v) => Math.max(n, v.number), 0) + 1

/** Busca no título, no texto, na categoria e nas etiquetas (sem acento). */
export function matchesPoem(p: Pick<Poem, 'title' | 'body' | 'category' | 'tags'>, query: string) {
  const q = fold(query.trim())
  if (!q) return true
  const hay = fold([p.title ?? '', p.body, p.category ?? '', ...(p.tags ?? [])].join('\n'))
  return q.split(/\s+/).every((w) => hay.includes(w))
}

export type PoemSort = 'editado' | 'criado' | 'titulo'
export function sortPoems<P extends Pick<Poem, 'title' | 'body' | 'createdAt' | 'editedAt'>>(list: P[], by: PoemSort): P[] {
  const s = [...list]
  if (by === 'titulo') return s.sort((a, b) => poemName(a).localeCompare(poemName(b), 'pt-BR'))
  if (by === 'criado') return s.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return s.sort((a, b) => (b.editedAt || b.createdAt).localeCompare(a.editedAt || a.createdAt))
}

/** Filtro de data (por quando foi escrito): 'semana', 'mes', 'ano' ou tudo. */
export type DateRange = 'tudo' | '7d' | '30d' | 'ano'
export function inRange(iso: string, range: DateRange, now = new Date()) {
  if (range === 'tudo') return true
  const t = new Date(iso).getTime()
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 365
  return now.getTime() - t <= days * 86400000
}

/** Os dados de um poema copiado (sem as versões, que continuam do original). */
export function duplicateOf(p: Poem, now: string) {
  return {
    title: p.title ? `${p.title} (cópia)` : null,
    body: p.body,
    status: p.status,
    category: p.category ?? null,
    tags: [...p.tags],
    favorite: false,
    archived: false,
    style: { ...p.style },
    cover: p.cover ? { ...p.cover } : null,
    refs: p.refs.map((r) => ({ ...r })),
    favLines: [...p.favLines],
    reading: {},
    caret: null,
    editedAt: now,
    position: Date.now(),
  }
}

/** Poemas da coleção, na ordem dela (os que foram para a Lixeira não aparecem). */
export const collectionPoems = <P extends { id: string; deletedAt?: string | null }>(c: Pick<PoemCollection, 'poemIds'>, poems: P[]) => c.poemIds.map((id) => poems.find((p) => p.id === id && !p.deletedAt)).filter((p): p is P => !!p)

/** Contagem por mês (AAAA-MM) dos últimos `months` meses, terminando no mês de `now`. */
export function perMonth(dates: string[], months = 12, now = new Date()) {
  const out: { key: string; label: string; count: number }[] = []
  const names = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    out.push({ key, label: `${names[d.getMonth()]}${d.getMonth() === 0 || i === months - 1 ? ` ${String(d.getFullYear()).slice(2)}` : ''}`, count: 0 })
  }
  for (const iso of dates) {
    const d = new Date(iso)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const row = out.find((r) => r.key === key)
    if (row) row.count++
  }
  return out
}

/** Linha do histórico de atividade (só fatos: o que foi criado, editado, versionado). */
export type Activity = { at: string; text: string; kind: 'poema' | 'versao' | 'colecao' | 'fragmento'; id: string }
export function activityOf(d: { poems: Poem[]; versions: PoemVersion[]; collections: PoemCollection[]; fragments: PoemFragment[] }, n = 30): Activity[] {
  const out: Activity[] = []
  const name = (id: string) => {
    const p = d.poems.find((x) => x.id === id)
    return p ? poemName(p) : 'um poema'
  }
  for (const p of d.poems) {
    out.push({ at: p.createdAt, text: `Começou “${poemName(p)}”`, kind: 'poema', id: p.id })
    if (p.editedAt && new Date(p.editedAt).getTime() - new Date(p.createdAt).getTime() > 60_000) out.push({ at: p.editedAt, text: `Editou “${poemName(p)}”`, kind: 'poema', id: p.id })
  }
  for (const v of d.versions) out.push({ at: v.createdAt, text: `Salvou a versão ${v.number} de “${name(v.poemId)}”${v.note ? `: ${v.note}` : ''}`, kind: 'versao', id: v.poemId })
  for (const c of d.collections) out.push({ at: c.createdAt, text: `Criou a coleção “${c.name}”`, kind: 'colecao', id: c.id })
  for (const f of d.fragments) out.push({ at: f.createdAt, text: `Guardou o fragmento “${f.text.length > 50 ? `${f.text.slice(0, 48)}…` : f.text}”`, kind: 'fragmento', id: f.id })
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, n)
}

/** Perguntas da Minha leitura (as respostas ficam em `reading`, separadas do poema). */
export const READING_QUESTIONS: { id: string; q: string }[] = [
  { id: 'porque', q: 'O que me levou a escrever este poema?' },
  { id: 'representa', q: 'O que ele representa para mim?' },
  { id: 'sentimento', q: 'Qual sentimento estava presente?' },
  { id: 'mensagem', q: 'Que mensagem eu gostaria de transmitir?' },
  { id: 'bonita', q: 'Qual parte considero a mais bonita?' },
  { id: 'hoje', q: 'Hoje eu o interpretaria de outra maneira?' },
]

/** Se o endereço é de um player oficial que toca dentro da página (Spotify e YouTube). */
export function isHttpUrl(url: string | null | undefined): url is string {
  return !!url && /^https?:\/\/\S+$/i.test(url.trim())
}
