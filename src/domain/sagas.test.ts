import { describe, expect, it } from 'vitest'
import type { Book } from './entities'
import { sagaBooks, sagaStats } from './sagas'

let n = 0
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
const S = id()
const book = (p: Partial<Book> = {}): Book => ({ id: id(), createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', title: 'Livro', status: 'quero', genreIds: [], spine: {}, shelfPose: 'em_pe', stackOn: null, quotes: [], readingLog: [], position: 0, sagaId: S, ...p }) as Book

describe('sagas', () => {
  it('os livros na ordem da saga, sem os de outra saga nem os excluídos', () => {
    const a = book({ title: 'Dois', seriesOrder: 2 })
    const b = book({ title: 'Um', seriesOrder: 1 })
    const c = book({ title: 'Outra', sagaId: id() })
    const d = book({ title: 'Excluído', seriesOrder: 3, deletedAt: '2026-02-01T00:00:00Z' })
    expect(sagaBooks([a, b, c, d], S).map((x) => x.title)).toEqual(['Um', 'Dois'])
  })

  it('lidos, páginas lidas (com a página do que está lendo), anos e o gênero mais comum', () => {
    const g = [
      { id: 'f', name: 'Fantasia', parentId: null },
      { id: 'fs', name: 'Fantasia sombria', parentId: 'f' },
      { id: 'r', name: 'Romance', parentId: null },
    ]
    const st = sagaStats(
      [
        book({ status: 'lido', pages: 300, year: 2015, genreIds: ['fs'] }),
        book({ status: 'lendo', pages: 400, currentPage: 120, year: 2019, genreIds: ['f', 'r'] }),
        book({ status: 'quero', pages: 500, year: 2022 }),
      ],
      g,
    )
    expect(st).toEqual({ read: 1, pages: 1200, pagesRead: 420, years: '2015 a 2022', genre: 'Fantasia' })
  })
})

describe('status da saga', () => {
  it('completa, lendo e para começar, contando os livros que ainda não estão na Biblioteca', async () => {
    const { sagaStatus, sagaTotal, sagaFinishedOn } = await import('./sagas')
    const lidos = [book({ status: 'lido', finishedOn: '2026-03-01' }), book({ status: 'lido', finishedOn: '2026-05-02' })]
    expect(sagaStatus({}, lidos)).toBe('completa')
    expect(sagaStatus({ totalBooks: 3 }, lidos)).toBe('lendo')
    expect(sagaTotal({ totalBooks: 3 }, lidos)).toBe(3)
    expect(sagaTotal({ totalBooks: 1 }, lidos)).toBe(2)
    expect(sagaStatus({}, [book({ status: 'quero' })])).toBe('comecar')
    expect(sagaStatus({}, [book({ status: 'lendo' }), book()])).toBe('lendo')
    expect(sagaStatus({}, [])).toBe('comecar')
    expect(sagaFinishedOn(lidos)).toBe('2026-05-02')
  })
})
