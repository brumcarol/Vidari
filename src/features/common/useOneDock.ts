import { useEffect } from 'react'
import { create } from 'zustand'

const useDock = create<{ at: string | null }>()(() => ({ at: null }))

/** Os botões do canto da tela (vela, música, gasto e captura): só um fica aberto por vez; abrir um fecha o outro (28/12). */
export function useOneDock(id: string, open: boolean, close: () => void) {
  const at = useDock((s) => s.at)
  useEffect(() => {
    if (open) useDock.setState({ at: id })
    else if (useDock.getState().at === id) useDock.setState({ at: null })
  }, [id, open])
  useEffect(() => {
    if (at && at !== id && open) close()
    // só quando outro abre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])
}
