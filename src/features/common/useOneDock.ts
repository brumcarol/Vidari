import { useEffect } from 'react'
import { create } from 'zustand'

const useDock = create<{ at: string | null; ask: string | null }>()(() => ({ at: null, ask: null }))
/** Abre um dos botões do canto de outro lugar (ex.: os atalhos do ícone do app). */
export const askDock = (id: string) => useDock.setState({ ask: id })

/** Os botões do canto da tela (vela, música, gasto, escrever e captura): só um fica aberto por vez; abrir um fecha o outro (28/12). */
export function useOneDock(id: string, open: boolean, close: () => void, show?: () => void) {
  const at = useDock((s) => s.at)
  const ask = useDock((s) => s.ask)
  useEffect(() => {
    if (open) useDock.setState({ at: id })
    else if (useDock.getState().at === id) useDock.setState({ at: null })
  }, [id, open])
  useEffect(() => {
    if (at && at !== id && open) close()
    // só quando outro abre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])
  useEffect(() => {
    if (ask !== id || !show) return
    useDock.setState({ ask: null })
    show()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask])
}
