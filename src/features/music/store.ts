import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { onAmbientChange, setAmbientVolume, syncAmbient, syncTones, type Level, type SoundKey } from './ambient'
import type { Frequency } from './frequencies'
import { mixSounds, type Mix } from './mixes'

export type PanelTab = 'tocando' | 'ambientes' | 'musicas'
/** As abas do botão flutuante (só sons): Ambientes, Sons e Frequências. */
export type SoundTab = 'ambientes' | 'sons' | 'frequencias'
/** O que está no player: `link:<id>` (playlist), `track:<id>` ou `album:<id>`. */
export type PlayRef = `${'link' | 'track' | 'album'}:${string}`

/** O que está tocando (vale para o botão, o bloco da página principal e a página Música). Fica só neste aparelho. */
interface MusicState {
  open: boolean
  tab: PanelTab
  soundTab: SoundTab
  /** sons ligados agora, na ordem em que ela ligou */
  sounds: SoundKey[]
  /** a intensidade escolhida de cada som (fica lembrada) */
  levels: Record<SoundKey, Level>
  /** o volume próprio de cada som, 0 a 1 (fica lembrado) */
  vols: Record<SoundKey, number>
  /** frequências ligadas agora */
  tones: string[]
  toneVols: Record<string, number>
  /** sons carregando agora */
  loading: SoundKey[]
  /** som que não carregou (mostra um aviso) */
  failed: SoundKey | null
  volume: number
  /** música, álbum ou playlist aberta no player */
  playing: PlayRef | null
  /** hora (ms) em que tudo desliga sozinho */
  timerEnd: number | null
  /** o último ambiente tocado (marca o botão dele) */
  mixId: string | null
  /** o que ela tocou por último (`mix:<id>`, `link:<id>`, `track:<id>`, `album:<id>`), o mais novo primeiro */
  recent: string[]
  setOpen: (o: boolean) => void
  setTab: (t: PanelTab) => void
  setSoundTab: (t: SoundTab) => void
  toggleSound: (id: SoundKey) => void
  setLevel: (id: SoundKey, level: Level) => void
  setVol: (id: SoundKey, v: number) => void
  toggleTone: (id: string) => void
  setToneVol: (id: string, v: number) => void
  playMix: (m: Mix) => void
  stopSounds: () => void
  stopAll: () => void
  setVolume: (v: number) => void
  play: (ref: PlayRef | null) => void
  setTimer: (minutes: number | null) => void
}

const safeStorage = createJSONStorage(() => {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  }
})

/** As frequências conhecidas (as prontas e as dela), para saber o tom de cada id. */
const toneCatalog = new Map<string, Frequency>()
export function setToneCatalog(list: Frequency[]) {
  toneCatalog.clear()
  for (const f of list) toneCatalog.set(f.id, f)
  const s = useMusic.getState()
  syncTones(toneList(s.tones, s.toneVols))
}
const toneList = (ids: string[], vols: Record<string, number>) =>
  ids
    .map((id) => toneCatalog.get(id))
    .filter((f): f is Frequency => !!f)
    .map((f) => ({ id: f.id, hz: f.hz, beat: f.beat, vol: vols[f.id] ?? 0.7 }))

let timer: number | undefined

