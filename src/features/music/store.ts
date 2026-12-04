import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { setAmbientVolume, syncAmbient, type AmbientId } from './ambient'

/** O que está tocando (vale para o botão e para o bloco da página principal). Fica só neste aparelho. */
interface MusicState {
  open: boolean
  tab: 'ambiente' | 'musicas'
  /** sons de ambiente ligados agora */
  sounds: AmbientId[]
  volume: number
  /** playlist aberta no player */
  playlistId: string | null
  setOpen: (o: boolean) => void
  setTab: (t: MusicState['tab']) => void
  toggleSound: (id: AmbientId) => void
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
      volume: 0.6,
      playlistId: null,
      setOpen: (open) => set({ open }),
      setTab: (tab) => set({ tab }),
      toggleSound: (id) => {
        const sounds = get().sounds.includes(id) ? get().sounds.filter((s) => s !== id) : [...get().sounds, id]
        set({ sounds })
        // o toque é o clique dela: o navegador deixa o som começar
        syncAmbient(sounds)
        setAmbientVolume(get().volume)
      },
      stopSounds: () => {
        set({ sounds: [] })
        syncAmbient([])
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
      // ao abrir o app de novo, nada toca sozinho: guarda só o volume e a aba
      partialize: (s) => ({ volume: s.volume, tab: s.tab }),
    },
  ),
)
