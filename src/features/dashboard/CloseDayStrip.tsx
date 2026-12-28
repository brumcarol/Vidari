import { lazy, Suspense } from 'react'

const Strip = lazy(() => import('./CloseDay').then((m) => ({ default: m.CloseDayStrip })))
/** A faixa “Fechar o dia”: o código dela só baixa depois do resto da página. */
export const CloseDayStrip = ({ now }: { now: Date }) => (
  <Suspense fallback={null}>
    <Strip now={now} />
  </Suspense>
)
