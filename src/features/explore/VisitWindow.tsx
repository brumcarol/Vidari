import { useState } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import type { Place, PlaceItem, PlaceVisit } from '@/domain/entities'
import { isFoodPlace, linesTotal, visitExpenses, visitLines, type VisitLine } from '@/domain/places'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useDirectExpense } from '../links/directExpense'
import { parsePrice, priceLabel } from '../house/WishDialog'
import { StarInput } from '../watch/parts'
import { Photo, PhotoField } from './PhotoField'
import { PlaceItemDialog } from './PlaceItemDialog'

const EMPTY: never[] = []
const money = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

/**
 * Guardar uma visita: o gasto mora em Finanças (uma fonte só) e cada item pedido fica com a data, o que pagou e a nota.
 * O lugar passa para Visitado.
 */
export function useVisitSaver(place: Place, items: PlaceItem[]) {
  const update = useUpdate('places')
  const updateItem = useUpdate('place_items')
  const links = useCollection('entity_links').data ?? EMPTY
  const direct = useDirectExpense()
  const ve = visitExpenses(place.id, direct.expenses, links)
  const visits = place.visits ?? []
  const food = isFoodPlace(place.kind)
  const seed = (v: PlaceVisit) => (v.spent ? { description: place.name, amount: v.spent, date: v.date, cats: food ? ['restaurante', 'lanche', 'alimenta'] : ['passeio', 'lazer'], fallback: food ? 'restaurantes' : 'passeios', notes: `Visita a ${place.name}` } : null)
  const currentExpenseId = (v: PlaceVisit) => {
    const st = ve.of(v)
    return st.state === 'financas' ? st.expense.id : null
  }
  const store = (list: PlaceVisit[]) => {
    const latest = [...list].sort((a, b) => b.date.localeCompare(a.date))[0]
    update.mutate({ id: place.id, patch: { visits: list, ...(latest ? { status: 'visitado' as const, visitedOn: latest.date } : {}) } })
  }
  const save = (v0: PlaceVisit) => {
    const prev = visits.find((x) => x.id === v0.id) ?? null
    // sem mudança no valor nem na data de uma visita sem gasto em Finanças (ex.: gasto antigo anotado), não lança sozinho
    const keep = prev && !currentExpenseId(prev) && prev.spent === v0.spent && prev.date === v0.date
    const v = keep ? v0 : { ...v0, expenseId: direct.sync(prev ? currentExpenseId(prev) : null, seed(v0)) }
    store(prev ? visits.map((x) => (x.id === v.id ? v : x)) : [...visits, v])
    for (const l of visitLines(v)) {
      const it = items.find((i) => i.id === l.id)
      if (!it) continue
      // o item guarda a vez mais nova: a data, quanto pagou e a nota
      const newest = !it.triedOn || it.triedOn <= v.date
      const patch: Partial<PlaceItem> = { ...(it.status !== 'experimentei' ? { status: 'experimentei' as const } : {}), ...(newest ? { triedOn: v.date, ...(l.price != null ? { pricePaid: l.price } : {}), ...(l.rating ? { rating: l.rating } : {}) } : {}) }
      if (Object.keys(patch).length) updateItem.mutate({ id: it.id, patch })
    }
  }
  const launch = (v: PlaceVisit) => store(visits.map((x) => (x.id === v.id ? { ...x, expenseId: direct.sync(null, seed(x)) } : x)))
  const remove = (v: PlaceVisit) => update.mutate({ id: place.id, patch: { visits: visits.filter((x) => x.id !== v.id) } })
  return { save, launch, remove, ve }
}

