import { useMatches } from '@tanstack/react-router'
import { todayISO } from '@/lib/format'
import { Candle } from '../dashboard/Candle'
import { useDashPrefs } from '../dashboard/prefs'
import { DockOrder } from '../inbox/DockOrder'
import { useAltar } from './altarState'
import { useSpiritualDone } from './useSpiritualDone'

/**
 * A vela fica com os botões do canto, na ordem que ela escolher (29/12). Sempre, apagada ou acesa, e igual em
 * todas as páginas (24/12); só na principal dá para esconder, em Personalizar.
 */
export function FloatingCandle() {
  const matches = useMatches()
  const pageKey = [...matches].reverse().find((m) => m.staticData?.pageKey)?.staticData.pageKey ?? null
  const lit = useSpiritualDone(todayISO())
  const { value: prefs } = useDashPrefs()
  const openVela = useAltar((s) => s.openVela)
  const home = pageKey === 'dashboard'
  const shown = !(home && !prefs.showMoon)
  return (
    <>
      <DockOrder candle={shown} />
      {shown && (
        <div className="floating-candle">
          <Candle lit={lit} onClick={() => openVela()} />
        </div>
      )}
    </>
  )
}
