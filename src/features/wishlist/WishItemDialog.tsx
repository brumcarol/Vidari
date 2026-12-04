import { useState } from 'react'
import { ExternalLink, Pencil } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { Button, Dialog } from '@/design-system/components'
import { useCollection, useRemove, useUpdate } from '@/data/hooks'
import { PRIORITY_LABELS, WISH_STATUS_LABELS, WISH_STATUSES, type WishlistItem } from '@/domain/entities'
import { roomLabel } from '@/domain/house'
import { wishGroupOf } from '@/domain/wishlist'
import { priceLabel, WishDialog } from '../house/WishDialog'

/**
 * A mini página flutuante de um item da Wishlist (a mesma na Casa, nos Hobbies e na página Wishlist):
 * status em chips, preço e loja, link, de onde ele é, observações; editar e excluir.
 */
export function WishItemDialog({ itemId, onClose }: { itemId: string | null; onClose: () => void }) {
  const items = useCollection('wishlist_items').data ?? []
  const item = items.find((w) => w.id === itemId) ?? null
  const [editing, setEditing] = useState(false)
  return (
    <>
      <Dialog open={!!item && !editing} onOpenChange={(o) => !o && onClose()} title={item?.title ?? ''} eyebrow="Wishlist">
        {item && <Body item={item} onEdit={() => setEditing(true)} onClose={onClose} />}
      </Dialog>
      <WishDialog
        item={editing ? item : null}
        creating={false}
        onOpenChange={(o) => {
          if (!o) setEditing(false)
        }}
      />
    </>
  )
}

function Body({ item, onEdit, onClose }: { item: WishlistItem; onEdit: () => void; onClose: () => void }) {
  const update = useUpdate('wishlist_items')
  const remove = useRemove('wishlist_items')
  const hobbies = useCollection('hobbies').data ?? []
  const rooms = useCollection('house_rooms').data ?? []
  const navigate = useNavigate()
  const g = wishGroupOf(item.area, hobbies)
  const room = item.roomId ? rooms.find((r) => r.id === item.roomId) : null
  const where = [priceLabel(item.price), item.store].filter(Boolean).join(' · ')
  const goTo = () => {
    onClose()
    if (g.kind === 'casa') void navigate({ to: '/casa' })
    else if (g.hobbyId) void navigate({ to: '/hobbies', search: { h: g.hobbyId } })
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Status">
        {WISH_STATUSES.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={item.status === s} className="chip" onClick={() => update.mutate({ id: item.id, patch: { status: s } })}>
            {WISH_STATUS_LABELS[s]}
          </button>
        ))}
      </div>
      <dl className="wish-facts">
        <div>
          <dt>Preço · loja</dt>
          <dd>{where || <span className="text-muted">—</span>}</dd>
        </div>
        <div>
          <dt>Ligado a</dt>
          <dd>
            {g.kind === 'outro' ? (
              'Outros'
            ) : (
              <button type="button" className="link-chip-btn" onClick={goTo}>
                {g.kind === 'casa' ? `Casa${room ? ` · ${roomLabel(room)}` : ''}` : `Hobby: ${g.label}`} ›
              </button>
            )}
          </dd>
        </div>
        {item.priority && (
          <div>
            <dt>Prioridade</dt>
            <dd>{PRIORITY_LABELS[item.priority]}</dd>
          </div>
        )}
        {item.url && (
          <div>
            <dt>Link</dt>
            <dd>
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand">
                {item.store || 'abrir o link'} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            </dd>
          </div>
        )}
      </dl>
      {item.notes && <p className="m-0 whitespace-pre-line text-sm">{item.notes}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="ghost"
          className="mr-auto"
          onClick={() => {
            remove.mutate(item, 'Desejo excluído')
            onClose()
          }}
        >
          Excluir
        </Button>
        <Button variant="secondary" onClick={onEdit}>
          <Pencil /> Editar
        </Button>
      </div>
    </div>
  )
}
