import { useId } from 'react'
import type { FoodItem } from '@/domain/entities'
import { foodEmoji, isRecipe, recipeTypeOf } from '@/domain/food'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { Vessel, type VesselShape } from '../common/Shelf'
import { catInfo } from './parts'
import type { Food } from './useFood'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** O desenho de uma comida pelo nome dela (ou pela categoria do Mercado). */
export function symbolOf(food: Food, it: Pick<FoodItem, 'name' | 'marketCat'>) {
  return foodEmoji(it.name, food.marketCatOf(it.marketCat)?.emoji ?? '🍽️')
}

/** O prato: a foto dela dentro de um prato branco; sem foto, o desenho da comida. */
export function Dish({ food, it, className }: { food: Food; it?: FoodItem | null; className?: string }) {
  return (
    <span className={cn('dish', className)} aria-hidden>
      {it?.photo ? <Photo src={it.photo} alt="" className="dish-img" fallback={<i>{symbolOf(food, it)}</i>} /> : <i>{it ? symbolOf(food, it) : ''}</i>}
    </span>
  )
}

/** A capa de uma receita: a foto inteira ou o prato sobre a cor do tipo. */
export function RecipeCover({ food, it, className }: { food: Food; it: FoodItem; className?: string }) {
  const c = isRecipe(it) ? (recipeTypeOf(it)?.color ?? '#8a4a36') : catInfo(food, it).color
  return (
    <span className={cn('rc-cover', className)} style={{ '--c': c } as React.CSSProperties}>
      {it.photo ? <Photo src={it.photo} alt="" className="rc-cover-img" fallback={<Dish food={food} it={{ ...it, photo: null }} />} /> : <Dish food={food} it={it} />}
    </span>
  )
}

/* ─────────────── as formas da prateleira (prévia aprovada em 23/12) ─────────────── */

type Shape = 'ovos' | 'leite' | 'queijo' | 'verdura' | 'cesta' | 'jarra' | 'saco' | 'frasco' | 'lata' | 'pote'
const SHAPES: [RegExp, Shape][] = [
  [/\bovos?\b/, 'ovos'],
  [/leite condensado|leite em po|creme de leite|milho em|atum|sardinha|molho de tomate|extrato|ervilha|lata/, 'lata'],
  [/suco|agua|cha gelado|refrigerante|vitamina/, 'jarra'],
  [/leite|iogurte|bebida/, 'leite'],
  [/queijo|mucarela|mussarela|parmesao|ricota/, 'queijo'],
  [/azeite|oleo|vinagre|shoyu|ketchup|mostarda|detergente|amaciante|desinfetante|alvejante|sabonete liquido|shampoo|limpador|alcool|sabao liquido/, 'frasco'],
  [/arroz|farinha|acucar|pao|feijao|sal\b|racao|areia|sabao em po|macarrao|espaguete|batata palha|amido|fuba/, 'saco'],
  [/maca\b|laranja|banana|limao|tomate|cebola|batata|manga|mamao|pera|uva|morango|abacate|cenoura|beterraba|kiwi|pessego|tangerina|aipim|abobora|\balho/, 'cesta'],
  [/brocolis|alface|couve|espinafre|rucula|salsinha|cebolinha|coentro|repolho|agriao|abobrinha|pepino/, 'verdura'],
]
const BY_CAT: Record<string, Shape> = { frutas: 'cesta', verduras: 'verdura', laticinios: 'leite', frios: 'queijo', bebidas: 'jarra', limpeza: 'frasco', banheiro: 'frasco', lavanderia: 'frasco', gatos: 'saco', padaria: 'saco' }
const TINTS: [RegExp, string][] = [
  [/laranja|cenoura|abobora|manga|mamao/, '#ef9a4a'], [/maca|tomate|morango|pimenta|molho/, '#c94a5e'], [/banana|limao|milho|queijo|abacaxi/, '#e2b84a'], [/uva|beterraba|cebola roxa/, '#7d4a86'], [/abacate|pera|kiwi|alface|couve/, '#6a9a56'], [/batata|cebola|aipim|alho/, '#c9a27a'],
  [/feijao|carne/, '#8a4a3a'], [/cafe|cacau|chocolate/, '#6b4433'], [/aveia|farinha|granola|acucar mascavo|castanha|amendoim/, '#c9a27a'], [/leite|iogurte|agua/, '#7fa6cc'],
]
const POOL = ['#3f6b9e', '#a8446c', '#2f7a55', '#8a5140', '#2b6f7a', '#6b4c9a']
const O = '#cfc5de'

