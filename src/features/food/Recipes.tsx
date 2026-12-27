import { GroupList } from '../catalog/GroupList'
import { useMemo, useState } from 'react'
import { Heart, Plus, Wand2 } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import type { FoodItem, MealSlot } from '@/domain/entities'
import { addDays, canMake, consolidate, convertQty, isRecipe, MEAL_SLOT_LABELS, needsOf, PLAN_SLOTS, recipeTypeOf, RECIPE_GROUPS, RECIPE_TYPES, slotsFor, weekStart } from '@/domain/food'
import { cn } from '@/lib/cn'
import { matchesQuery, deepText } from '@/lib/search'
import { dayMonth, todayISO } from '@/lib/format'
import { CountChips } from '../common/Toolbar'
import { FavFilter } from '../common/FavFilter'
import { useThingViews } from '../common/useThingViews'
import { SearchBox } from '../common/SearchBox'
import { Stars } from '../watch/parts'
import { FoodItemDialog } from './parts'
import { madeLabel, recipeRating } from './recipeUses'
import { RecipeCover } from './Shapes'
import type { Food } from './useFood'

const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const dayLabel = (d: string, today: string) => (d === today ? 'Hoje' : d === addDays(today, 1) ? 'Amanhã' : `${WD[new Date(`${d}T12:00:00`).getDay()]} ${dayMonth(d)}`)
const minutes = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ''}` : `${n} min`)

/** O cartão de uma receita: a foto, o tipo, a nota e quantas vezes fez. */
export function RecipeCard({ food, it, onClick, on, note }: { food: Food; it: FoodItem; onClick: () => void; on?: boolean; note?: string }) {
  const rating = recipeRating(it)
  return (
    <button type="button" className={cn('rc-card', on && 'is-on')} aria-pressed={on} onClick={onClick}>
      <RecipeCover food={food} it={it} />
      <span className="rc-card-b">
        <small>{[recipeTypeOf(it)?.label ?? food.catOf(it.category)?.label ?? 'Receita', it.minutes != null ? minutes(it.minutes) : null].filter(Boolean).join(', ')}</small>
        <b>{it.name}</b>
        <span className="rc-card-f">
          {rating ? <Stars value={rating} className="stars-sm" /> : null}
          <small>{note ?? madeLabel(it.uses.length)}</small>
        </span>
      </span>
      {it.favorite && <Heart aria-hidden className="rc-heart" fill="currentColor" />}
    </button>
  )
}

/** Receitas: a galeria, com os tipos que ela pediu (Sobremesas e Cafés abrem em quentes e gelados). */
export function RecipesView({ food, onOpen }: { food: Food; onOpen: (id: string) => void }) {
  const [group, setGroup] = useState('')
  const [sub, setSub] = useState('')
  const [made, setMade] = useState<'todas' | 'fiz' | 'quero'>('todas')
  const [fav, setFav] = useState(false)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const v = useThingViews('comida-receitas', 'Receitas', 'cada receita num cartão, com a foto e a nota')
  const all = food.items.filter(isRecipe)
  const subs = RECIPE_TYPES.filter((t) => t.group === group && t.sub)
  const shown = all
    .filter((r) => !group || recipeTypeOf(r)?.group === group)
    .filter((r) => !sub || recipeTypeOf(r)?.id === sub)
    .filter((r) => made === 'todas' || (made === 'fiz' ? r.uses.length > 0 : !r.uses.length))
    .filter((r) => !fav || r.favorite)
    .filter((r) => matchesQuery(`${deepText(r)} ${r.ingredients.map((g) => food.byId.get(g.id)?.name ?? '').join(' ')}`, q))
  const type = RECIPE_TYPES.find((t) => t.id === sub) ?? RECIPE_TYPES.find((t) => t.group === group) ?? RECIPE_TYPES.find((t) => t.id === 'principal')!
  return (
    <>
      <div className="xbar">
        <div className="flex flex-wrap items-center gap-1.5">
        {v.tabs}
        <FavFilter on={fav} onChange={setFav} />
        <CountChips label="Já fiz ou quero fazer" value={made} onChange={setMade} options={[{ value: 'todas', label: 'Todas', n: all.length }, { value: 'fiz', label: 'Já fiz', n: all.filter((r) => r.uses.length).length }, { value: 'quero', label: 'Quero fazer', n: all.filter((r) => !r.uses.length).length }]} />
        </div>
        <div className="xbar-find">
          <SearchBox className="tb-search" label="Buscar nas receitas" value={q} onChange={setQ} />
          {v.menu}
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden className="h-4 w-4" /> Receita
          </Button>
        </div>
        <div className="xbar-filters">
          <CountChips label="Tipo de receita" value={group} onChange={(v) => (setGroup(v), setSub(''))} options={[{ value: '', label: 'Tudo' }, ...RECIPE_GROUPS.map((g) => ({ value: g.id, label: g.label }))]} />
        </div>
        {subs.length > 0 && (
          <div className="xbar-filters">
            <CountChips label="Quente ou gelado" value={sub} onChange={setSub} options={[{ value: '', label: group === 'cafe' ? 'Todos os cafés' : 'Todas as sobremesas' }, ...subs.map((t) => ({ value: t.id, label: t.sub! }))]} />
          </div>
        )}
      </div>
      {shown.length && v.view !== 'cards' ? (
        v.body(
          shown.map((r) => {
            const t = recipeTypeOf(r)
            const rating = recipeRating(r)
            const color = t?.color ?? '#8a4a36'
            return {
              key: r.id,
              title: r.name,
              color,
              image: r.photo ?? null,
              status: r.uses.length ? { label: madeLabel(r.uses.length), color: '#4e8a6a' } : { label: 'Quero fazer', color: '#8a8399' },
              facts: [{ label: 'Tipo', value: t?.label ?? 'Receita' }, { label: 'Tempo', value: r.minutes != null ? minutes(r.minutes) : '—' }, { label: 'Porções', value: String(r.servings || 2) }, { label: 'Nota', value: rating ? String(rating).replace('.', ',') : '—' }],
              note: r.description ?? null,
              group: { key: t?.group ?? '', label: t?.groupLabel ?? 'Sem tipo', color },
              onOpen: () => onOpen(r.id),
            }
          }),
        )
      ) : shown.length ? (
        <GroupList id="receitas" items={shown} name={(r) => r.name} rowKey={(r) => r.id} count={['receita', 'receitas']} facts={[{ label: 'Tipo', of: (r) => recipeTypeOf(r)?.groupLabel }, { label: 'Situação', of: (r) => (r.uses.length ? 'Já fiz' : 'Quero fazer') }, { label: 'Nota', of: recipeRating }, { label: 'Tempo', of: (r) => r.minutes }]}>
        {(rows) => (
        <div className="rc-grid">
          {rows.map((r) => (
            <RecipeCard key={r.id} food={food} it={r} onClick={() => onOpen(r.id)} />
          ))}
        </div>
        )}
        </GroupList>
      ) : (
        <div className="fd-empty">
          <p>{all.length ? 'Nenhuma receita com esses filtros.' : 'Suas receitas vão aparecer aqui, com foto, vídeo, ingredientes e como ficou cada vez.'}</p>
          {!all.length && <Button onClick={() => setAdding(true)}>Criar a primeira receita</Button>}
        </div>
      )}
      <FoodItemDialog food={food} open={adding} onClose={() => setAdding(false)} preset={{ kind: 'preparo', category: `receitas:${type.id}` }} />
    </>
  )
}

const MOMENTS: { label: string; slots: MealSlot[] }[] = [
  { label: 'Café da manhã', slots: ['cafe'] },
  { label: 'Almoço e jantar', slots: ['almoco', 'jantar'] },
  { label: 'Lanche', slots: ['lanche'] },
  { label: 'Sobremesa', slots: ['sobremesa'] },
]
type When = 'dia' | 'semana' | 'proxima'

/** “O que posso fazer com o estoque” (23/12): tudo o que dá para fazer agora; ela escolhe e põe no cardápio, ou só fecha. */
export function StockIdeas({ food, onClose, onOpen }: { food: Food; onClose: () => void; onOpen: (id: string) => void }) {
  const today = todayISO()
  const [sel, setSel] = useState<string[]>([])
  const [when, setWhen] = useState<When>('dia')
  const [edits, setEdits] = useState<Record<string, { day: string; slot: MealSlot }>>({})
  const [step, setStep] = useState<'escolher' | 'cardapio'>('escolher')
  const needs = (it: FoodItem) => consolidate(needsOf(it, it.servings || 2, food.byId, { t: 'receita', id: it.id, label: it.name }))
  const pool = useMemo(() => food.items.filter((it) => (it.kind === 'preparo' || it.kind === 'montagem') && (it.ingredients.length > 0 || it.parts.length > 0) && canMake(consolidate(needsOf(it, it.servings || 2, food.byId, { t: 'receita', id: it.id, label: it.name })), food.byId)), [food.items, food.byId])
  const slotOf = (it: FoodItem) => slotsFor(it, food.catOf(it.category))
  const groups = MOMENTS.map((m) => ({ ...m, rows: pool.filter((it) => m.slots.includes(slotOf(it)[0]!)) })).filter((g) => g.rows.length)
  const withoutQty = food.items.filter((it) => isRecipe(it) && !needs(it).length).length
  // juntas, o estoque ainda dá?
  const short = consolidate(sel.flatMap((id) => { const it = food.byId.get(id); return it ? needsOf(it, it.servings || 2, food.byId, { t: 'receita', id, label: it.name }) : [] })).filter((n) => {
    const it = food.byId.get(n.itemId)
    return it?.stock != null && (convertQty(n.need, n.unit, it.unit) ?? 0) > it.stock
  })
  const ws = weekStart(today)
  const days = when === 'dia' ? [today, addDays(today, 1)] : Array.from({ length: 7 }, (_, i) => addDays(when === 'semana' ? ws : addDays(ws, 7), i)).filter((d) => d >= today)
  // espalha pelos horários ainda vazios que combinam com cada receita
  const plan = useMemo(() => {
    const taken = new Set(food.meals.filter((m) => m.items.length).map((m) => `${m.day}|${m.slot}`))
    return sel.map((id) => {
      const it = food.byId.get(id)!
      const slots = slotsFor(it, food.catOf(it.category))
      let best = { day: days[0]!, slot: slots[0]! }
      search: for (const d of when === 'dia' ? [today] : days)
        for (const s of slots)
          if (!taken.has(`${d}|${s}`)) {
            best = { day: d, slot: s }
            break search
          }
      taken.add(`${best.day}|${best.slot}`)
      return { id, it, ...best, ...(edits[id] ?? {}) }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, when, edits, food.meals])
  return (
    <Dialog side wide open onOpenChange={(o) => !o && onClose()} title="O que posso fazer com o estoque" description={step === 'escolher' ? 'Só o que dá para fazer agora, com o que tem em casa. Escolha as que quiser.' : 'Confira o dia e a refeição de cada uma.'}>
      {step === 'escolher' ? (
        <div className="flex flex-col gap-4">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label} className="flex flex-col gap-2">
              <h3 className="fd-h3">{g.label}</h3>
              <div className="rc-grid is-pick">
                {g.rows.map((it) => (
                  <RecipeCard key={it.id} food={food} it={it} on={sel.includes(it.id)} onClick={() => setSel((s) => (s.includes(it.id) ? s.filter((x) => x !== it.id) : [...s, it.id]))} />
                ))}
              </div>
            </section>
          ))}
          {!groups.length && <p className="m-0 text-muted">Nada dá para fazer inteiro com o que está no estoque agora. A sugestão olha as receitas com quantidade nos ingredientes e os produtos com “tenho agora” preenchido.</p>}
          {withoutQty > 0 && <small className="text-muted">{withoutQty === 1 ? '1 receita ainda não tem' : `${withoutQty} receitas ainda não têm`} quantidade nos ingredientes e não entram na conta.</small>}
          {short.length > 0 && <p className="fd-note">Se fizer todas as escolhidas, vai faltar {short.map((n) => food.byId.get(n.itemId)?.name).join(', ')}.</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Agora não
            </Button>
            {sel.length === 1 && (
              <Button variant="secondary" onClick={() => onOpen(sel[0]!)}>
                Ver a receita
              </Button>
            )}
            <Button disabled={!sel.length} onClick={() => setStep('cardapio')}>
              Pôr no cardápio{sel.length ? ` (${sel.length})` : ''}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <CountChips label="Quando" value={when} onChange={(v) => (setWhen(v), setEdits({}))} options={[{ value: 'dia', label: 'Hoje' }, { value: 'semana', label: 'Esta semana' }, { value: 'proxima', label: 'Próxima semana' }]} />
          <ul className="si-plan">
            {plan.map((r) => (
              <li key={r.id}>
                <RecipeCover food={food} it={r.it} className="is-sm" />
                <b>{r.it.name}</b>
                <select className="fd-sel" aria-label={`Dia de ${r.it.name}`} value={r.day} onChange={(e) => setEdits((x) => ({ ...x, [r.id]: { day: e.target.value, slot: r.slot } }))}>
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {dayLabel(d, today)}
                    </option>
                  ))}
                </select>
                <select className="fd-sel" aria-label={`Refeição de ${r.it.name}`} value={r.slot} onChange={(e) => setEdits((x) => ({ ...x, [r.id]: { day: r.day, slot: e.target.value as MealSlot } }))}>
                  {PLAN_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {MEAL_SLOT_LABELS[s]}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStep('escolher')}>
              Voltar
            </Button>
            <Button onClick={() => (food.addManyToMeals(plan.map((r) => ({ day: r.day, slot: r.slot, id: r.id }))), onClose())}>Pôr no cardápio</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

export const StockIdeasButton = ({ onClick }: { onClick: () => void }) => (
  <Button variant="secondary" onClick={onClick}>
    <Wand2 aria-hidden className="h-4 w-4" /> O que posso fazer com o estoque
  </Button>
)
