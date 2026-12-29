import { isBy } from './artists'
import type { Book, BookAuthor } from './entities'

export const AUTHOR_COLOR = '#6a4c8f'

/** O que o app já sabe de quem escreveu: os livros vêm do nome escrito neles, e as frases, dos livros. */
export function authorFacts(name: string, all: Book[]) {
  const books = all.filter((b) => !b.deletedAt && isBy(name, b.author)).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  const rated = books.filter((b) => b.rating)
  const genres = new Map<string, number>()
  for (const b of books) for (const g of b.genreIds) genres.set(g, (genres.get(g) ?? 0) + 1)
  return {
    books,
    read: books.filter((b) => b.status === 'lido').length,
    wanted: books.filter((b) => b.status === 'quero'),
    average: rated.length ? rated.reduce((s, b) => s + b.rating!, 0) / rated.length : null,
    quotes: books.flatMap((b) => b.quotes.map((q) => ({ ...q, book: b }))),
    /** o gênero que mais aparece nos livros, enquanto ela não escolher um */
    genreId: [...genres].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
  }
}

/** “Parecidos” vale para os dois lados: quem ela ligou e quem ligou de volta. */
export const similarTo = (a: BookAuthor, all: BookAuthor[]) => all.filter((x) => x.id !== a.id && !x.deletedAt && (a.similarIds.includes(x.id) || x.similarIds.includes(a.id)))
