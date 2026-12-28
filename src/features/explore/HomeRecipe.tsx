import { useNavigate } from '@tanstack/react-router'
import { ChefHat } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useInsert } from '@/data/hooks'
import type { Place, PlaceItem } from '@/domain/entities'

const RELATION = 'quero fazer em casa'
/** Provei → “Quero fazer em casa” (28/12): cria a receita com o nome e a foto, ligada ao que ela provou. Com a receita criada, o botão abre. */
export function HomeRecipeButton({ item, place }: { item: PlaceItem; place: Place | null }) {
  const links = useCollection('entity_links').data ?? []
  const foods = useCollection('food_items').data ?? []
  const insert = useInsert('food_items')
  const link = useInsert('entity_links')
  const navigate = useNavigate()
  const go = (id: string) => void navigate({ to: '/corpo/alimentacao/receitas' as never, search: { item: id } as never })
  const made = links.find((l) => !l.deletedAt && l.fromType === 'receita' && l.toType === 'item' && l.toId === item.id && foods.some((f) => f.id === l.fromId && !f.deletedAt))
  const create = () => {
    const id = insert.mutate({ kind: 'preparo', name: item.name.slice(0, 200), photo: item.photo ?? item.photos[0] ?? null, description: item.description ?? null, notes: `Provei${place ? ` em ${place.name}` : ''} e quero fazer em casa.`, position: Date.now() } as never)
    link.mutate({ fromType: 'receita', fromId: id, toType: 'item', toId: item.id, relation: RELATION, note: null })
    go(id)
  }
  return (
    <Button size="sm" variant="secondary" onClick={() => (made ? go(made.fromId) : create())}>
      <ChefHat aria-hidden /> {made ? 'Abrir a receita' : 'Quero fazer em casa'}
    </Button>
  )
}
