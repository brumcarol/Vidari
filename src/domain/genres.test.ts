import { describe, expect, it } from 'vitest'
import type { Genre } from './entities'
import { genreItems, isMusicGenre, matchExamples } from './genres'

const g = (id: string, appliesTo: Genre['appliesTo'], parentId: string | null = null) => ({ id, name: id, parentId, appliesTo, vibe: [], refs: [], answers: {}, music: [], favorite: false, position: 0 }) as unknown as Genre

describe('gêneros de música e de filmes, séries e livros', () => {
  it('separa o gênero de música dos outros', () => {
    expect(isMusicGenre(g('mpb', ['musica']))).toBe(true)
    expect(isMusicGenre(g('terror', ['filme', 'serie', 'livro']))).toBe(false)
    expect(isMusicGenre(g('misto', ['filme', 'musica']))).toBe(false)
    expect(isMusicGenre(g('vazio', []))).toBe(false)
  })

  it('junta o que é do gênero e dos subgêneros dele', () => {
    const all = [g('terror', ['filme', 'livro']), g('slasher', ['filme'], 'terror'), g('mpb', ['musica'])]
    const it2 = genreItems(all, 'terror', {
      titles: [
        { id: 't1', kind: 'filme', genreIds: ['slasher'] },
        { id: 't2', kind: 'serie', genreIds: ['terror'] },
        { id: 't3', kind: 'filme', genreIds: ['terror'], deletedAt: '2026-01-01' },
      ],
      books: [{ id: 'b1', genreIds: ['terror'], sagaId: 's1' }],
      sagas: [{ id: 's1', name: 'Saga' }],
      tracks: [],
      albums: [],
      playlists: [],
    })
    expect(it2.films.map((x) => x.id)).toEqual(['t1'])
    expect(it2.series.map((x) => x.id)).toEqual(['t2'])
    expect(it2.sagas.map((x) => x.id)).toEqual(['s1'])
  })

  it('música: as do gênero, as dos álbuns do gênero, playlists e artistas', () => {
    const all = [g('mpb', ['musica'])]
    const it2 = genreItems(all, 'mpb', {
      titles: [],
      books: [],
      sagas: [],
      albums: [{ id: 'a1', title: 'Álbum', artist: 'Gal', genreIds: ['mpb'] }],
      tracks: [
        { id: 'm1', title: 'Uma', artist: 'Gal', genreIds: [], albumId: 'a1' },
        { id: 'm2', title: 'Duas', artist: 'Elis', genreIds: ['mpb'] },
        { id: 'm3', title: 'Outra', artist: 'X', genreIds: [] },
      ],
      playlists: [
        { id: 'p1', name: 'Tarde', trackIds: ['m1', 'm2', 'm3'] },
        { id: 'p2', name: 'Nada', trackIds: ['m3'] },
      ],
    })
    expect(it2.tracks.map((x) => x.id)).toEqual(['m1', 'm2'])
    expect(it2.playlists).toEqual([{ playlist: expect.objectContaining({ id: 'p1' }), count: 2 }])
    expect(it2.artists[0]).toEqual({ name: 'Gal', count: 2 })
  })

  it('os exemplos viram link pelo nome, sem ligar para acentos e maiúsculas', () => {
    const r = matchExamples(['o iluminado', 'Coraline', 'Não existe'], [{ name: 'O Iluminado' }, { name: 'Corálíne' }])
    expect(r.map((x) => x.match?.name ?? null)).toEqual(['O Iluminado', 'Corálíne', null])
  })
})
