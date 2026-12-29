import { useRouterState } from '@tanstack/react-router'
import { useUI } from '../ui-store'

const SPIRIT = '/pilares/espiritualidade'
/** As páginas que já têm o seu próprio menu ao lado: o Fichário e os quatro livros de Espiritualidade. */
const OWN_MENU = ['/pilares/estudos/fichario', `${SPIRIT}/bruxaria/grimorio`, `${SPIRIT}/bruxaria/livro-das-sombras`, `${SPIRIT}/pombagira/grimorio`, `${SPIRIT}/pombagira/livro-das-sombras`]

const usePath = () => useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, '') })
const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`)

/** Está em Espiritualidade, em Bruxaria ou em Pombagira (cada uma tem o seu menu)? */
export function useSpiritPlace(): 'espiritualidade' | 'bruxaria' | 'pombagira' | null {
  const path = usePath()
  return under(path, `${SPIRIT}/bruxaria`) ? 'bruxaria' : under(path, `${SPIRIT}/pombagira`) ? 'pombagira' : under(path, SPIRIT) ? 'espiritualidade' : null
}

/** O menu geral fica escondido em todas as páginas (29/12); com o alfinete ele fica aberto, menos onde a página já tem o menu dela. */
export function useMenuAway() {
  const own = OWN_MENU.includes(usePath())
  const pinned = useUI((s) => s.menuPinned)
  return { away: own || !pinned, canPin: !own }
}

/** Nestas páginas o menu lateral já vem só com os ícones (28/12). */
export const useMenuNarrow = () => usePath() === `${SPIRIT}/sonhos`
