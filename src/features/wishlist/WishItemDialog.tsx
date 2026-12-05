import { useEffect } from 'react'
import { useOpenItem } from '../item/useOpenItem'

/** Abrir um item da Wishlist (na Casa, nos Hobbies e na página Wishlist) leva para a página completa dele. */
export function WishItemDialog({ itemId, onClose }: { itemId: string | null; onClose: () => void }) {
  const open = useOpenItem()
  useEffect(() => {
    if (!itemId) return
    open('desejo', itemId)
    onClose()
  }, [itemId]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
