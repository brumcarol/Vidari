import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { FoodItem } from '@/domain/entities'
import { isProduct, isHomemade, madeWith, prepCategory, recipeRole, recipeTypeOf } from '@/domain/food'
import { FoodItemDialog } from './parts'
import { RecipeCard } from './Recipes'
import { RecipeCover } from './Shapes'
import type { Food } from './useFood'

/** O que dá para fazer com ele: os preparos (e no que cada um vira) e as receitas completas, também as que passam por um preparo. */
export function MadeWith({ food, it, onOpen }: { food: Food; it: FoodItem; onOpen: (id: string) => void }) {
  const [add, setAdd] = useState<'preparo' | 'receita' | null>(null)
  const made = madeWith(it.id, food.items)
  // “como preparar” é só o que é feito dele (o frango xadrez, do frango); do sal, do leite e da cebola, é onde entram
  const roles = food.catIdsOf(it).map((c) => food.catOf(c)?.role).filter((r) => r && r !== 'tempero')
  const own = (r: FoodItem) => !isProduct(it) || !roles.length ? false : roles.includes(recipeRole(r) ?? '')
  const prep = made.prep.filter((p) => own(p.it))
  const full = [...made.prep.filter((p) => !own(p.it)).map((p) => ({ it: p.it, via: null as FoodItem | null })), ...made.full]
  if (!isProduct(it) && !full.length) return null
  return (
    <section className="fd-sec mw" aria-label={`Receitas com ${it.name}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3>Receitas com {it.name}</h3>
        <span className="flex flex-wrap gap-2">
          {isProduct(it) && roles.length > 0 && (
            <Button size="sm" onClick={() => setAdd('preparo')}>
              <Plus aria-hidden /> Nova receita
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setAdd('receita')}>
            <Plus aria-hidden /> {roles.length > 0 ? 'Prato principal' : 'Receita'}
          </Button>
        </span>
      </div>
      {prep.length > 0 && (
        <>
          <h4>Como preparar</h4>
          <ul className="mw-prep" aria-label="Como preparar">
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
          <h4>Onde entra</h4>
          <div className="rc-grid is-pick">
            {full.map(({ it: r, via }) => (
              <RecipeCard key={r.id} food={food} it={r} onClick={() => onOpen(r.id)} note={via ? `com ${via.name}` : undefined} />
            ))}
          </div>
        </>
      )}
      {!prep.length && !full.length && <p className="m-0 text-sm text-muted">{roles.length ? 'Cadastre as receitas (desfiado, xadrez, grelhado…). Elas aparecem aqui e no Montar prato.' : 'As receitas em que ele entrar aparecem aqui.'}</p>}
      <FoodItemDialog food={food} open={!!add} onClose={() => setAdd(null)} preset={{ kind: 'preparo', category: add === 'preparo' ? prepCategory(food.catOf(it.category)?.role, it.marketCat) : roles.length ? 'receitas:principal' : 'receitas', ingredients: [isProduct(it) ? { id: it.id, unit: it.unit } : { id: it.id, qty: isHomemade(it) ? null : it.servings || 2, unit: isHomemade(it) ? (it.unit ?? null) : 'porções' }] as FoodItem['ingredients'] }} />
    </section>
  )
}
