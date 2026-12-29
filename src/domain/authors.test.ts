import { describe, expect, it } from 'vitest'
import { authorFacts, similarTo } from './authors'
import type { Book, BookAuthor } from './entities'

const book = (p: Partial<Book>) => ({ id: p.title, status: 'quero', genreIds: [], quotes: [], ...p }) as Book
describe('autores', () => {
  it('junta os livros pelo nome escrito, com lidos, nota média, gênero e frases', () => {
    const f = authorFacts('Ana Vale (exemplo)', [
      book({ title: 'B', author: 'Ana Vale (exemplo)', status: 'lido', rating: 5, genreIds: ['g1'], quotes: [{ id: 'q', text: 'oi' }] }),
      book({ title: 'A', author: 'Outro, ana vale (exemplo)', status: 'lido', rating: 4, genreIds: ['g1', 'g2'] }),
      book({ title: 'C', author: 'Outro' }),
    ])
    expect(f.books.map((b) => b.title)).toEqual(['A', 'B'])
    expect([f.read, f.average, f.genreId, f.quotes.length]).toEqual([2, 4.5, 'g1', 1])
  })
  it('parecidos aparece nos dois lados', () => {
    const a = { id: 'a', similarIds: ['b'] } as BookAuthor
    const b = { id: 'b', similarIds: [] as string[] } as BookAuthor
    expect(similarTo(b, [a, b])).toEqual([a])
    expect(similarTo(a, [a, b])).toEqual([b])
  })
})