/** Na prateleira: as embalagens têm o desenho da prévia de 27/12, cheio até onde tem; ovos, frutas, verduras e queijo continuam com o desenho deles. */
const VESSEL: Partial<Record<Shape, VesselShape>> = { leite: 'caixa', saco: 'saco', frasco: 'frasco', lata: 'pote', pote: 'pote', jarra: 'frasco' }
const VESSEL_BY_NAME: [RegExp, VesselShape][] = [
  [/papel higienico|papel toalha|rolo/, 'rolo'],
  [/detergente|sabonete liquido|limpador|spray|creme de pentear/, 'bomba'],
  [/pasta de dente|creme dental|tira.?manchas|pomada|bisnaga/, 'bisnaga'],
  [/esponja|sabonete|fosforo|pano|macarrao|cereal|biscoito|bolacha|cha\b/, 'caixa'],
]
/** o que falta para o desenho e para a barra: forma, cor e quanto resta (null = sem controle de quantidade) */
export function stockLook(it: FoodItem) {
  const n = plain(it.name)
  const shape = SHAPES.find(([r]) => r.test(n))?.[1] ?? BY_CAT[it.marketCat ?? ''] ?? 'pote'
  const color = TINTS.find(([r]) => r.test(n))?.[1] ?? POOL[[...n].reduce((t, c) => t + c.charCodeAt(0), 0) % POOL.length]!
  const ideal = it.stockIdeal ?? (it.stockMin != null ? it.stockMin * 2 : null)
  const level = it.stock == null ? null : it.stock <= 0 ? 0 : ideal ? Math.max(6, Math.min(100, (it.stock / ideal) * 100)) : 70
  const vessel = VESSEL_BY_NAME.find(([r]) => r.test(n))?.[1] ?? VESSEL[shape]
  return { color, level, pic: vessel ? <Vessel shape={vessel} color={color} level={level ?? 70} /> : <StockShape it={it} /> }
}

/** O produto na prateleira, na forma do que ele é (pote, saco, bandeja de ovos, jarra, caixa…) e cheio até onde tem. */
/** Tem desenho próprio pelo nome? Sem ele, a embalagem genérica dá lugar ao desenho da comida. */
export const hasShape = (name: string) => SHAPES.some(([r]) => r.test(plain(name)))

