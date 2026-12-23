import { useRef, useState } from 'react'
import { Button, Checkbox, Dialog, Segmented, SelectField, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { PLACE_ITEM_KIND_LABELS, PLACE_ITEM_KINDS, PLACE_ITEM_STATUS_LABELS, PLACE_ITEM_STATUSES, type PlaceItemKind, YES_MAYBE_NO, YES_MAYBE_NO_LABELS, type PlaceItem, type PlaceItemStatus, type YesMaybeNo } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { itemKindOf } from '@/domain/places'
import { parsePrice } from '../house/WishDialog'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { StarInput } from '../watch/parts'
import { PhotoField } from './PhotoField'

export type PlaceItemDraft = { placeId: string | null; status?: PlaceItemStatus; kind?: PlaceItemKind }

/** As categorias de sempre do cardápio (ela pode escrever outra). */
export const ITEM_CATEGORIES = ['Prato', 'Entrada', 'Bebida', 'Sobremesa', 'Lanche', 'Café', 'Produto']

/**
 * Um item do cardápio (prato, bebida, sobremesa…) ou um produto, com a avaliação dele.
 * O preço do cardápio é só estimativa; o que ela pagou de verdade vai em “Paguei”.
 */
export function PlaceItemDialog({ item, draft, onOpenChange, tried, food, onCreated }: { item: PlaceItem | null; draft: PlaceItemDraft | null; onOpenChange: (o: boolean) => void; /** quem abriu a janela quer usar o item novo (ex.: a visita) */ onCreated?: (id: string, price: number | null, rating: number | null) => void; /** “Virar avaliação”: abre o mesmo item já como experimentado */ tried?: boolean; /** o lugar é de comer (para o tipo padrão) */ food?: boolean }) {
  const open = !!item || !!draft
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={item ? (tried ? `Avaliar: ${item.name}` : item.name) : draft?.placeId ? 'Novo item do lugar' : 'Novo item ou produto'} eyebrow="Explorar">
      {open && <Form key={(item?.id ?? 'novo') + (tried ? ':avaliar' : '')} item={item} draft={draft} tried={!!tried} food={!!food} onCreated={onCreated} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

const money = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
const yn = (v: string) => (v ? (v as YesMaybeNo) : null)

function Form({ item, draft, onDone, tried: startTried, food, onCreated }: { onCreated?: (id: string, price: number | null, rating: number | null) => void; item: PlaceItem | null; draft: PlaceItemDraft | null; onDone: () => void; tried: boolean; food: boolean }) {
  const places = useCollection('places').data ?? []
  const all = useCollection('place_items').data ?? []
  const insert = useInsert('place_items')
  const update = useUpdate('place_items')
  const remove = useRemove('place_items')
  const original = [item?.photo, ...(item?.photos ?? [])].filter((x): x is string => !!x)
  const flow = useCreateFlow(onCreated ? undefined : 'item')
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(item?.name ?? '')
  const [placeId, setPlaceId] = useState(item?.placeId ?? draft?.placeId ?? '')
  const [category, setCategory] = useState(item?.category ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [photos, setPhotos] = useState<string[]>(original)
  const [price, setPrice] = useState(money(item?.price))
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [status, setStatus] = useState<PlaceItemStatus>(startTried ? 'experimentei' : (item?.status ?? draft?.status ?? 'quero'))
  const [kind, setKind] = useState<PlaceItemKind>(item ? itemKindOf(item, food) : (draft?.kind ?? (draft?.placeId ? (food ? 'comida' : 'produto') : 'produto')))
  const [url, setUrl] = useState(item?.url ?? '')
  const [triedOn, setTriedOn] = useState(item?.triedOn ?? '')
  const [paid, setPaid] = useState(money(item?.pricePaid))
  const [rating, setRating] = useState<number | null>(item?.rating ?? null)
  const [comments, setComments] = useState(item?.comments ?? '')
  const [pros, setPros] = useState(item?.pros ?? '')
  const [cons, setCons] = useState(item?.cons ?? '')
  const [buyAgain, setBuyAgain] = useState<string>(item?.buyAgain ?? '')
  const [recommend, setRecommend] = useState<string>(item?.recommend ?? '')
  const [plan, setPlan] = useState(!!item?.plannedFor)
  const [month, setMonth] = useState(item?.plannedFor?.slice(0, 7) ?? todayISO().slice(0, 7))
  const [error, setError] = useState<string | null>(null)
  const cats = [...new Set([...ITEM_CATEGORIES, ...all.map((i) => i.category).filter((c): c is string => !!c)])]
  const tried = status === 'experimentei'

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome ao item.')
    const p = parsePrice(price)
    const pp = parsePrice(paid)
    if (p === 'erro' || pp === 'erro') return setError('Escreva o valor só com números, ex.: 32,50')
    const link = url.trim()
    if (link && !/^https?:\/\//i.test(link)) return setError('O link precisa começar com http:// ou https://')
    if (plan && !tried && !/^\d{4}-\d{2}$/.test(month)) return setError('Escolha o mês em que quer comprar.')
    const data = {
      name: n,
      // “Planejar compra”: só os itens que ela marca entram como previsto em Finanças
      plannedFor: plan && !tried ? `${month}-01` : null,
      kind,
      url: link || null,
      placeId: placeId || null,
      category: category.trim() || null,
      description: description.trim() || null,
      photo: photos[0] ?? null,
      photos: photos.slice(1),
      price: p,
      notes: notes.trim() || null,
      status,
      // a avaliação só vale para o que ela experimentou (o resto fica guardado, sem aparecer)
      triedOn: tried ? triedOn || todayISO() : item?.triedOn ?? null,
      pricePaid: tried ? pp : item?.pricePaid ?? null,
      rating: tried ? rating : item?.rating ?? null,
      comments: tried ? comments.trim() || null : item?.comments ?? null,
      pros: tried ? pros.trim() || null : item?.pros ?? null,
      cons: tried ? cons.trim() || null : item?.cons ?? null,
      buyAgain: tried ? yn(buyAgain) : item?.buyAgain ?? null,
      recommend: tried ? yn(recommend) : item?.recommend ?? null,
    }
    for (const r of original) if (!photos.includes(r)) void deletePhoto(r)
    if (item) update.mutate({ id: item.id, patch: data })
    else {
      const id = insert.mutate({ ...data, favorite: false, position: Date.now() })
      onCreated?.(id, data.pricePaid ?? data.price ?? null, data.rating)
      return flow.after(id, onDone, 'Item criado')
    }
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus={!item} required placeholder="ex.: Torta de limão" />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Lugar" value={placeId} onChange={(e) => setPlaceId(e.target.value)} options={[{ value: '', label: 'Nenhum (produto)' }, ...places.map((pl) => ({ value: pl.id, label: pl.name }))]} />
        <TextField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={60} list="place-item-cats" placeholder="ex.: Sobremesa" />
      </div>
      <datalist id="place-item-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
      <Segmented label="Tipo" value={kind} onChange={setKind} options={PLACE_ITEM_KINDS.map((k) => ({ value: k, label: PLACE_ITEM_KIND_LABELS[k].one }))} />
      <Segmented label="Status" value={status} onChange={setStatus} options={PLACE_ITEM_STATUSES.map((s) => ({ value: s, label: PLACE_ITEM_STATUS_LABELS[s] }))} />
      <TextField label="Preço no cardápio (R$)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} hint="Opcional. É só uma estimativa: não conta como gasto." />
      {!tried && (
        <div className="pitem-plan">
          <div className="flex items-center gap-2">
            <Checkbox checked={plan} onChange={setPlan} label="Planejar compra" />
            <span className="text-sm">Planejar compra</span>
            <span className="text-xs text-muted">entra como previsto em Finanças</span>
          </div>
          {plan && <TextField label="Quero comprar em" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />}
        </div>
      )}
      <TextField label="Link (opcional)" type="url" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} placeholder="https://" />
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={2} />
      <PhotoField label="Fotos" value={photos} onChange={setPhotos} folder="cardapio" onUploaded={(r) => uploaded.current.push(r)} />
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={2} placeholder="ex.: pedir sem cebola" />

      {tried && (
        <fieldset className="place-item-review">
          <legend>Minha avaliação</legend>
          <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
            <TextField label="Quando experimentei" type="date" value={triedOn} onChange={(e) => setTriedOn(e.target.value)} />
            <TextField label="Paguei (R$)" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} hint="O preço no dia" />
          </div>
          <div className="flex items-center gap-2">
            <span className="field-label">Nota</span>
            <StarInput value={rating} onChange={setRating} label={`Nota de ${name || 'item'}`} />
          </div>
          <TextArea label="Comentários" value={comments} onChange={(e) => setComments(e.target.value)} maxLength={4000} rows={2} />
          <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
            <TextArea label="Pontos positivos" value={pros} onChange={(e) => setPros(e.target.value)} maxLength={2000} rows={2} />
            <TextArea label="Pontos negativos" value={cons} onChange={(e) => setCons(e.target.value)} maxLength={2000} rows={2} />
          </div>
          <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
            <Segmented label="Pediria ou compraria de novo?" value={buyAgain} onChange={setBuyAgain} options={[{ value: '', label: '—' }, ...YES_MAYBE_NO.map((v) => ({ value: v, label: YES_MAYBE_NO_LABELS[v] }))]} />
            <Segmented label="Recomendaria?" value={recommend} onChange={setRecommend} options={[{ value: '', label: '—' }, ...YES_MAYBE_NO.map((v) => ({ value: v, label: YES_MAYBE_NO_LABELS[v] }))]} />
          </div>
        </fieldset>
      )}

      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {item && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              remove.mutate(item, 'Item excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        {!item && !onCreated && <FlowAnother flow={flow} />}
        <Button
          variant="secondary"
          onClick={() => {
            for (const r of uploaded.current) void deletePhoto(r)
            onDone()
          }}
        >
          Cancelar
        </Button>
        {!item && <AndOpenButton flow={flow} />}
        <Button type="submit">{item ? 'Salvar' : 'Criar'}</Button>
      </div>
    </form>
  )
}
