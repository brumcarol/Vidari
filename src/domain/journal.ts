import type { Book, JournalDay, ReadingEntry } from './entities'

/* =====================================================================
   Diário (o do dia a dia) — perguntas, quanto foi preenchido, períodos
   e os números da Retrospectiva. Diário de leitura — páginas lidas,
   leituras (releituras) e os números por período.
   ===================================================================== */

export interface JournalQuestion {
  id: string
  text: string
}
export interface JournalCat {
  id: string
  name: string
  qs: JournalQuestion[]
}

const cat = (id: string, name: string, texts: string[]): JournalCat => ({ id, name, qs: texts.map((text, i) => ({ id: `${id}-${i + 1}`, text })) })

/** As categorias e perguntas de fábrica (ela pode mudar tudo; a escolha fica na preferência do Diário). */
export const DEFAULT_JOURNAL_CATS: JournalCat[] = [
  cat('acontecimentos', 'Acontecimentos', ['Como foi meu dia?', 'O que aconteceu hoje?', 'Qual foi o momento mais marcante?', 'O que aconteceu de inesperado?', 'Com quem estive e onde fui?', 'O que fiz de diferente?', 'O que quero guardar na memória?', 'Aconteceu algo engraçado ou difícil?']),
  cat('pensamentos', 'Pensamentos e reflexões', ['O que mais ocupou minha mente?', 'Sobre o que fiquei pensando?', 'Descobri ou percebi alguma coisa?', 'Mudei de opinião?', 'O que aprendi?', 'O que preciso compreender melhor?', 'O que faria diferente?']),
  cat('conquistas', 'Conquistas e gratidão', ['O que consegui realizar?', 'De que me orgulho?', 'Qual pequena vitória tive?', 'O que me deixou feliz?', 'Pelo que sou grata?', 'O que fiz por mim?']),
  cat('relacoes', 'Relações e convivência', ['Como foram minhas interações?', 'Com quem passei tempo?', 'Alguma conversa ficou na minha cabeça?', 'Como me senti em relação às pessoas próximas?', 'Fiz algo especial por alguém ou alguém fez algo por mim?']),
  cat('vida', 'Vida pessoal', ['Como cuidei de mim?', 'Como foi minha alimentação e rotina?', 'Fiz atividade física?', 'Consegui estudar ou trabalhar como gostaria?', 'Como estava minha disposição?', 'Dediquei tempo ao que gosto?']),
  cat('encerramento', 'Encerramento', ['O que quero levar deste dia?', 'O que quero deixar para trás?', 'O que preciso resolver amanhã?', 'O que espero do próximo dia?', 'Se descrevesse hoje em uma frase, qual seria?', 'Que título daria para este dia?']),
]

/** As respostas com texto. */
export const answered = (d: Pick<JournalDay, 'answers'>) => Object.entries(d.answers).filter(([, v]) => v.a.trim())

export type DayStatus = 'completo' | 'parcial' | 'vazio'

/**
 * Quanto do dia foi preenchido (decisão de 22/12): completo = pelo menos uma resposta em cada categoria
 * de agora; parcial = alguma coisa escrita (resposta, título, escrita livre ou página extra), faltando alguma categoria.
 */
export function dayProgress(d: Pick<JournalDay, 'answers' | 'title' | 'freeText'> | null | undefined, cats: JournalCat[], extraPages = 0) {
  const ans = d ? answered(d) : []
  const ids = new Set(ans.map(([id]) => id))
  const catsOf = new Set(ans.map(([, v]) => v.c).filter(Boolean))
  const perCat = cats.map((c) => ({ id: c.id, name: c.name, n: c.qs.filter((q) => ids.has(q.id)).length, total: c.qs.length, any: c.qs.some((q) => ids.has(q.id)) || catsOf.has(c.id) }))
  const total = cats.reduce((s, c) => s + c.qs.length, 0)
  const n = perCat.reduce((s, c) => s + c.n, 0)
  const anything = ans.length > 0 || !!d?.title?.trim() || !!d?.freeText?.trim() || extraPages > 0
  const status: DayStatus = !anything ? 'vazio' : cats.length > 0 && perCat.every((c) => c.any) ? 'completo' : 'parcial'
  return { n, total, pct: total ? Math.round((n / total) * 100) : 0, perCat, status, missing: perCat.filter((c) => !c.any).map((c) => c.name) }
}

