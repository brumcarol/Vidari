import type { Book, Genre } from './entities'

/** Os livros de uma saga, na ordem (o número na saga, depois o ano). */
export function sagaBooks(books: Book[], sagaId: string) {
  return books
    .filter((b) => b.sagaId === sagaId && !b.deletedAt)
    .sort((a, b) => (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999) || (a.year ?? 9999) - (b.year ?? 9999) || a.position - b.position)
}

/** Os números da saga: lidos, páginas (lidas e total), anos e o gênero mais comum. */
export function sagaStats(books: Book[], genres: Pick<Genre, 'id' | 'name' | 'parentId'>[]) {
  const read = books.filter((b) => b.status === 'lido').length
  const pages = books.reduce((n, b) => n + (b.pages ?? 0), 0)
  const pagesRead = books.reduce((n, b) => n + (b.status === 'lido' ? (b.pages ?? 0) : b.status === 'lendo' ? Math.min(b.currentPage ?? 0, b.pages ?? Infinity) : 0), 0)
  const years = books.map((b) => b.year).filter((y): y is number => !!y)
  const lo = years.length ? Math.min(...years) : null
  const hi = years.length ? Math.max(...years) : null
  // o gênero principal (o de cima, sem os subgêneros) que mais aparece
  const count = new Map<string, number>()
  for (const b of books)
    for (const id of new Set(b.genreIds.map((g) => { const x = genres.find((y) => y.id === g); return x?.parentId ?? x?.id }).filter((x): x is string => !!x))) count.set(id, (count.get(id) ?? 0) + 1)
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  return { read, pages, pagesRead, years: lo === null ? null : lo === hi ? String(lo) : `${lo} a ${hi}`, genre: genres.find((g) => g.id === top)?.name ?? null }
}
