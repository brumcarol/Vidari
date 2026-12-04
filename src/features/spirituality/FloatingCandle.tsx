import { useState } from 'react'
import { useMatches } from '@tanstack/react-router'
import { todayISO } from '@/lib/format'
import { Candle } from '../dashboard/Candle'
import { SpiritualConnectionDialog } from './SpiritualConnectionDialog'
import { useSpiritualDone } from './useSpiritualDone'

/**
 * Depois de acesa (prática espiritual no dia), a vela do castiçal acompanha todas as páginas, pequena,
 * logo acima dos botões redondos. Na página principal ela já está no topo, então ali não repete.
 */
export function FloatingCandle() {
  const matches = useMatches()
  const pageKey = [...matches].reverse().find((m) => m.staticData?.pageKey)?.staticData.pageKey ?? null
  const lit = useSpiritualDone(todayISO())
  const [open, setOpen] = useState(false)
  if (!lit || pageKey === 'dashboard') return null
  return (
    <>
      <div className="floating-candle">
        <Candle small lit onClick={() => setOpen(true)} />
      </div>
      <SpiritualConnectionDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