/** O texto todo do dia (para a busca do Arquivo). */
export const dayText = (d: Pick<JournalDay, 'answers' | 'title' | 'freeText'>) => [d.title ?? '', d.freeText ?? '', ...Object.values(d.answers).map((v) => v.a)].join('\n')

/* ---------- Períodos: anos × meses (cada ano com os seus meses) ---------- */

/** { "2025": [1, 3], "2026": [] } — lista vazia = o ano todo; nenhum ano = tudo. */
export type PeriodSel = Record<string, number[]>

export const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const MONTHS_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export const isAllTime = (sel: PeriodSel) => Object.keys(sel).length === 0

/** A data (AAAA-MM-DD) está no período? */
export function inPeriod(iso: string | null | undefined, sel: PeriodSel) {
  if (!iso) return false
  if (isAllTime(sel)) return true
  const months = sel[iso.slice(0, 4)]
  if (!months) return false
  return months.length === 0 || months.includes(Number(iso.slice(5, 7)))
}

/** Liga ou desliga um mês de um ano (os outros anos não mudam). */
export function toggleMonth(sel: PeriodSel, year: string, month: number): PeriodSel {
  const cur = sel[year]
  const next = { ...sel }
  if (!cur) next[year] = [month]
  else if (cur.length === 0) next[year] = Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => m !== month)
  else if (cur.includes(month)) {
    const left = cur.filter((m) => m !== month)
    if (left.length) next[year] = left
    else delete next[year]
  } else {
    const all = [...cur, month].sort((a, b) => a - b)
    next[year] = all.length === 12 ? [] : all
  }
  return next
}

/** Liga ou desliga o ano inteiro. */
export function toggleYear(sel: PeriodSel, year: string): PeriodSel {
  const next = { ...sel }
  if (next[year] && next[year]!.length === 0) delete next[year]
  else next[year] = []
  return next
}

/** "jan, mar 2025 + 2026" — o resumo do botão. */
export function periodLabel(sel: PeriodSel) {
  if (isAllTime(sel)) return 'tudo'
  return Object.keys(sel)
    .sort()
    .map((y) => (sel[y]!.length ? `${sel[y]!.map((m) => MONTHS_SHORT[m - 1]).join(', ')} ${y}` : y))
    .join(' + ')
}

/** Cada mês do período (para os gráficos), em ordem. */
export function periodMonths(sel: PeriodSel, fallbackYears: string[]): string[] {
  const years = isAllTime(sel) ? fallbackYears : Object.keys(sel)
  return years
    .sort()
    .flatMap((y) => (sel[y]?.length ? sel[y]! : Array.from({ length: 12 }, (_, i) => i + 1)).map((m) => `${y}-${String(m).padStart(2, '0')}`))
}

/* ---------- Diário de leitura ---------- */

export type ReadingPoint = { bookId: string; date: string; page: number; read: number; minutes: number; entryId?: string }

/** A leitura (1ª, 2ª…) de uma data: as leituras terminadas antes dela ficam em “Vezes que li”. */
export function readingNumberAt(book: Pick<Book, 'readLog'>, date: string) {
  return 1 + (book.readLog ?? []).filter((r) => r.date < date).length
}

/** A leitura de agora (a que começou em startedOn). */
export function currentReadingNumber(book: Pick<Book, 'readLog' | 'startedOn' | 'finishedOn'>) {
  const at = book.startedOn ?? book.finishedOn
  return at ? readingNumberAt(book, at) : 1 + (book.readLog ?? []).length
}

/**
 * Os pontos de leitura de um livro (registros com página e as anotações antigas “Estou na página”), com as páginas lidas
 * de cada um: página − “da página”, ou página − a página do ponto anterior da mesma leitura (a 1ª começa do zero).
 */
