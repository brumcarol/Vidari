import { useState } from 'react'
import { Camera, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, TextArea, TextField } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import { askExpense } from '@/domain/expense-ask'
import { PLACE_ITEM_STATUS_LABELS, PLACE_ITEM_STATUSES, type Place, type PlaceItem, type PlaceItemStatus, type PlaceVisit } from '@/domain/entities'
import { isFoodPlace, placeMoney, placeScore } from '@/domain/places'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { FavStar } from '../common/FavStar'
import { parsePrice, priceLabel } from '../house/WishDialog'
import { StarInput, Stars } from '../watch/parts'
import { Photo, PhotoField } from './PhotoField'
import { PlaceItemDialog, type PlaceItemDraft } from './PlaceItemDialog'
import { shortDate } from './visit'

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const money = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))

/** Cartão de um item (cardápio ou produto): foto, nome, preço, categoria, status e a nota. */
/** ★ do item do cardápio ou produto (cartão, lista de avaliados e a janela do item). */
const EMPTY: never[] = []

export function ItemFav({ item, className }: { item: PlaceItem; className?: string }) {
  const update = useUpdate('place_items')
  return <FavStar className={className} on={!!item.favorite} label={item.name} onChange={(favorite) => update.mutate({ id: item.id, patch: { favorite } })} />
}

export function ItemCard({ item, placeName, onOpen }: { item: PlaceItem; placeName?: string | null; onOpen: () => void }) {
  return (
    <div className="pitem-wrap">
    <button type="button" className="pitem" onClick={onOpen} aria-label={`Abrir ${item.name}`}>
      <span className="pitem-pic">
        <Photo src={item.photo} alt="" fallback={<span className="pitem-letter" aria-hidden>{item.name.slice(0, 1).toUpperCase()}</span>} />
      </span>
      <span className="pitem-body">
        <b className="pitem-name">{item.name}</b>
        <span className="pitem-meta">
          {item.category && <span>{item.category}</span>}
          {placeName && <span>{placeName}</span>}
          {item.price != null && <span>{priceLabel(item.price)}</span>}
        </span>
        <span className={cn('pitem-status', `is-${item.status}`)}>{PLACE_ITEM_STATUS_LABELS[item.status]}</span>
        {item.status === 'experimentei' && item.rating ? <Stars value={item.rating} /> : null}
        {item.description && <small className="pitem-desc">{item.description}</small>}
      </span>
    </button>
    <ItemFav item={item} className="pitem-fav" />
    </div>
  )
}

/** Cardápio e lista de desejos do lugar: fotos do cardápio e os itens, por status. */
export function PlaceMenuSection({ place, items, food }: { place: Place; items: PlaceItem[]; food: boolean }) {
  const update = useUpdate('places')
  const [filter, setFilter] = useState<PlaceItemStatus | 'todos'>('todos')
  const [open, setOpen] = useState<PlaceItem | null>(null)
  const [draft, setDraft] = useState<PlaceItemDraft | null>(null)
  const [photos, setPhotos] = useState(false)
  const shown = items.filter((i) => filter === 'todos' || i.status === filter).sort((a, b) => a.position - b.position)
  const count = (s: PlaceItemStatus) => items.filter((i) => i.status === s).length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar os itens">
          <button type="button" className="chip" aria-pressed={filter === 'todos'} onClick={() => setFilter('todos')}>
            Todos ({items.length})
          </button>
          {PLACE_ITEM_STATUSES.map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>
              {PLACE_ITEM_STATUS_LABELS[s]} ({count(s)})
            </button>
          ))}
        </div>
        <Button size="sm" className="ml-auto" onClick={() => setDraft({ placeId: place.id })}>
          <Plus /> {food ? 'Item do cardápio' : 'Item'}
        </Button>
      </div>
      {shown.length ? (
        <div className="pitem-grid">
          {shown.map((i) => (
            <ItemCard key={i.id} item={i} onOpen={() => setOpen(i)} />
          ))}
        </div>
      ) : (
        <p className="item-empty">{items.length ? 'Nada com esse filtro.' : food ? 'Ponha aqui os pratos, bebidas e sobremesas que quer experimentar ou já experimentou, com foto, preço e a sua nota.' : 'Ponha aqui o que quer ver, fazer ou comprar lá, com foto e preço.'}</p>
      )}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="field-label">{food ? 'Fotos do cardápio' : 'Fotos de preços e programação'}</span>
          <Button size="sm" variant="ghost" onClick={() => setPhotos(!photos)} aria-expanded={photos}>
            <Camera /> {photos ? 'Pronto' : 'Mudar'}
          </Button>
        </div>
        {photos ? (
          <PhotoField label={food ? 'Fotos do cardápio' : 'Fotos'} value={place.menuPhotos ?? []} onChange={(menuPhotos) => update.mutate({ id: place.id, patch: { menuPhotos } })} folder="cardapio" max={12} />
        ) : (place.menuPhotos ?? []).length ? (
          <div className="item-photos">
            {(place.menuPhotos ?? []).map((ph) => (
              <Photo key={ph} src={ph} alt="" className="item-photo" />
            ))}
          </div>
        ) : (
          <p className="item-empty m-0">Nenhuma foto ainda.</p>
        )}
      </div>
      <PlaceItemDialog item={open} draft={draft} onOpenChange={(o) => !o && (setOpen(null), setDraft(null))} />
    </div>
  )
}

