import { lazy, Suspense, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Wallet } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import { catsOf } from '@/domain/finance'
import type { LinkType } from '@/domain/links'
import { fold } from '@/lib/search'
import { useFinSettings } from '../finance/useFinance'

const ExpenseDialog = lazy(() => import('../finance/dialogs').then((m) => ({ default: m.ExpenseDialog })))

/**
 * "Lançar como gasto" (16/12): o preço de uma peça do Guarda-roupa ou de um produto de Beleza vira um gasto em Finanças.
 * Nunca é automático: abre o gasto já preenchido e ela confere antes de registrar. A categoria vem pelo nome
 * (as que ela tiver: Vestuário, Roupas… ou Beleza); se não houver, fica em Compras.
 */
export function ExpenseButton({ me, description, amount, date, kind, size = 'sm' }: { me: { type: LinkType; id: string }; description: string; amount: number | null | undefined; date?: string | null; kind: 'roupa' | 'beleza'; size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false)
  const { settings } = useFinSettings()
  const link = useInsert('entity_links')
  const navigate = useNavigate()
  const cats = catsOf(settings, 'variavel')
  const wanted = kind === 'roupa' ? ['vestuario', 'roupa', 'roupas', 'moda'] : ['beleza']
  const category = cats.find((c) => wanted.some((w) => fold(c.name).startsWith(w)))?.id ?? cats.find((c) => c.id === 'compras')?.id ?? null
  return (
    <>
      <Button size={size} variant="secondary" onClick={() => setOpen(true)}>
        <Wallet aria-hidden /> Lançar como gasto
      </Button>
      {open && (
        <Suspense fallback={null}>
          <ExpenseDialog
            open
            expense={null}
            seed={{ description, amount: amount ?? null, date: date ?? null, category, notes: null }}
            onClose={() => setOpen(false)}
            onSaved={(id) => {
              link.mutate({ fromType: me.type, fromId: me.id, toType: 'gasto', toId: id, relation: 'comprei' })
              toast({ message: 'Gasto lançado em Finanças.', action: { label: 'Ver gastos', onClick: () => void navigate({ to: '/pilares/financas/despesas-variaveis' as never }) } })
            }}
          />
        </Suspense>
      )}
    </>
  )
}
