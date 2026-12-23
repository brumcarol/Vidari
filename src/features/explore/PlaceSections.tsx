import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, TextField } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import { type Place, type PlaceItem, type PlaceVisit } from '@/domain/entities'
import { isFoodPlace, itemTimes, placeMoney, visitExpenses, visitLines } from '@/domain/places'
import { useOpenItem } from '../item/useOpenItem'
import { OrderedBlock } from '../reviews/ReviewDiary'
import { todayISO, formatHM } from '@/lib/format'
import { cn } from '@/lib/cn'
import { FavStar } from '../common/FavStar'
import { parsePrice, priceLabel } from '../house/WishDialog'
import { Stars } from '../watch/parts'
import { Photo } from './PhotoField'
import { PlaceItemDialog, type PlaceItemDraft } from './PlaceItemDialog'
import { useVisitSaver, VisitWindow } from './VisitWindow'

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const money = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

/** ★ do item do cardápio ou produto (cartão, lista de avaliados e a janela do item). */
const EMPTY: never[] = []

export function ItemFav({ item, className }: { item: PlaceItem; className?: string }) {
  const update = useUpdate('place_items')
  return <FavStar className={className} on={!!item.favorite} label={item.name} onChange={(favorite) => update.mutate({ id: item.id, patch: { favorite } })} />
}

/**
 * Planejamento financeiro: orçamento (o que ela quer gastar), estimativa (preços do que quer experimentar)
 * e gasto real (só as visitas). Os três ficam separados e com nomes claros.
 */
export function PlaceMoneySection({ place, items }: { place: Place; items: PlaceItem[] }) {
  const update = useUpdate('places')
  const links = useCollection('entity_links').data ?? EMPTY
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const m = placeMoney(place, items, visitExpenses(place.id, expenses, links).spentOf)
  const [editing, setEditing] = useState(false)
  const [budget, setBudget] = useState(money(place.budget))
  const [visitBudget, setVisitBudget] = useState(money(place.visitBudget))
  const [error, setError] = useState<string | null>(null)
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const b = parsePrice(budget)
    const v = parsePrice(visitBudget)
    if (b === 'erro' || v === 'erro') return setError('Escreva o valor só com números, ex.: 150 ou 59,90')
    update.mutate({ id: place.id, patch: { budget: b, visitBudget: v } })
    setError(null)
    setEditing(false)
  }
  const box = (label: string, value: string, hint: string, tone?: string) => (
    <div className={cn('money-box', tone)}>
      <span className="money-label">{label}</span>
      <b className="money-value">{value}</b>
      <small>{hint}</small>
    </div>
  )
  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Orçamento" className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <h3 className="money-h">Orçamento</h3>
          {!editing && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              <Pencil /> {m.budget == null && m.visitBudget == null ? 'Definir' : 'Mudar'}
            </Button>
          )}
        </div>
        {editing ? (
          <form className="flex flex-col gap-2" onSubmit={save}>
            <div className="grid grid-cols-1 gap-2 tablet:grid-cols-2">
              <TextField label="Orçamento desejado (R$)" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} hint="Quanto quer gastar neste lugar no total" />
              <TextField label="Orçamento por visita (R$)" inputMode="decimal" value={visitBudget} onChange={(e) => setVisitBudget(e.target.value)} hint="Quanto quer gastar cada vez" />
            </div>
            {error && (
              <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
                Cancelar
              </Button>
              <Button size="sm" type="submit">
                Salvar
              </Button>
            </div>
          </form>
        ) : (
          <div className="money-grid">
            {box('Orçamento desejado', m.budget == null ? '—' : priceLabel(m.budget), 'o total que quer gastar')}
            {box('Por visita', m.visitBudget == null ? '—' : priceLabel(m.visitBudget), 'quanto quer gastar cada vez')}
          </div>
        )}
      </section>
      <section aria-label="Gastos reais" className="flex flex-col gap-2">
        <h3 className="money-h">Gastos reais</h3>
        <div className="money-grid">
          {box('Gasto', priceLabel(m.spent) || 'R$ 0', 'soma dos gastos das visitas (em Finanças)')}
          {box('Saldo', m.balance == null ? '—' : priceLabel(Math.abs(m.balance)), m.balance == null ? 'defina o orçamento para ver' : m.balance >= 0 ? 'ainda cabe no orçamento' : 'passou do orçamento', m.balance != null && m.balance < 0 ? 'is-over' : undefined)}
          {box('Média por visita', m.perVisit == null ? '—' : priceLabel(Math.round(m.perVisit * 100) / 100), m.overVisits ? `${m.overVisits} ${m.overVisits === 1 ? 'visita passou' : 'visitas passaram'} do orçamento por visita` : 'nas visitas com gasto registrado', m.overVisits ? 'is-over' : undefined)}
        </div>
      </section>
      <section aria-label="Estimativa" className="flex flex-col gap-2">
        <h3 className="money-h">Estimativa dos desejos</h3>
        <div className="money-grid">
          {box('Quero experimentar', priceLabel(m.estimate) || 'R$ 0', `${m.wantedCount} ${m.wantedCount === 1 ? 'item' : 'itens'}${m.wantedNoPrice ? ` (${m.wantedNoPrice} sem preço)` : ''} · é só estimativa, não é gasto`, 'is-estimate')}
        </div>
      </section>
    </div>
  )
}