/**
 * Planejamento financeiro: orçamento (o que ela quer gastar), estimativa (preços do que quer experimentar)
 * e gasto real (só as visitas). Os três ficam separados e com nomes claros.
 */
export function PlaceMoneySection({ place, items }: { place: Place; items: PlaceItem[] }) {
  const update = useUpdate('places')
  const m = placeMoney(place, items)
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
          {box('Gasto', priceLabel(m.spent) || 'R$ 0', 'soma do que gastou nas visitas')}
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

/** Histórico de visitas: data, hora, com quem, quanto gastou, o que consumiu, fotos, como foi e a nota. */
export function PlaceVisitsSection({ place, items, onChange }: { place: Place; items: PlaceItem[]; onChange: (visits: PlaceVisit[], tried: { id: string; date: string }[]) => void }) {
  const visits = [...(place.visits ?? [])].sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''))
  const oldest = [...visits].sort((a, b) => a.date.localeCompare(b.date))[0]?.id
  const [editing, setEditing] = useState<PlaceVisit | 'nova' | null>(null)
  const nameOf = (id: string) => items.find((i) => i.id === id)?.name
  // M2: visitas já lançadas em Finanças (ligação lugar → gasto com a nota "visita:<id>", gasto fora da Lixeira)
  const links = useCollection('entity_links').data ?? EMPTY
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const launched = new Set(links.filter((l) => !l.deletedAt && l.fromType === 'lugar' && l.fromId === place.id && l.toType === 'gasto' && expenses.some((e) => e.id === l.toId && !e.deletedAt)).map((l) => l.note ?? ''))
  return (
    <div className="flex flex-col gap-3">
      {editing ? (
        <VisitForm
          visit={editing === 'nova' ? null : editing}
          items={items}
          onCancel={() => setEditing(null)}
          onSave={(v, tried) => {
            onChange(editing === 'nova' ? [...(place.visits ?? []), v] : (place.visits ?? []).map((x) => (x.id === v.id ? v : x)), tried)
            setEditing(null)
          }}
        />
      ) : (
        <Button size="sm" className="self-start" onClick={() => setEditing('nova')}>
          <Plus /> Registrar visita
        </Button>
      )}
      {!visits.length && !editing && <p className="item-empty">Nenhuma visita registrada. Registre cada vez que for: a data, com quem, quanto gastou, o que pediu, fotos e como foi.</p>}
      <ol className="pvisit-list">
        {visits.map((v) => (
          <li key={v.id} className="pvisit">
            <div className="pvisit-head">
              <b>
                {dmy(v.date)}
                {v.time ? ` às ${v.time}` : ''}
              </b>
              <span className="text-xs text-muted">{v.id === oldest ? 'Primeira vez' : 'De novo'}</span>
              {v.rating ? <Stars value={v.rating} /> : null}
              <span className="ml-auto flex gap-1">
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar a visita de ${dmy(v.date)}`} onClick={() => setEditing(v)}>
                  <Pencil />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Apagar a visita de ${dmy(v.date)}`} onClick={() => onChange((place.visits ?? []).filter((x) => x.id !== v.id), [])}>
                  <Trash2 />
                </button>
              </span>
            </div>
            <div className="pvisit-facts">
              {v.withWhom && <span>com {v.withWhom}</span>}
              {v.spent != null && <span>gastou {priceLabel(v.spent)}</span>}
              {!!v.spent &&
                (launched.has(`visita:${v.id}`) ? (
                  <span className="pvisit-launched">lançado em Finanças</span>
                ) : (
                  <button type="button" className="link-btn" onClick={() => askExpense({ description: place.name, amount: v.spent, date: v.date, cats: isFoodPlace(place.kind) ? ['restaurante', 'lanche', 'alimenta'] : ['passeio', 'lazer'], fallback: isFoodPlace(place.kind) ? 'restaurantes' : 'passeios', from: { type: 'lugar', id: place.id }, linkNote: `visita:${v.id}` })}>
                    Lançar como gasto
                  </button>
                ))}
              {(v.itemIds ?? []).map(nameOf).filter(Boolean).length > 0 && <span>pediu: {(v.itemIds ?? []).map(nameOf).filter(Boolean).join(', ')}</span>}
            </div>
            {v.experience && <p className="m-0 text-sm">{v.experience}</p>}
            {v.note && <small className="text-muted">{v.note}</small>}
            {(v.photos ?? []).length > 0 && (
              <div className="pvisit-photos">
                {(v.photos ?? []).map((ph) => (
                  <Photo key={ph} src={ph} alt="" />
                ))}
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

function VisitForm({ visit, items, onSave, onCancel }: { visit: PlaceVisit | null; items: PlaceItem[]; onSave: (v: PlaceVisit, tried: { id: string; date: string }[]) => void; onCancel: () => void }) {
  const [date, setDate] = useState(visit?.date ?? todayISO())
  const [time, setTime] = useState(visit?.time ?? '')
  const [who, setWho] = useState(visit?.withWhom ?? '')
  const [spent, setSpent] = useState(money(visit?.spent))
  const [ids, setIds] = useState<string[]>(visit?.itemIds ?? [])
  const [photos, setPhotos] = useState<string[]>(visit?.photos ?? [])
  const [experience, setExperience] = useState(visit?.experience ?? '')
  const [note, setNote] = useState(visit?.note ?? '')
  const [rating, setRating] = useState<number | null>(visit?.rating ?? null)
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return setError('Escolha o dia.')
    const s = parsePrice(spent)
    if (s === 'erro') return setError('Escreva o valor só com números, ex.: 85,90')
    const v: PlaceVisit = { id: visit?.id ?? Math.random().toString(36).slice(2, 10), date, time: time || null, withWhom: who.trim() || null, spent: s, itemIds: ids, photos, experience: experience.trim() || null, note: note.trim() || null, rating }
    // o que ela pediu e ainda estava em “quero experimentar” passa para “já experimentei”
    onSave(v, ids.filter((id) => items.find((i) => i.id === id)?.status === 'quero').map((id) => ({ id, date })))
  }
  return (
    <form className="log-form flex flex-col gap-2" onSubmit={submit} aria-label="Visita">
      <div className="grid grid-cols-2 gap-2 tablet:grid-cols-4">
        <TextField label="Dia" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} hint="Opcional" />
        <TextField label="Com quem" value={who} onChange={(e) => setWho(e.target.value)} maxLength={200} />
        <TextField label="Gastei (R$)" inputMode="decimal" value={spent} onChange={(e) => setSpent(e.target.value)} hint="O gasto de verdade" />
      </div>
      {items.length > 0 && (
        <div className="flex flex-col gap-1.5" role="group" aria-label="O que pedi">
          <span className="field-label">O que pedi ou consumi</span>
          <div className="flex flex-wrap gap-1.5">
            {items.map((i) => (
              <button key={i.id} type="button" className="chip" aria-pressed={ids.includes(i.id)} onClick={() => setIds(ids.includes(i.id) ? ids.filter((x) => x !== i.id) : [...ids, i.id])}>
                {i.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <TextArea label="Como foi a experiência" value={experience} onChange={(e) => setExperience(e.target.value)} maxLength={2000} rows={2} />
      <TextField label="Observações" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} hint="Opcional" />
      <PhotoField label="Fotos da visita" value={photos} onChange={setPhotos} folder="visitas" max={12} />
      <div className="flex items-center gap-2">
        <span className="field-label">Nota desta visita</span>
        <StarInput value={rating} onChange={setRating} label="Nota desta visita" />
      </div>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button size="sm" type="submit">
          Salvar visita
        </Button>
      </div>
    </form>
  )
}

/** Avaliação geral: a nota pelas experiências e as notas de cada visita (a avaliação escrita fica embaixo). */
export function PlaceScoreBox({ place }: { place: Place }) {
  const s = placeScore(place)
  const rated = [...(place.visits ?? [])].filter((v) => v.rating).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="pscore">
      <div className="pscore-main">
        <b className="pscore-n">{s.score ? s.score.toLocaleString('pt-BR') : '—'}</b>
        <span className="flex flex-col">
          {s.score ? <Stars value={s.score} /> : null}
          <small className="text-muted">{s.count ? `média de ${s.count} ${s.count === 1 ? 'visita' : 'visitas'} com nota` : s.score ? 'a nota que você deu' : 'dê nota às visitas para ver a média'}</small>
        </span>
      </div>
      {rated.length > 0 && (
        <ul className="pscore-list" aria-label="Notas das visitas">
          {rated.map((v) => (
            <li key={v.id}>
              <span>{shortDate(v.date)}</span>
              <Stars value={v.rating} />
              {v.experience && <small className="truncate text-muted">{v.experience}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