export function readingPoints(book: Pick<Book, 'id' | 'readLog' | 'readingLog'>, entries: Pick<ReadingEntry, 'id' | 'date' | 'page' | 'pageFrom' | 'minutes' | 'topic' | 'createdAt'>[]): ReadingPoint[] {
  const own = entries.filter((e) => !e.topic && e.page != null)
  const old = book.readingLog.filter((l) => !own.some((e) => e.date === l.date && e.page === l.page))
  const raw = [
    ...own.map((e) => ({ date: e.date, page: e.page!, from: e.pageFrom ?? null, minutes: e.minutes ?? 0, entryId: e.id, at: e.createdAt })),
    ...old.map((l) => ({ date: l.date, page: l.page, from: null as number | null, minutes: 0, entryId: undefined, at: '' })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.page - b.page || a.at.localeCompare(b.at))
  let prev = 0
  let reading = 0
  return raw.map((p) => {
    const n = readingNumberAt(book, p.date)
    if (n !== reading) {
      reading = n
      prev = 0
    }
    const start = p.from ?? prev
    const read = Math.max(0, p.page - start)
    prev = Math.max(prev, p.page)
    return { bookId: book.id, date: p.date, page: p.page, read, minutes: p.minutes, entryId: p.entryId }
  })
}

/** As leituras terminadas de um livro: as de “Vezes que li” e a de agora (se terminou), sem repetir a mesma data. */
export function finishedReadings(book: Pick<Book, 'id' | 'readLog' | 'finishedOn' | 'status'>) {
  const dates = new Set((book.readLog ?? []).map((r) => r.date))
  if (book.status === 'lido' && book.finishedOn) dates.add(book.finishedOn)
  return [...dates].sort().map((date, i) => ({ bookId: book.id, date, n: i + 1 }))
}

export interface ReadingStats {
  started: number
  finished: number
  pages: number
  days: number
  minutes: number
  rereads: number
  quotes: number
  perMonth: Record<string, number>
  finishedBooks: { bookId: string; date: string; n: number }[]
}

/** Os números do Diário de leitura no período escolhido. */
export function readingStats(books: Book[], entries: ReadingEntry[], sel: PeriodSel): ReadingStats {
  const byBook = new Map<string, ReadingEntry[]>()
  for (const e of entries) byBook.set(e.bookId, [...(byBook.get(e.bookId) ?? []), e])
  const points = books.flatMap((b) => readingPoints(b, byBook.get(b.id) ?? [])).filter((p) => inPeriod(p.date, sel))
  const perMonth: Record<string, number> = {}
  for (const p of points) perMonth[p.date.slice(0, 7)] = (perMonth[p.date.slice(0, 7)] ?? 0) + p.read
  const finishedBooks = books.flatMap(finishedReadings).filter((r) => inPeriod(r.date, sel))
  const startedReadings = books.filter((b) => inPeriod(b.startedOn, sel))
  const rereadsNow = startedReadings.filter((b) => currentReadingNumber(b) > 1 && !(b.status === 'lido' && inPeriod(b.finishedOn, sel)))
  const minutes = entries.filter((e) => inPeriod(e.date, sel)).reduce((s, e) => s + (e.minutes ?? 0), 0)
  const quotes = books.reduce((s, b) => s + b.quotes.filter((q) => (q.date ? inPeriod(q.date, sel) : isAllTime(sel))).length, 0) + entries.filter((e) => inPeriod(e.date, sel)).reduce((s, e) => s + e.quotes.filter((q) => q.text.trim()).length, 0)
  return {
    started: startedReadings.length,
    finished: finishedBooks.length,
    pages: points.reduce((s, p) => s + p.read, 0),
    days: new Set(points.map((p) => p.date)).size,
    minutes,
    rereads: finishedBooks.filter((r) => r.n > 1).length + rereadsNow.length,
    quotes,
    perMonth,
    finishedBooks,
  }
}

/** O livro terminou no período? (a Estante: a data de conclusão, inclusive das releituras de “Vezes que li”) */
export const finishedIn = (book: Pick<Book, 'id' | 'readLog' | 'finishedOn' | 'status'>, sel: PeriodSel) => isAllTime(sel) || (!!book.finishedOn && inPeriod(book.finishedOn, sel)) || (book.readLog ?? []).some((r) => inPeriod(r.date, sel))

/** Os anos que aparecem no quadro de períodos (de quando há registro até hoje). */
export function periodYears(dates: (string | null | undefined)[], today: string) {
  const ys = new Set<number>([Number(today.slice(0, 4))])
  for (const d of dates) if (d && /^\d{4}/.test(d)) ys.add(Number(d.slice(0, 4)))
  const min = Math.min(...ys)
  const max = Math.max(...ys)
  return Array.from({ length: max - min + 1 }, (_, i) => String(max - i))
}
