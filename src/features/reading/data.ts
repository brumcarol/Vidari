import { useMemo } from 'react'
import { useCollection } from '@/data/hooks'
import type { Book, BookQuote, ReadingEntry, ReadingQuote } from '@/domain/entities'
import { finishedReadings, readingNumberAt } from '@/domain/journal'

const EMPTY: never[] = []

/** Os livros e os registros do Diário de leitura (os mesmos da Biblioteca: nada é copiado). */
export function useReadingData() {
  const booksQ = useCollection('books')
  const entriesQ = useCollection('reading_entries')
  const books = booksQ.data ?? EMPTY
  const entries = entriesQ.data ?? EMPTY
  return useMemo(() => {
    const live = books.filter((b) => !b.deletedAt)
    const ents = entries.filter((e) => !e.deletedAt)
    const byBook = new Map<string, ReadingEntry[]>()
    for (const e of ents) byBook.set(e.bookId, [...(byBook.get(e.bookId) ?? []), e])
    /** Os livros do Diário: os que estão sendo lidos, os lidos e os que têm registros. */
    const diaryBooks = live.filter((b) => b.status === 'lendo' || b.status === 'lido' || byBook.has(b.id) || b.readingLog.length > 0 || (b.readLog ?? []).length > 0)
    return { books: live, diaryBooks, entries: ents, byBook, loading: booksQ.isLoading || entriesQ.isLoading }
  }, [books, entries, booksQ.isLoading, entriesQ.isLoading])
}

/** Uma frase do livro, venha de onde vier: as Frases do livro (a fonte única) e os trechos antigos dos registros. */
export type AnyQuote = { key: string; text: string; page: string | null; note?: string | null; date: string | null; src: 'book'; q: BookQuote } | { key: string; text: string; page: string | null; note?: string | null; date: string; src: 'entry'; q: ReadingQuote; entry: ReadingEntry }

export function quotesOf(book: Book, entries: ReadingEntry[]): AnyQuote[] {
  return [
    ...book.quotes.map((q) => ({ key: `b:${q.id}`, text: q.text, page: q.page ?? null, note: q.note ?? null, date: q.date ?? null, src: 'book' as const, q })),
    ...entries.flatMap((e) => e.quotes.filter((q) => q.text.trim()).map((q) => ({ key: `e:${e.id}:${q.id}`, text: q.text, page: q.page != null ? String(q.page) : null, note: q.note ?? null, date: e.date, src: 'entry' as const, q, entry: e }))),
  ]
}

export type TimelineItem =
  | { kind: 'entry'; date: string; book: Book; e: ReadingEntry; n: number }
  | { kind: 'start'; date: string; book: Book; n: number }
  | { kind: 'finish'; date: string; book: Book; n: number }
  | { kind: 'quote'; date: string; book: Book; quote: AnyQuote }
  | { kind: 'old'; date: string; book: Book; page: number; note?: string | null }

/** A linha do tempo de um livro (ou de vários): registros, impressões, frases, começo e fim de cada leitura. */
export function timelineOf(book: Book, entries: ReadingEntry[]): TimelineItem[] {
  const items: TimelineItem[] = []
  for (const e of entries) items.push({ kind: 'entry', date: e.date, book, e, n: readingNumberAt(book, e.date) })
  for (const l of book.readingLog) if (!entries.some((e) => e.date === l.date && (e.page == null || e.page === l.page))) items.push({ kind: 'old', date: l.date, book, page: l.page, note: l.note })
  for (const r of finishedReadings(book)) items.push({ kind: 'finish', date: r.date, book, n: r.n })
  if (book.startedOn) items.push({ kind: 'start', date: book.startedOn, book, n: readingNumberAt(book, book.startedOn) })
  for (const q of quotesOf(book, entries)) if (q.src === 'book' && q.date && !q.q.entryId) items.push({ kind: 'quote', date: q.date, book, quote: q })
  const rank = { finish: 0, quote: 1, entry: 2, old: 3, start: 4 }
  return items.sort((a, b) => b.date.localeCompare(a.date) || rank[a.kind] - rank[b.kind])
}

/** O livro teve leitura no período? (registros, começo, fim e releituras) */
export const activityDates = (book: Book, entries: ReadingEntry[]) => [book.startedOn, book.finishedOn, ...(book.readLog ?? []).map((r) => r.date), ...book.readingLog.map((l) => l.date), ...entries.map((e) => e.date)].filter((d): d is string => !!d)
