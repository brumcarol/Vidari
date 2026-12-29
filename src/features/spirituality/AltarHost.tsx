import { lazy, Suspense } from 'react'
import { useAltar } from './altarState'

const AltarDialog = lazy(() => import('../spirit/AltarDialog'))
const CandlePanel = lazy(() => import('../spirit/CandlePanel'))
/** O Altar e a vela: o código deles só baixa quando ela abre. */
export function AltarHost() {
  const { altar, vela } = useAltar()
  if (!altar && !vela) return null
  return <Suspense fallback={null}>{altar ? <AltarDialog /> : <CandlePanel />}</Suspense>
}
