import { useState } from 'react'
import { useMatches } from '@tanstack/react-router'
import { todayISO } from '@/lib/format'
import { Candle } from '../dashboard/Candle'
import { useDashPrefs } from '../dashboard/prefs'
import { SpiritualConnectionDialog } from './SpiritualConnectionDialog'
import { useSpiritualDone } from './useSpiritualDone'

/**
 * A vela fica acima dos botões redondos (22/12, escolha dela). Na página principal, sempre, apagada ou acesa;
 * nas outras páginas, pequena, também sempre (24/12: antes só aparecia depois de acesa).
 */
export function FloatingCandle() {
  const matches = useMatches()
  const pageKey = [...matches].reverse().find((m) => m.staticData?.pageKey)?.staticData.pageKey ?? null
  const lit = useSpiritualDone(todayISO())
  const { value: prefs } = useDashPrefs()
  const [open, setOpen] = useState(false)
  const home = pageKey === 'dashboard'
  if (home && !prefs.showMoon) return null
  return (
    <>
      <div className="floating-candle">
        <Candle small={!home} lit={lit} onClick={() => setOpen(true)} />
      </div>
      <SpiritualConnectionDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
