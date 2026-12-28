import { useEffect } from 'react'
import { useCollection } from '@/data/hooks'
import { mediaUrl } from '@/data/media'
import type { MusicAlbum, MusicArtist, MusicLink, MusicTrack } from '@/domain/entities'
import { usePreference } from '../prefs/usePreference'
import { setCustomSounds } from './ambient'
import { allFrequencies, FREQ_PREFS, type FreqPrefs } from './frequencies'
import { MIX_PREFS, resolveMixes, type MixPrefs } from './mixes'
import { setToneCatalog, type PlayRef } from './store'

const EMPTY: never[] = []
const live = <T extends { deletedAt?: string | null; position: number }>(xs: T[] | undefined) => [...(xs ?? EMPTY)].filter((x) => !x.deletedAt).sort((a, b) => a.position - b.position)

/** As playlists (tabela music_links), na ordem dela. */
export function useMusicLinks(): MusicLink[] {
  return live(useCollection('music_links').data)
}
export function useTracks(): MusicTrack[] {
  return live(useCollection('music_tracks').data)
}
export function useAlbums(): MusicAlbum[] {
  return live(useCollection('music_albums').data)
}

/** Os artistas cadastrados em Ouvir › Artistas. */
export function useArtists(): MusicArtist[] {
  return live(useCollection('music_artists').data)
}

/** Um som enviado por ela ("+ Som seu"). Fica nas preferências ("music-sounds"); o arquivo, na pasta privada. */
export interface CustomSound {
  id: string
  name: string
  glyph: string
  ref: string
}
export type Ratings = Record<string, number>
/** Põe ou tira (`null`) a nota de uma coisa. */
export const withRating = (r: Ratings | undefined, id: string, v: number | null): Ratings => {
  const next = { ...(r ?? {}) }
  if (v) next[id] = v
  else delete next[id]
  return next
}
export interface SoundPrefs extends Record<string, unknown> {
  sounds: CustomSound[]
  /** a nota (1 a 5) de cada som, pela chave dele */
  ratings?: Ratings
}
const SOUND_PREFS: SoundPrefs = { sounds: [] }
export const customKey = (s: Pick<CustomSound, 'id'>) => `u:${s.id}`

export const useCustomSounds = () => usePreference<SoundPrefs>('music-sounds', SOUND_PREFS)
export const useFreqPrefs = () => usePreference<FreqPrefs>('music-freqs', FREQ_PREFS)
export const useMixPrefs = () => usePreference<MixPrefs>('music-mixes', MIX_PREFS)

export function useFrequencies() {
  const { value } = useFreqPrefs()
  return allFrequencies(value)
}

/** Os ambientes prontos (com as mudanças dela) e os dela. */
export function useMixes() {
  const { value } = useMixPrefs()
  return resolveMixes(value)
}

/** Conta ao tocador quais são os sons e as frequências dela. Fica montado sempre (no botão de música). */
export function MusicBridge() {
  const sounds = useCustomSounds().value.sounds
  const freqs = useFrequencies()
  const soundSig = sounds.map((s) => `${s.id}:${s.ref.length}`).join(',')
  const freqSig = freqs.map((f) => `${f.id}:${f.hz}:${f.beat ?? ''}`).join(',')
  useEffect(() => {
    setCustomSounds(sounds.map((s) => ({ key: customKey(s), url: () => mediaUrl(s.ref) })))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soundSig])
  useEffect(() => {
    setToneCatalog(freqs)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freqSig])
  return null
}

/** Qual link tocar e o nome do que está no player. */
export function usePlaying(ref: PlayRef | null): { name: string; url: string | null; kind: 'link' | 'track' | 'album'; cover: string | null } | null {
  const links = useMusicLinks()
  const tracks = useTracks()
  const albums = useAlbums()
  if (!ref) return null
  const [kind, id] = ref.split(':') as ['link' | 'track' | 'album', string]
  if (kind === 'link') {
    const l = links.find((x) => x.id === id)
    return l ? { name: l.name, url: l.url ?? null, kind, cover: l.cover ?? null } : null
  }
  if (kind === 'track') {
    const t = tracks.find((x) => x.id === id)
    return t ? { name: [t.title, t.artist].filter(Boolean).join(' · '), url: t.url ?? null, kind, cover: albums.find((a) => a.id === t.albumId)?.cover ?? null } : null
  }
  const a = albums.find((x) => x.id === id)
  return a ? { name: [a.title, a.artist].filter(Boolean).join(' · '), url: a.url ?? null, kind, cover: a.cover ?? null } : null
}
