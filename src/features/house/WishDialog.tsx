import { useWishStock } from '../wishlist/useWishStock'
import { useRef, useState } from 'react'
import { Gift } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { PRIORITY_LABELS, TASK_PRIORITIES, WISH_STATUS_LABELS, WISH_STATUSES, type HouseRoom, type TaskPriority, type WishlistItem, type WishStatus } from '@/domain/entities'
import { roomLabel } from '@/domain/house'
import { hobbyWishArea } from '@/domain/hobbies'
import { wishAreaOfCat, wishCatIdOf, wishGroupOf } from '@/domain/wishlist'
import { deletePhoto } from '@/data/media'
import { Photo, PhotoField } from '../explore/PhotoField'
import { FavStar } from '../common/FavStar'
import { useWishCats } from '../wishlist/useWishCats'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'

/**
 * Criar ou editar um desejo da Wishlist. A mesma Wishlist aparece na Casa (área "casa"), nos Hobbies ("h:<id>")
 * e na página Wishlist; `area` é a área de um desejo novo.
 */
export function WishDialog({ item, creating, area = 'casa', roomId, onOpenChange }: { item: WishlistItem | null; creating: boolean; area?: string | null; rooms?: HouseRoom[]; /** cômodo já escolhido no novo desejo */ roomId?: string | null; onOpenChange: (o: boolean) => void }) {
  const open = !!item || creating
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={item ? `Editar: ${item.title}` : area === 'casa' ? 'Novo desejo da casa' : 'Novo desejo'} eyebrow="Wishlist">
      {open && <Form key={item?.id ?? 'novo'} item={item} area={area} roomId={roomId} onDone={() => onOpenChange(false)} />}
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

function Form({ item, area: newArea, roomId: newRoom, onDone }: { item: WishlistItem | null; area: string | null; roomId?: string | null; onDone: () => void }) {
  const flow = useCreateFlow('desejo')
  const rooms = useCollection('house_rooms').data ?? []
  const hobbies = useCollection('hobbies').data ?? []
  const { cats } = useWishCats()
  const toStock = useWishStock()
  const [area, setArea] = useState(item ? (item.area ?? '') : (newArea ?? ''))
  const insert = useInsert('wishlist_items')
  const update = useUpdate('wishlist_items')
  const remove = useRemove('wishlist_items')
  const [title, setTitle] = useState(item?.title ?? '')
  const [roomId, setRoomId] = useState(item ? (item.roomId ?? '') : (newRoom ?? ''))
  const [priority, setPriority] = useState<string>(item?.priority ?? '')
  const [status, setStatus] = useState<WishStatus>(item?.status ?? 'quero')
  const [price, setPrice] = useState(item?.price != null ? String(item.price).replace('.', ',') : '')
  const [url, setUrl] = useState(item?.url ?? '')
  const [store, setStore] = useState(item?.store ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [image, setImage] = useState(item?.image ?? '')
  const [favorite, setFavorite] = useState(!!item?.favorite)
  const [arrives, setArrives] = useState(item?.arrivesOn ?? '')
  const [month, setMonth] = useState(item?.plannedFor?.slice(0, 7) ?? '')
  const [error, setError] = useState<string | null>(null)
  const uploaded = useRef<string[]>([])
  const color = cats.find((c) => c.id === wishCatIdOf(wishGroupOf(area || null, hobbies, cats)))?.color ?? 'var(--v-brand)'

  const close = (saved: boolean) => {
    for (const r of uploaded.current) if (!saved || r !== image) void deletePhoto(r)
    onDone()
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome ao desejo.')
    const p = parsePrice(price)
    if (p === 'erro') return setError('O preço precisa ser um número, ex.: 59,90.')
    const link = url.trim()
    if (link && !/^https?:\/\//i.test(link)) return setError('O link precisa começar com http:// ou https://')
    const img = image.trim()
    if (img && !/^(https?:\/\/|midia:|data:image\/)/i.test(img)) return setError('O link da foto precisa começar com http:// ou https://')
    const data = { title: t, area: area || null, roomId: area === 'casa' ? roomId || null : null, priority: (priority || null) as TaskPriority | null, status, arrivesOn: status === 'caminho' ? arrives || null : null, price: p, url: link || null, store: store.trim() || null, notes: notes.trim() || null, image: img || null, favorite, plannedFor: /^\d{4}-\d{2}$/.test(month) ? `${month}-01` : null }
    if (item) {
      update.mutate({ id: item.id, patch: data })
      if (status === 'comprado' && item.status !== 'comprado') toStock({ ...item, ...data })
    }
    else return flow.after(insert.mutate({ ...data, position: Date.now() }), () => close(true), 'Desejo criado')
    close(true)
  }

  return (
    <form onSubmit={submit} className="wish-form flex flex-col gap-3" style={{ '--c': color } as React.CSSProperties}>
      <div className="wish-form-top">
        <div className="wish-form-photo">{image ? <Photo src={image} alt="Foto do desejo" /> : <Gift aria-hidden />}</div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <TextField label="O que você quer" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} autoFocus={!item} required />
          <div className="flex items-center gap-2">
            <FavStar on={favorite} label="este desejo" onChange={setFavorite} />
            <span className="text-xs text-muted">{favorite ? 'Favorito' : 'Tocar no coração para favoritar'}</span>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
        <PhotoField
          label="Foto"
          value={image && image.startsWith('midia:') ? [image] : []}
          max={1}
          folder="wishlist"
          onChange={(v) => setImage(v[0] ?? '')}
          onUploaded={(r) => uploaded.current.push(r)}
        />
        <TextField label="Ou o link da foto" type="url" value={image.startsWith('midia:') || image.startsWith('data:') ? '' : image} onChange={(e) => setImage(e.target.value)} placeholder="https://" maxLength={2000} hint="Opcional" />
      </div>
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-3">
        <TextField label="Valor (R$)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} hint="Opcional" />
        <TextField label="Loja" value={store} onChange={(e) => setStore(e.target.value)} maxLength={120} hint="Opcional" />
        <SelectField label="Status" value={status} onChange={(e) => setStatus(e.target.value as WishStatus)} options={WISH_STATUSES.map((k) => ({ value: k, label: WISH_STATUS_LABELS[k] }))} />
        {status === 'caminho' && <TextField label="Chega até" type="date" value={arrives} onChange={(e) => setArrives(e.target.value)} />}
      </div>
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-[2fr_1fr]">
        <TextField label="Link de onde comprar" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" maxLength={2000} />
        <TextField label="Quero comprar em" type="month" value={month} onChange={(e) => setMonth(e.target.value)} hint="Opcional: aparece como previsto em Finanças" />
      </div>
      <div className="grid grid-cols-1 gap-3 tablet:grid-cols-3">
        <SelectField
          label="Categoria"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          options={[
            ...cats.filter((c) => c.id !== 'hobby' && c.id !== 'outro').map((c) => ({ value: wishAreaOfCat(c.id) ?? '', label: c.name })),
            ...hobbies.map((h) => ({ value: hobbyWishArea(h.id), label: `Hobby: ${h.name}` })),
            { value: '', label: cats.find((c) => c.id === 'outro')?.name ?? 'Outros' },
          ]}
        />
        {area === 'casa' && <SelectField label="Cômodo" value={roomId} onChange={(e) => setRoomId(e.target.value)} options={[{ value: '', label: 'Sem cômodo' }, ...rooms.map((r) => ({ value: r.id, label: roomLabel(r) }))]} />}
        <SelectField label="Prioridade" value={priority} onChange={(e) => setPriority(e.target.value)} options={[{ value: '', label: 'Sem prioridade' }, ...TASK_PRIORITIES.map((k) => ({ value: k, label: PRIORITY_LABELS[k] }))]} />
      </div>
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
              close(false)
            }}
          >
            Excluir
          </Button>
        )}
        {!item && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={() => close(false)}>
          Cancelar
        </Button>
        {!item && <AndOpenButton flow={flow} />}
        <Button type="submit">{item ? 'Salvar' : 'Criar desejo'}</Button>
      </div>
    </form>
  )
}