/** Registrar (ou editar) uma visita. `preset`: já vem com estes itens marcados (“Pedi de novo”). */
export function VisitWindow({ place, items, visit, preset, accent, open, onOpenChange }: { place: Place; items: PlaceItem[]; visit?: PlaceVisit | null; preset?: string[]; accent?: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={visit ? 'Editar a visita' : 'Registrar visita'} eyebrow={place.name} accent={accent} wide>
      {open && <VisitForm key={visit?.id ?? 'nova'} place={place} items={items} visit={visit ?? null} preset={preset} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

type Pick = VisitLine & { text: string }

function VisitForm({ place, items, visit, preset, onDone }: { place: Place; items: PlaceItem[]; visit: PlaceVisit | null; preset?: string[]; onDone: () => void }) {
  const { save, ve } = useVisitSaver(place, items)
  const priceOf = (id: string) => {
    const it = items.find((i) => i.id === id)
    return it?.pricePaid ?? it?.price ?? null
  }
  const lineOf = (id: string): Pick => ({ id, qty: 1, price: priceOf(id), rating: null, text: money(priceOf(id)) })
  const [lines, setLines] = useState<Pick[]>(() => (visit ? visitLines(visit).map((l) => ({ ...l, text: money(l.price) })) : (preset ?? []).map(lineOf)))
  const [date, setDate] = useState(visit?.date ?? todayISO())
  const [time, setTime] = useState(visit?.time ?? '')
  const [who, setWho] = useState(visit?.withWhom ?? '')
  // o total segue os itens até ela escrever outro valor
  const [typed, setTyped] = useState<string | null>(visit && ve.spentOf(visit) != null ? money(ve.spentOf(visit)) : null)
  const [photos, setPhotos] = useState<string[]>(visit?.photos ?? [])
  const [experience, setExperience] = useState(visit?.experience ?? '')
  const [note, setNote] = useState(visit?.note ?? '')
  const [rating, setRating] = useState<number | null>(visit?.rating ?? null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const total = linesTotal(lines)
  const spentText = typed ?? money(total || null)
  const patch = (id: string, p: Partial<Pick>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)))
  const toggle = (id: string) => setLines((ls) => (ls.some((l) => l.id === id) ? ls.filter((l) => l.id !== id) : [...ls, lineOf(id)]))
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Escolha o dia.')
    const spent = parsePrice(spentText)
    if (spent === 'erro' || lines.some((l) => parsePrice(l.text) === 'erro')) return setError('Escreva o valor só com números, ex.: 85,90')
    save({
      ...visit,
      id: visit?.id ?? Math.random().toString(36).slice(2, 10),
      date,
      time: time || null,
      withWhom: who.trim() || null,
      spent,
      itemIds: lines.map((l) => l.id),
      items: lines.map((l) => ({ id: l.id, qty: l.qty, price: l.price ?? null, rating: l.rating ?? null })),
      photos,
      experience: experience.trim() || null,
      note: note.trim() || null,
      rating,
    })
    onDone()
  }
  return (
    <>
      <form className="flex flex-col gap-3" onSubmit={submit} aria-label="Visita">
        <div className="grid grid-cols-2 gap-3 tablet:grid-cols-4">
          <TextField label="Dia" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <TextField label="Com quem" value={who} onChange={(e) => setWho(e.target.value)} maxLength={200} />
          <TextField label="Gastei (R$)" inputMode="decimal" value={spentText} onChange={(e) => setTyped(e.target.value)} />
        </div>
        <section className="vpick" role="group" aria-label="O que pedi">
          <h3>O que pedi ou comprei</h3>
          <p>Toque no que já está cadastrado neste lugar. O valor já vem preenchido e dá para mudar.</p>
          <div className="vpick-grid">
            {items.map((i) => {
              const l = lines.find((x) => x.id === i.id)
              return (
                <div key={i.id} className={cn('vpick-card', l && 'is-on')}>
                  <button type="button" className="vpick-main" aria-pressed={!!l} aria-label={i.name} onClick={() => toggle(i.id)}>
                    <span className="vpick-pic">
                      <Photo src={i.photo} alt="" fallback={<span aria-hidden>{i.name.slice(0, 1).toUpperCase()}</span>} />
                    </span>
                    <span className="vpick-t">
                      <b>{i.name}</b>
                      <small>{l ? 'nesta visita' : i.price != null ? `${priceLabel(i.price)} no cardápio` : 'sem preço'}</small>
                    </span>
                    <span className="vpick-chk" aria-hidden>
                      {l && <Check />}
                    </span>
                  </button>
                  {l && (
                    <div className="vpick-more">
                      <span className="vpick-qty">
                        <button type="button" aria-label={`Tirar uma unidade de ${i.name}`} disabled={l.qty < 2} onClick={() => patch(i.id, { qty: l.qty - 1 })}>
                          <Minus />
                        </button>
                        <b>{l.qty}</b>
                        <button type="button" aria-label={`Mais uma unidade de ${i.name}`} onClick={() => patch(i.id, { qty: l.qty + 1 })}>
                          <Plus />
                        </button>
                      </span>
                      <label className="vpick-price">
                        R$
                        <input
                          inputMode="decimal"
                          aria-label={`Valor de ${i.name}`}
                          value={l.text}
                          onChange={(e) => {
                            const n = parsePrice(e.target.value)
                            patch(i.id, { text: e.target.value, ...(n === 'erro' ? {} : { price: n }) })
                          }}
                        />
                      </label>
                      <StarInput size="sm" value={l.rating} onChange={(r) => patch(i.id, { rating: r })} label={`Nota de ${i.name} nesta visita`} />
                    </div>
                  )}
                </div>
              )
            })}
            <button type="button" className="vpick-new" onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              <span className="vpick-t">
                <b>Cadastrar outro item</b>
                <small>já entra nesta visita</small>
              </span>
            </button>
          </div>
          {lines.length > 0 && (
            <div className="vpick-sum">
              <span>
                {lines.length} {lines.length === 1 ? 'item' : 'itens'}
              </span>
              <b>{priceLabel(total) || 'R$ 0'}</b>
            </div>
          )}
        </section>
        <TextArea label="Como foi" value={experience} onChange={(e) => setExperience(e.target.value)} maxLength={2000} rows={2} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="field-label">Nota desta visita</span>
          <StarInput value={rating} onChange={setRating} label="Nota desta visita" />
        </div>
        <TextField label="Observações" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
        <PhotoField label="Fotos da visita" value={photos} onChange={setPhotos} folder="visitas" max={12} />
        {error && (
          <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit">Salvar visita</Button>
        </div>
      </form>
      {/* fora do formulário: enviar o item não envia a visita */}
      <PlaceItemDialog
        item={null}
        draft={adding ? { placeId: place.id, status: 'experimentei' } : null}
        food={isFoodPlace(place.kind)}
        onOpenChange={(o) => !o && setAdding(false)}
        onCreated={(id, price, r) => setLines((ls) => [...ls, { id, qty: 1, price, rating: r, text: money(price) }])}
      />
    </>
  )
}
