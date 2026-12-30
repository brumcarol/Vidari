import type { MusicAlbum, MusicArtist, MusicTrack } from './entities'
import { fold } from '@/lib/search'

export const ARTIST_COLOR = '#8a4a7d'
export const ARTIST_KINDS = [
  { value: 'banda', label: 'Banda', many: 'Bandas' },
  { value: 'cantora', label: 'Cantora', many: 'Cantoras' },
  { value: 'cantor', label: 'Cantor', many: 'Cantores' },
] as const
export const artistKindLabel = (k: MusicArtist['kind']) => ARTIST_KINDS.find((x) => x.value === k)?.label ?? 'Banda ou voz?'

const key = (s: string) => fold(s).replace(/\s+/g, ' ').trim()
/** Os nomes escritos num campo “Artista ou banda”: o texto inteiro e, se tiver participação, cada nome (“A feat. B”, “A, B”). */
export function namesIn(text: string | null | undefined): string[] {
  const whole = (text ?? '').trim()
  if (!whole) return []
  return whole.split(/\s*[,;/]\s*|\s+(?:feat|ft|part)\.?\s+/i).map((x) => x.trim()).filter(Boolean)
}
export const isBy = (name: string, text: string | null | undefined) => !!text && (key(text) === key(name) || namesIn(text).some((x) => key(x) === key(name)))

/** Troca o nome da pessoa dentro do texto, sem mexer nos outros nomes nem no jeito escrito (“A feat. B”). */
export function renamedAuthor(text: string, from: string, to: string): string {
  if (key(text) === key(from)) return to
  return text.split(/(\s*[,;/]\s*|\s+(?:feat|ft|part)\.?\s+)/i).map((x, i) => (i % 2 === 0 && key(x) === key(from) ? to : x)).join('').slice(0, 200)
}

/** As músicas e os álbuns de um artista: vêm do nome escrito neles (nada é copiado). */
export function worksOf(name: string, tracks: MusicTrack[], albums: MusicAlbum[]) {
  const mine = albums.filter((a) => isBy(name, a.artist))
  const ids = new Set(mine.map((a) => a.id))
  return { albums: mine, tracks: tracks.filter((t) => isBy(name, t.artist) || (!t.artist && !!t.albumId && ids.has(t.albumId))) }
}

/** Os nomes que já estão nas músicas e nos álbuns e ainda não foram cadastrados, dos que mais aparecem aos que menos. */
export function artistsToAdd(artists: Pick<MusicArtist, 'name'>[], tracks: Pick<MusicTrack, 'artist'>[], albums: Pick<MusicAlbum, 'artist'>[]): { name: string; n: number }[] {
  const have = new Set(artists.map((a) => key(a.name)))
  const out = new Map<string, { name: string; n: number }>()
  for (const x of [...albums, ...tracks]) {
    if (x.artist && have.has(key(x.artist))) continue
    for (const name of namesIn(x.artist)) {
      const k = key(name)
      if (have.has(k)) continue
      const cur = out.get(k)
      if (cur) cur.n++
      else out.set(k, { name, n: 1 })
    }
  }
  return [...out.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'pt-BR'))
}
