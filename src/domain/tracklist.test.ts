import { describe, expect, it } from 'vitest'
import { fmtDuration, fmtTotal, parseDuration, parseTrackList } from './tracklist'

describe('duração', () => {
  it('lê e escreve minutos e segundos', () => {
    expect(parseDuration('3:58')).toBe(238)
    expect(parseDuration('1:02:03')).toBe(3723)
    expect(parseDuration('3:75')).toBeNull()
    expect(parseDuration('abc')).toBeNull()
    expect(fmtDuration(238)).toBe('3:58')
    expect(fmtDuration(3723)).toBe('1:02:03')
    expect(fmtTotal([238, 300, null])).toBe('9 min')
    expect(fmtTotal([3600, 720])).toBe('1 h 12 min')
    expect(fmtTotal([null])).toBe('')
  })
})

describe('colar a lista de músicas', () => {
  it('tira o número, lê a duração e o artista', () => {
    const r = parseTrackList('1. Abertura do mar 2:41\n02 - Sal na pele (3:58)\n\n3) Farol - Banda Y [4:12]\nSem duração', 'Banda X')
    expect(r).toEqual([
      { title: 'Abertura do mar', artist: 'Banda X', durationSec: 161 },
      { title: 'Sal na pele', artist: 'Banda X', durationSec: 238 },
      { title: 'Farol', artist: 'Banda Y', durationSec: 252 },
      { title: 'Sem duração', artist: 'Banda X', durationSec: null },
    ])
  })
  it('"Artista - Música" quando o artista é o do álbum', () => {
    expect(parseTrackList('Banda X - Onda lenta 5:03', 'banda x')).toEqual([{ title: 'Onda lenta', artist: 'Banda X', durationSec: 303 }])
  })
  it('playlist sem artista do álbum: "Música - Artista"', () => {
    expect(parseTrackList('Carmim - Cantora Y')).toEqual([{ title: 'Carmim', artist: 'Cantora Y', durationSec: null }])
    expect(parseTrackList('1979')).toEqual([{ title: '1979', artist: null, durationSec: null }])
  })
})