export const useMusic = create<MusicState>()(
  persist(
    (set, get) => {
      const syncSounds = () => syncAmbient(playingMap(get().sounds, get().levels, get().vols))
      const syncT = () => syncTones(toneList(get().tones, get().toneVols))
      return {
        open: false,
        tab: 'ambientes',
        soundTab: 'ambientes',
        sounds: [],
        levels: {},
        vols: {},
        tones: [],
        toneVols: {},
        loading: [],
        failed: null,
        volume: 0.6,
        playing: null,
        timerEnd: null,
        mixId: null,
        recent: [],
        setOpen: (open) => set({ open }),
        setTab: (tab) => set({ tab }),
        setSoundTab: (soundTab) => set({ soundTab }),
        toggleSound: (id) => {
          const sounds = get().sounds.includes(id) ? get().sounds.filter((s) => s !== id) : [...get().sounds, id]
          set({ sounds, failed: null, mixId: null })
          // o toque é o clique dela: o navegador deixa o som começar
          setAmbientVolume(get().volume)
          syncSounds()
        },
        setLevel: (id, level) => {
          set({ levels: { ...get().levels, [id]: level }, mixId: null })
          syncSounds()
        },
        setVol: (id, v) => {
          set({ vols: { ...get().vols, [id]: clamp(v) } })
          syncSounds()
        },
        toggleTone: (id) => {
          const tones = get().tones.includes(id) ? get().tones.filter((t) => t !== id) : [...get().tones, id]
          set({ tones, mixId: null })
          setAmbientVolume(get().volume)
          syncT()
        },
        setToneVol: (id, v) => {
          set({ toneVols: { ...get().toneVols, [id]: clamp(v) } })
          syncT()
        },
        playMix: (m) => {
          const map = mixSounds(m)
          set({
            sounds: Object.keys(map),
            levels: { ...get().levels, ...Object.fromEntries(Object.entries(map).map(([k, s]) => [k, s.level])) },
            vols: { ...get().vols, ...Object.fromEntries(Object.entries(map).map(([k, s]) => [k, s.vol])) },
            tones: m.tones.filter((t) => toneCatalog.has(t)),
            failed: null,
            mixId: m.id,
            recent: pushRecent(get().recent, `mix:${m.id}`),
          })
          setAmbientVolume(get().volume)
          syncSounds()
          syncT()
        },
        stopSounds: () => {
          set({ sounds: [], failed: null, mixId: null })
          syncAmbient({})
        },
        stopAll: () => {
          window.clearTimeout(timer)
          set({ sounds: [], tones: [], playing: null, failed: null, timerEnd: null, mixId: null })
          syncAmbient({})
          syncTones([])
        },
        setVolume: (volume) => {
          set({ volume })
          setAmbientVolume(volume)
        },
        play: (playing) => set({ playing, open: playing ? true : get().open, tab: playing ? 'tocando' : get().tab, recent: playing ? pushRecent(get().recent, playing) : get().recent }),
        setTimer: (minutes) => {
          window.clearTimeout(timer)
          if (!minutes) return set({ timerEnd: null })
          const ms = minutes * 60_000
          set({ timerEnd: Date.now() + ms })
          timer = window.setTimeout(() => get().stopAll(), ms)
        },
      }
    },
    {
      name: 'vidari-musica',
      version: 3,
      storage: safeStorage,
      // ao abrir o app de novo, nada toca sozinho: guarda só o volume, a aba, as intensidades e os volumes
      partialize: (s) => ({ volume: s.volume, tab: s.tab, soundTab: s.soundTab, levels: s.levels, vols: s.vols, toneVols: s.toneVols, recent: s.recent }),
      migrate: (old) => {
        const o = (old ?? {}) as Record<string, unknown>
        return { ...o, tab: o.tab === 'musicas' || o.tab === 'playlists' ? 'musicas' : 'ambientes' } as unknown as MusicState
      },
    },
  ),
)

const pushRecent = (xs: string[], ref: string) => [ref, ...xs.filter((x) => x !== ref)].slice(0, 8)
const clamp = (v: number) => Math.max(0, Math.min(1, v))
/** Intensidade padrão: a do meio. */
export const levelOf = (levels: Record<SoundKey, Level>, id: SoundKey): Level => levels[id] ?? 1
export const volOf = (vols: Record<string, number>, id: string, fallback = 0.8) => vols[id] ?? fallback
const playingMap = (sounds: SoundKey[], levels: Record<SoundKey, Level>, vols: Record<SoundKey, number>) => Object.fromEntries(sounds.map((id) => [id, { level: levelOf(levels, id), vol: volOf(vols, id) }]))

onAmbientChange((loading, failed) => {
  const s = useMusic.getState()
  // se um som não carregou, ele sai da lista de tocando e aparece o aviso
  useMusic.setState({ loading, ...(failed ? { failed, sounds: s.sounds.filter((x) => x !== failed) } : {}) })
})
