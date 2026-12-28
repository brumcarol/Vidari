import { describe, expect, it } from 'vitest'
import type { MusicAlbum, MusicTrack } from './entities'
import { artistsToAdd, isBy, worksOf } from './artists'

const t = (id: string, artist: string | null, albumId: string | null = null) => ({ id, artist, albumId }) as MusicTrack
const a = (id: string, artist: string | null) => ({ id, artist }) as MusicAlbum

describe('artistas', () => {
  it('junta pelo nome, sem ligar para acento, maiúscula ou participação', () => {
    expect(isBy('Lua de Vidro', 'LUA DE VIDRO')).toBe(true)
    expect(isBy('Téo', 'Marina feat. Teo')).toBe(true)
    expect(isBy('Sol e Mar', 'Sol e Mar')).toBe(true)
    expect(isBy('Mar', 'Marina')).toBe(false)
    expect(isBy('A, B', 'A, B')).toBe(true)
  })
  it('traz também as músicas sem artista que estão num álbum dele', () => {
    const w = worksOf('Marina', [t('1', 'Marina'), t('2', null, 'x'), t('3', 'Outra', 'x')], [a('x', 'Marina')])
    expect(w.tracks.map((x) => x.id)).toEqual(['1', '2'])
    expect(w.albums).toHaveLength(1)
  })
  it('sugere só quem ainda não foi cadastrado', () => {
    expect(artistsToAdd([{ name: 'Marina' }], [t('1', 'marina'), t('2', 'Téo'), t('3', 'Téo'), t('4', 'Lua')], [])).toEqual([{ name: 'Téo', n: 2 }, { name: 'Lua', n: 1 }])
  })
})
