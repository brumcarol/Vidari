import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { PiggyBank } from 'lucide-react'
import { Button, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { wishOpen, type Goal, type WishlistItem } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { Panel } from '../item/ItemShell'

const EMPTY: never[] = []
const RELATION = 'juntar para comprar'
const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const parse = (s: string) => Number(s.replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || 0

/** As metas de juntar dinheiro, ligadas aos desejos (a ligação de sempre: meta → desejo). */
function useSavings() {
  const links = useCollection('entity_links').data ?? EMPTY
  const goals = useCollection('goals').data ?? EMPTY
  return links.filter((l) => !l.deletedAt && l.fromType === 'meta' && l.toType === 'desejo' && l.relation === RELATION).flatMap((l) => {
    const goal = goals.find((g) => g.id === l.fromId && !g.deletedAt)
    return goal ? [{ goal, wishId: l.toId }] : []
  })
}
const reached = (g: Goal) => !!g.target && (g.current ?? 0) >= g.target

/** Juntar para comprar (28/12): o desejo vira uma meta com o preço; aqui ela anota o que guardou e vê quanto falta. */
export function SaveUp({ wish }: { wish: WishlistItem }) {
  const navigate = useNavigate()
  const insert = useInsert('goals')
  const link = useInsert('entity_links')
  const update = useUpdate('goals')
  const [value, setValue] = useState('')
  const goal = useSavings().find((s) => s.wishId === wish.id)?.goal
  if (!goal) {
    if (!wishOpen(wish) || !wish.price) return null
    const start = () => {
      const id = insert.mutate({ title: `Juntar para comprar: ${wish.title}`.slice(0, 300), pillar: 'financas', status: 'em_andamento', progress: 0, measure: { kind: 'manual' }, target: wish.price, current: 0, unit: 'R$', startDate: todayISO(), targetDate: wish.plannedFor ?? null } as never)
      link.mutate({ fromType: 'meta', fromId: id, toType: 'desejo', toId: wish.id, relation: RELATION, note: null })
      toast({ message: 'Meta criada em Metas e projetos.', action: { label: 'Ver a meta', onClick: () => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'meta', id } } as never) } })
    }
    return (
      <Panel title="Juntar para comprar">
        <p className="m-0 mb-2 text-sm text-muted">Vira uma meta de {money(wish.price)}. Você anota o que guardou e o app avisa quando der.</p>
        <Button size="sm" variant="secondary" onClick={start}>
          <PiggyBank aria-hidden /> Criar a meta
        </Button>
      </Panel>
    )
  }
  const has = goal.current ?? 0
  const target = goal.target ?? wish.price ?? 0
  const pct = target ? Math.min(100, Math.round((has / target) * 100)) : 0
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const n = parse(value)
    if (!n) return
    update.mutate({ id: goal.id, patch: { current: Math.round((has + n) * 100) / 100 } })
    setValue('')
  }
  return (
    <Panel title="Juntar para comprar">
      <p className="m-0 text-sm">
        <b>{money(has)}</b> de {money(target)}
        {reached(goal) ? '. Já dá para comprar.' : `, faltam ${money(Math.max(0, target - has))}.`}
      </p>
      <i className="save-bar" role="progressbar" aria-label="Quanto já juntei" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <s style={{ width: `${pct}%` }} />
      </i>
      <form className="flex flex-wrap items-end gap-2" onSubmit={add}>
        <TextField label="Guardei mais" inputMode="decimal" placeholder="50,00" value={value} onChange={(e) => setValue(e.target.value)} />
        <Button type="submit" size="sm" disabled={!parse(value)}>
          Somar
        </Button>
        <Button size="sm" variant="secondary" onClick={() => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'meta', id: goal.id } } as never)}>
          Ver a meta
        </Button>
      </form>
    </Panel>
  )
}

/** Avisa uma vez quando o que ela juntou chega no preço, de qualquer página. */
export function SaveUpNotice() {
  const savings = useSavings()
  const wishes = useCollection('wishlist_items').data ?? EMPTY
  const { value, save, loading } = usePreference<{ told: string[] }>('juntar-avisos', { told: [] })
  const navigate = useNavigate()
  const hit = savings.find((s) => reached(s.goal) && !value.told.includes(s.goal.id) && wishes.some((w) => w.id === s.wishId && !w.deletedAt && wishOpen(w)))
  const id = loading ? null : hit?.goal.id
  useEffect(() => {
    if (!id || !hit) return
    save({ told: [...value.told, id].slice(-200) })
    const w = wishes.find((x) => x.id === hit.wishId)!
    toast({ message: `Você juntou o valor de ${w.title}.`, action: { label: 'Ver', onClick: () => void navigate({ to: '/ver/$tipo/$id', params: { tipo: 'desejo', id: w.id } } as never) } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  return null
}