/** As visitas (dia grande, nota, com quem, quanto gastou, como foi e o que pediu) e o que ela já provou e comprou lá. */
export function PlaceVisitsSection({ place, items, accent }: { place: Place; items: PlaceItem[]; accent?: string }) {
  const { launch, remove, ve } = useVisitSaver(place, items)
  const openItem = useOpenItem()
  const [editing, setEditing] = useState<PlaceVisit | 'nova' | null>(null)
  const [draft, setDraft] = useState<PlaceItemDraft | null>(null)
  const visits = [...(place.visits ?? [])].sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''))
  const outside = visits.filter((v) => ve.of(v).state === 'fora')
  const tried = items.filter((i) => i.status === 'experimentei')
  const times = (i: PlaceItem) => itemTimes(i, place).reduce((n, t) => n + t.qty, 0)
  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3" aria-label="Visitas">
        <div className="sec-bar">
          <h2>Visitas</h2>
          <Button size="sm" onClick={() => setEditing('nova')}>
            <Plus /> Registrar visita
          </Button>
        </div>
        {outside.length > 0 && (
          <p className="pvisit-note" role="status">
            {outside.length === 1 ? '1 visita com gasto fora de Finanças' : `${outside.length} visitas com gasto fora de Finanças`}. Confira e toque em “Lançar em Finanças” em cada uma (se você já tinha lançado à mão, deixe como está para não duplicar).
          </p>
        )}
        {!visits.length && <p className="item-empty">Nenhuma visita registrada. Registre cada vez que for: a data, com quem, o que pediu, quanto gastou, fotos e como foi.</p>}
        <ol className="pv-list">
          {visits.map((v) => {
            const st = ve.of(v)
            const spent = ve.spentOf(v)
            const lines = visitLines(v).flatMap((l) => {
              const it = items.find((i) => i.id === l.id)
              return it ? [{ ...l, it }] : []
            })
            return (
              <li key={v.id} className="pv">
                <span className="pv-day">
                  <b>{v.date.slice(8, 10)}</b>
                  <small>
                    {MONTHS[Number(v.date.slice(5, 7)) - 1]}
                    {v.date.slice(0, 4) !== todayISO().slice(0, 4) ? ` ${v.date.slice(0, 4)}` : ''}
                  </small>
                </span>
                <div className="pv-body">
                  <div className="pv-top">
                    <Stars value={v.rating} />
                    <small>{[v.time ? `às ${formatHM(v.time)}` : null, v.withWhom ? `com ${v.withWhom}` : null, spent != null ? `gastou ${priceLabel(spent)}` : null].filter(Boolean).join(' · ')}</small>
                    {st.state === 'financas' && <span className="pvisit-launched">em Finanças</span>}
                    {st.state === 'apagado' && <span className="pvisit-launched is-off">gasto tirado de Finanças</span>}
                    {st.state === 'fora' && (
                      <button type="button" className="link-btn" onClick={() => launch(v)}>
                        Lançar em Finanças
                      </button>
                    )}
                    <span className="ml-auto flex gap-1">
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar a visita de ${dmy(v.date)}`} onClick={() => setEditing(v)}>
                        <Pencil />
                      </button>
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Apagar a visita de ${dmy(v.date)}`} onClick={() => remove(v)}>
                        <Trash2 />
                      </button>
                    </span>
                  </div>
                  {v.experience && <p>{v.experience}</p>}
                  {v.note && <small>{v.note}</small>}
                  {lines.length > 0 && (
                    <div className="pv-caps">
                      {lines.map((l) => (
                        <button key={l.id} type="button" className="pv-cap" onClick={() => openItem('item', l.id)}>
                          {l.it.name}
                          {l.qty > 1 ? ` × ${l.qty}` : ''}
                        </button>
                      ))}
                    </div>
                  )}
                  {(v.photos ?? []).length > 0 && (
                    <div className="pvisit-photos">
                      {(v.photos ?? []).map((ph) => (
                        <Photo key={ph} src={ph} alt="" />
                      ))}
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>
      <section className="flex flex-col gap-3" aria-label="O que já provei e comprei">
        <div className="sec-bar">
          <h2>O que já provei e comprei</h2>
          <Button size="sm" onClick={() => setDraft({ placeId: place.id, status: 'experimentei' })}>
            <Plus /> Item
          </Button>
        </div>
        {tried.length ? (
          <div className="oitems">
            {tried.map((i) => {
              const n = times(i)
              const price = i.pricePaid ?? i.price
              return <OrderedBlock key={i.id} item={{ id: i.id, name: i.name, photo: i.photo, price, rating: i.rating }} sub={[price != null ? priceLabel(price) : null, n ? `${i.kind === 'produto' ? 'comprei' : 'pedi'} ${n} ${n === 1 ? 'vez' : 'vezes'}` : null].filter(Boolean).join(' · ')} onOpen={() => openItem('item', i.id)} />
            })}
          </div>
        ) : (
          <p className="item-empty">O que você pedir ou comprar nas visitas aparece aqui, com o valor e a nota.</p>
        )}
      </section>
      <VisitWindow accent={accent} place={place} items={items} visit={editing === 'nova' ? null : editing} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} />
      <PlaceItemDialog item={null} draft={draft} food={isFoodPlace(place.kind)} onOpenChange={(o) => !o && setDraft(null)} />
    </div>
  )
}
