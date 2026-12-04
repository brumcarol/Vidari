import { useState } from 'react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { PRIORITY_LABELS, TASK_PRIORITIES, WISH_STATUS_LABELS, WISH_STATUSES, type HouseRoom, type TaskPriority, type WishlistItem, type WishStatus } from '@/domain/entities'
import { roomLabel } from '@/domain/house'
import { hobbyWishArea } from '@/domain/hobbies'

/**
 * Criar ou editar um desejo da Wishlist. A mesma Wishlist aparece na Casa (área "casa"), nos Hobbies ("h:<id>")
 * e na página Wishlist; `area` é a área de um desejo novo.
 */
export function WishDialog({ item, creating, area = 'casa', onOpenChange }: { item: WishlistItem | null; creating: boolean; area?: string | null; rooms?: HouseRoom[]; onOpenChange: (o: boolean) => void }) {
  const open = !!item || creating
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={item ? `Editar: ${item.title}` : area === 'casa' ? 'Novo desejo da casa' : 'Novo desejo'} eyebrow="Wishlist">
      {open && <Form key={item?.id ?? 'novo'} item={item} area={area} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

/** Aceita "59", "59,90", "1.299,90" e "R$ 59". */
export function parsePrice(s: string): number | null | 'erro' {
  const t = s.replace(/r\$|\s/gi, '')
  if (!t) return null
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 'erro'
}

export const priceLabel = (n: number | null | undefined) => (n == null ? '' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: n % 1 ? 2 : 0 }))

function Form({ item, area: newArea, onDone }: { item: WishlistItem | null; area: string | null; onDone: () => void }) {
  const rooms = useCollection('house_rooms').data ?? []
  const hobbies = useCollection('hobbies').data ?? []
  const [area, setArea] = useState(item ? (item.area ?? '') : (newArea ?? ''))
  const insert = useInsert('wishlist_items')
  const update = useUpdate('wishlist_items')
  const remove = useRemove('wishlist_items')
  const [title, setTitle] = useState(item?.title ?? '')
  const [roomId, setRoomId] = useState(item?.roomId ?? '')
  const [priority, setPriority] = useState<string>(item?.priority ?? '')
  const [status, setStatus] = useState<WishStatus>(item?.status ?? 'quero')
  const [price, setPrice] = useState(item?.price != null ? String(item.price).replace('.', ',') : '')
  const [url, setUrl] = useState(item?.url ?? '')
  const [store, setStore] = useState(item?.store ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome ao desejo.')
    const p = parsePrice(price)
    if (p === 'erro') return setError('O preço precisa ser um número, ex.: 59,90.')
    const link = url.trim()
    if (link && !/^https?:\/\//i.test(link)) return setError('O link precisa começar com http:// ou https://')
    const data = { title: t, area: area || null, roomId: area === 'casa' ? roomId || null : null, priority: (priority || null) as TaskPriority | null, status, price: p, url: link || null, store: store.trim() || null, notes: notes.trim() || null }
    if (item) update.mutate({ id: item.id, patch: data })
    else insert.mutate({ ...data, position: Date.now() })
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="O que você quer" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus={!item} required />
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Ligado a" value={area} onChange={(e) => setArea(e.target.value)} options={[{ value: 'casa', label: 'Casa' }, ...hobbies.map((h) => ({ value: hobbyWishArea(h.id), label: `Hobby: ${h.name}` })), { value: '', label: 'Outros' }]} />
        {area === 'casa' && <SelectField label="Cômodo" value={roomId} onChange={(e) => setRoomId(e.target.value)} options={[{ value: '', label: 'Sem cômodo' }, ...rooms.map((r) => ({ value: r.id, label: roomLabel(r) }))]} />}
      </div>
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <SelectField label="Prioridade" value={priority} onChange={(e) => setPriority(e.target.value)} options={[{ value: '', label: 'Sem prioridade' }, ...TASK_PRIORITIES.map((k) => ({ value: k, label: PRIORITY_LABELS[k] }))]} />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as WishStatus)} options={WISH_STATUSES.map((k) => ({ value: k, label: WISH_STATUS_LABELS[k] }))} />
      </div>
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <TextField label="Preço (R$)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} hint="Opcional" />
        <TextField label="Loja" value={store} onChange={(e) => setStore(e.target.value)} maxLength={120} hint="Opcional" />
      </div>
      <TextField label="Link de onde comprar" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" maxLength={2000} />
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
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
              remove.mutate(item, 'Desejo excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{item ? 'Salvar' : 'Criar desejo'}</Button>
      </div>
    </form>
  )
}