export function StockShape({ it }: { it: FoodItem }) {
  const uid = useId()
  const n = plain(it.name)
  const shape = SHAPES.find(([r]) => r.test(n))?.[1] ?? BY_CAT[it.marketCat ?? ''] ?? 'pote'
  const color = TINTS.find(([r]) => r.test(n))?.[1] ?? POOL[[...n].reduce((t, c) => t + c.charCodeAt(0), 0) % POOL.length]!
  const ideal = it.stockIdeal ?? (it.stockMin != null ? it.stockMin * 2 : null)
  const pct = (it.stock ?? 0) <= 0 ? 0 : ideal ? Math.max(8, Math.min(100, ((it.stock ?? 0) / ideal) * 100)) : 70
  const eggs = Math.max(0, Math.min(6, Math.ceil(it.stock ?? 0)))
  return (
    <svg viewBox="0 0 80 84" className="st-shape" aria-hidden opacity={pct === 0 ? 0.45 : 1}>
      {shape === 'ovos' ? (
        <>
          <path d="M4 50h72l-5 26q-1 4-5 4H14q-4 0-5-4Z" fill="#a9a3b8" />
          {Array.from({ length: eggs }, (_, i) => (
            <ellipse key={i} cx={14 + (i % 3) * 26} cy={i < 3 ? 36 : 50} rx="10.5" ry="13" fill={i % 2 ? '#e6bd98' : '#f0d2b4'} />
          ))}
          <path d="M4 54q6-9 12 0t12 0 12 0 12 0 12 0 12 0l-5 22q-1 4-5 4H14q-4 0-5-4Z" fill="#bcb6ca" />
        </>
      ) : shape === 'jarra' ? (
        <>
          <path d="M58 28h8q8 0 8 9v14q0 9-10 9h-5" fill="none" stroke={O} strokeWidth="5" />
          <clipPath id={uid}>
            <path d="M14 12h44l-5 58q-1 7-7 7H26q-6 0-7-7Z" />
          </clipPath>
          <path d="M12 10h48l-5 62q-1 8-8 8H25q-7 0-8-8Z" fill="#f4f1f9" stroke={O} strokeWidth="2.5" />
          <rect x="10" y={78 - pct * 0.6} width="54" height="70" fill={color} clipPath={`url(#${uid})`} />
          <path d="M12 10l-6-5h20" fill="none" stroke={O} strokeWidth="3" />
        </>
      ) : shape === 'leite' ? (
        <>
          <path d="M20 26 30 8h22l10 18v50q0 4-4 4H24q-4 0-4-4Z" fill="#fff" stroke={O} strokeWidth="2.5" />
          <path d="M20 26h42M30 8v-5h22v5" stroke="#3f6b9e" strokeWidth="4" fill="none" />
          <path d="M20 48q10-8 21 0t21 0v28q0 4-4 4H24q-4 0-4-4Z" fill="#7fa6cc" />
        </>
      ) : shape === 'saco' ? (
        <>
          <path d="M16 22q24 8 48 0l4 50q0 8-8 8H20q-8 0-8-8Z" fill="#efe6d6" />
          <path d="M20 8q20 7 40 0l4 14q-24 8-48 0Z" fill={color} />
          <circle cx="40" cy="52" r="14" fill={color} />
          <path d="M34 52q6-10 12 0t-12 0" fill="#efe6d6" />
        </>
      ) : shape === 'cesta' ? (
        <>
          {[[24, 34], [42, 28], [58, 36], [34, 42], [50, 43]].slice(0, pct === 0 ? 0 : Math.max(2, Math.ceil(pct / 20))).map(([x, y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r="12" fill={color} />
              <path d={`M${x} ${y! - 11}l3-5`} stroke="#5c9a63" strokeWidth="3" />
            </g>
          ))}
          <path d="M6 46h68l-8 30q-1 4-5 4H19q-4 0-5-4Z" fill="#b98f74" />
          <path d="M9 56h62M12 67h56" stroke="#96694e" strokeWidth="3" />
        </>
      ) : shape === 'queijo' ? (
        <>
          <path d="M8 52 58 24q14 6 14 24v24H8Z" fill="#efc46d" />
          <path d="M8 52h64" stroke="#d8a647" strokeWidth="3" />
          <circle cx="30" cy="64" r="5" fill="#d8a647" />
          <circle cx="52" cy="60" r="6" fill="#d8a647" />
          <circle cx="56" cy="40" r="4" fill="#d8a647" />
        </>
      ) : shape === 'verdura' ? (
        <>
          <path d="M34 50h12l3 28H31Z" fill="#8fc07f" />
          <circle cx="24" cy="38" r="14" fill="#4f9156" />
          <circle cx="56" cy="38" r="14" fill="#4f9156" />
          <circle cx="40" cy="26" r="16" fill="#5c9a63" />
        </>
      ) : shape === 'frasco' ? (
        <>
          <clipPath id={uid}>
            <path d="M22 36q0-8 9-10V16h18v10q9 2 9 10v36q0 6-6 6H28q-6 0-6-6Z" />
          </clipPath>
          <rect x="30" y="3" width="20" height="12" rx="3" fill="#8a78a8" />
          <path d="M21 36q0-9 9-11V15h20v10q9 2 9 11v36q0 8-7 8H28q-7 0-7-8Z" fill="#f4f1f9" stroke={O} strokeWidth="2.5" />
          <rect x="18" y={78 - pct * 0.6} width="44" height="70" fill={color} clipPath={`url(#${uid})`} />
          <rect x="24" y="46" width="32" height="18" rx="3" fill="#fff" opacity=".8" />
        </>
      ) : shape === 'lata' ? (
        <>
          <path d="M16 16v56q0 8 24 8t24-8V16Z" fill={color} />
          <path d="M16 30q24 8 48 0v30q-24 8-48 0Z" fill="#fff" opacity=".85" />
          <circle cx="40" cy="49" r="9" fill={color} />
          <ellipse cx="40" cy="16" rx="24" ry="8" fill="#d6d1e0" stroke="#b3abc4" strokeWidth="2" />
        </>
      ) : (
        <>
          <clipPath id={uid}>
            <path d="M18 20h44v48q0 8-8 8H26q-8 0-8-8Z" />
          </clipPath>
          <rect x="18" y="4" width="44" height="10" rx="4" fill="#8a78a8" />
          <path d="M14 22q0-7 7-7h38q7 0 7 7v46q0 12-12 12H26q-12 0-12-12Z" fill="#f4f1f9" stroke={O} strokeWidth="2.5" />
          <rect x="16" y={78 - pct * 0.56} width="48" height="60" fill={color} clipPath={`url(#${uid})`} />
        </>
      )}
    </svg>
  )
}
