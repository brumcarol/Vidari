import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { FoodItem } from '@/domain/entities'
import { isProduct, madeWith, prepCategory, recipeTypeOf } from '@/domain/food'
import { FoodItemDialog } from './parts'
import { RecipeCard } from './Recipes'
import { RecipeCover } from './Shapes'
import type { Food } from './useFood'

/** O que dá para fazer com ele: os preparos (e no que cada um vira) e as receitas completas, também as que passam por um preparo. */
export function MadeWith({ food, it, onOpen }: { food: Food; it: FoodItem; onOpen: (id: string) => void }) {
  const [add, setAdd] = useState<'preparo' | 'receita' | null>(null)
  const { prep, full } = madeWith(it.id, food.items)
  if (!isProduct(it) && !prep.length && !full.length) return null
  return (
    <section className="fd-sec mw" aria-label={`Receitas com ${it.name}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3>Receitas com {it.name}</h3>
        <span className="flex flex-wrap gap-2">
          {isProduct(it) && (
            <Button size="sm" onClick={() => setAdd('preparo')}>
              <Plus aria-hidden /> Jeito de preparar
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setAdd('receita')}>
            <Plus aria-hidden /> Nova receita
          </Button>
        </span>
      </div>
      {prep.length > 0 && (
        <>
          <h4>Jeitos de preparar</h4>
          <ul className="mw-prep" aria-label="Jeitos de preparar">
            {prep.map(({ it: p, into }) => (
              <li key={p.id}>
                <button type="button" className="mw-open" onClick={() => onOpen(p.id)}>
                  <RecipeCover food={food} it={p} className="is-sm" />
                  <span>
                    <b>{p.name}</b>
                    <small>{into.length ? 'dele você faz' : (recipeTypeOf(p)?.label ?? 'Receita')}</small>
                  </span>
                </button>
                {into.length > 0 && (
                  <span className="mw-into">
                    {into.map((r) => (
                      <button key={r.id} type="button" onClick={() => onOpen(r.id)}>
                        {r.name}
                      </button>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {full.length > 0 && (
        <>
          <h4>Receitas completas</h4>
          <div className="rc-grid is-pick">
            {full.map(({ it: r, via }) => (
              <RecipeCard key={r.id} food={food} it={r} onClick={() => onOpen(r.id)} note={via ? `com ${via.name}` : undefined} />
            ))}
          </div>
        </>
      )}
      {!prep.length && !full.length && <p className="m-0 text-sm text-muted">{isProduct(it) ? 'Cadastre os jeitos de preparar (em cubos, desfiado, grelhado…). Eles aparecem aqui e no Montar prato.' : 'Nenhuma receita usa este item ainda.'}</p>}
      <FoodItemDialog food={food} open={!!add} onClose={() => setAdd(null)} preset={{ kind: 'preparo', category: add === 'preparo' ? prepCategory(food.catOf(it.category)?.role, it.marketCat) : 'receitas:principal', ingredients: [isProduct(it) ? { id: it.id, unit: it.unit } : { id: it.id, qty: it.servings || 2, unit: 'porções' }] as FoodItem['ingredients'] }} />
    </section>
  )
}
