import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { onAmbientChange, setAmbientVolume, syncAmbient, type AmbientId, type Level } from './ambient'

/** O que está tocando (vale para o botão e para o bloco da página principal). Fica só neste aparelho. */
interface MusicState {
  open: boolean
  tab: 'ambiente' | 'musicas'
  /** sons de ambiente ligados agora, na ordem em que ela ligou */
  sounds: AmbientId[]
  /** a intensidade escolhida de cada som (fica lembrada) */
  levels: Partial<Record<AmbientId, Level>>
  /** sons carregando agora */
  loading: AmbientId[]
  /** som que não carregou (mostra um aviso) */
  failed: AmbientId | null
  volume: number
  /** playlist aberta no player */
  playlistId: string | null
  setOpen: (o: boolean) => void
  setTab: (t: MusicState['tab']) => void
  toggleSound: (id: AmbientId) => void
  setLevel: (id: AmbientId, level: Level) => void
  stopSounds: () => void
  setVolume: (v: number) => void
  play: (id: string | null) => void
}

const safeStorage = createJSONStorage(() => {
  try {
    return window.localStorage
  } catch {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  }
})

export const useMusic = create<MusicState>()(
  persist(
    (set, get) => ({
      open: false,
      tab: 'ambiente',
      sounds: [],
      levels: {},
      loading: [],
      failed: null,
      volume: 0.6,
      playlistId: null,
      setOpen: (open) => set({ open }),
      setTab: (tab) => set({ tab }),
      toggleSound: (id) => {
        const sounds = get().sounds.includes(id) ? get().sounds.filter((s) => s !== id) : [...get().sounds, id]
        set({ sounds, failed: null })
        // o toque é o clique dela: o navegador deixa o som começar
        setAmbientVolume(get().volume)
        syncAmbient(playingMap(sounds, get().levels))
      },
      setLevel: (id, level) => {
        const levels = { ...get().levels, [id]: level }
        set({ levels })
        syncAmbient(playingMap(get().sounds, levels))
      },
      stopSounds: () => {
        set({ sounds: [], failed: null })
        syncAmbient({})
      },
      setVolume: (volume) => {
        set({ volume })
        setAmbientVolume(volume)
      },
      play: (playlistId) => set({ playlistId, open: playlistId ? true : get().open, tab: playlistId ? 'musicas' : get().tab }),
    }),
    {
      name: 'vidari-musica',
      storage: safeStorage,
      // ao abrir o app de novo, nada toca sozinho: guarda só o volume, a aba e as intensidades
      partialize: (s) => ({ volume: s.volume, tab: s.tab, levels: s.levels }),
    },
  ),
)

/** Intensidade padrão: a do meio. */
export const levelOf = (levels: Partial<Record<AmbientId, Level>>, id: AmbientId): Level => levels[id] ?? 1
const playingMap = (sounds: AmbientId[], levels: Partial<Record<AmbientId, Level>>) => Object.fromEntries(sounds.map((id) => [id, levelOf(levels, id)])) as Partial<Record<AmbientId, Level>>

onAmbientChange((loading, failed) => {
  const s = useMusic.getState()
  // se um som não carregou, ele sai da lista de tocando e aparece o aviso
  useMusic.setState({ loading, ...(failed ? { failed, sounds: s.sounds.filter((x) => x !== failed) } : {}) })
})
