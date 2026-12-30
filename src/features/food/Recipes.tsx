import { GroupList } from '../catalog/GroupList'
import { useMemo, useState } from 'react'
import { ChefHat, CircleHelp, Clock, Heart, Plus, Tags, Users, Wand2 } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import type { FoodItem, MealSlot } from '@/domain/entities'
import { addDays, isHomemade, canMake, consolidate, lacks, isRecipe, MEAL_SLOT_LABELS, needsOf, PLAN_SLOTS, isBaseRecipeCat, recipeCats, recipeTypeOf, recipeTypes, slotsFor, weekStart, yieldLabel } from '@/domain/food'
import { cn } from '@/lib/cn'
import { matchesQuery, deepText } from '@/lib/search'
import { dayMonth, todayISO } from '@/lib/format'
import { CatsEditor } from '../common/CatsEditor'
import { CountChips, PillSelect, ToolbarTop } from '../common/Toolbar'
import { FavFilter } from '../common/FavFilter'
import { useThingViews } from '../common/useThingViews'
import { SearchBox } from '../common/SearchBox'
import { Stars } from '../watch/parts'
import { CoffeeStart, WhereDialog } from './PantryHelp'
import { FoodItemDialog } from './parts'
import { madeLabel, recipeRating } from './recipeUses'
import { RecipeCover } from './Shapes'
import { Builder } from './Builder'
import type { Food } from './useFood'

const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const dayLabel = (d: string, today: string) => (d === today ? 'Hoje' : d === addDays(today, 1) ? 'Amanhã' : `${WD[new Date(`${d}T12:00:00`).getDay()]} ${dayMonth(d)}`)
const minutes = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ''}` : `${n} min`)

/** O cartão de uma receita (28/12, prévia aprovada): a foto com o tipo em cima, o tempo, para quantas pessoas e a nota. */
export function RecipeCard({ food, it, onClick, on, note }: { food: Food; it: FoodItem; onClick: () => void; on?: boolean; note?: string }) {
  const rating = recipeRating(it)
  return (
    <button type="button" className={cn('rc-card', on && 'is-on')} aria-pressed={on} onClick={onClick}>
      <span className="rc-pic">
        <RecipeCover food={food} it={it} />
        <span className="rc-type">{recipeTypeOf(it)?.groupLabel ?? food.catOf(it.category)?.label ?? (it.kind === 'montagem' ? 'Prato montado' : 'Receita')}</span>
        {it.favorite && (
          <i className="rc-heart" aria-label="favorita">
            <Heart aria-hidden fill="currentColor" />
          </i>
        )}
      </span>
      <span className="rc-card-b">
        <b>{it.name}</b>
        <span className="rc-facts">
          {it.minutes != null && (
            <span>
              <Clock aria-hidden /> {minutes(it.minutes)}
            </span>
          )}
          <span>
            <Users aria-hidden /> {yieldLabel(it)}
          </span>
        </span>
        <span className="rc-card-f">
          {rating ? <Stars value={rating} className="stars-sm" /> : null}
          <small>{note ?? (it.uses.length ? madeLabel(it.uses.length) : 'quero fazer')}</small>
        </span>
      </span>
    </button>
  )
}

/** A lista nova (28/12): a foto pequena, o nome, o tipo com o tempo e a nota. */
function RecipeRows({ food, rows, onOpen }: { food: Food; rows: FoodItem[]; onOpen: (id: string) => void }) {
  return (
    <ul className="rc-list" aria-label="Lista de receitas">
      {rows.map((r) => {
        const rating = recipeRating(r)
        return (
          <li key={r.id}>
            <button type="button" onClick={() => onOpen(r.id)}>
              <RecipeCover food={food} it={r} className="is-sm" />
              <span>
                <b>{r.name}</b>
                <small>{[recipeTypeOf(r)?.label ?? 'Receita', r.minutes != null ? minutes(r.minutes) : null, r.uses.length ? madeLabel(r.uses.length) : null].filter(Boolean).join(', ')}</small>
              </span>
              {r.favorite && <Heart aria-label="favorita" className="rc-row-heart" fill="currentColor" />}
              {rating ? <Stars value={rating} className="stars-sm" /> : <small>{r.uses.length ? 'sem nota' : 'quero fazer'}</small>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Quantas coisas dá para fazer agora, inteiras, com o que está no estoque. */
export const makeNow = (food: Food) => food.items.filter((it) => (it.kind === 'preparo' || it.kind === 'montagem') && !isHomemade(it) && (it.ingredients.length > 0 || it.parts.length > 0) && canMake(consolidate(needsOf(it, it.servings || 2, food.byId, { t: 'receita', id: it.id, label: it.name })), food.byId))

/** Receitas: a galeria, com os tipos que ela pediu (Sobremesas e Cafés abrem em quentes e gelados). */
export function RecipesView({ food, onOpen }: { food: Food; onOpen: (id: string) => void }) {
  const [group, setGroup] = useState('')
  const [sub, setSub] = useState('')
  const [made, setMade] = useState<'todas' | 'fiz' | 'quero'>('todas')
  const [fav, setFav] = useState(false)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [catsOpen, setCatsOpen] = useState(false)
  const [build, setBuild] = useState(false)
  const [help, setHelp] = useState(false)
  const v = useThingViews('comida-receitas', 'Receitas', 'cada receita num cartão, com a foto e a nota')
  const all = food.items.filter(isRecipe)
  // os pratos montados ficam aqui, separados das receitas (30/12): a Biblioteca é só o que ela compra
  const dishes = food.items.filter((it) => it.kind === 'montagem')
  const cats = recipeCats()
  const types = recipeTypes()
  const subs = types.filter((t) => t.group === group && t.sub)
  const shown = (group === 'montagens' ? dishes : all)
    .filter((r) => !group || group === 'montagens' || recipeTypeOf(r)?.group === group)
    .filter((r) => !sub || recipeTypeOf(r)?.id === sub)
    .filter((r) => made === 'todas' || (made === 'fiz' ? r.uses.length > 0 : !r.uses.length))
    .filter((r) => !fav || r.favorite)
    .filter((r) => matchesQuery(`${deepText(r)} ${r.ingredients.map((g) => food.byId.get(g.id)?.name ?? '').join(' ')}`, q))
  const type = types.find((t) => t.id === sub) ?? types.find((t) => t.group === group)
  return (
    <>
      <ToolbarTop tabs={v.tabs}>
        <SearchBox className="tb-search" label="Buscar nas receitas" value={q} onChange={setQ} />
        {v.menu}
        <Button size="sm" variant="secondary" onClick={() => setHelp(true)}>
          <CircleHelp aria-hidden className="h-4 w-4" /> Onde coloco?
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setBuild(true)}>
          <ChefHat aria-hidden className="h-4 w-4" /> Montar prato
        </Button>
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus aria-hidden className="h-4 w-4" /> Receita
        </Button>
      </ToolbarTop>
      <div className="wsh-bar">
        <CountChips label="Tipo de receita" value={group} onChange={(v) => (setGroup(v), setSub(''))} options={[{ value: '', label: 'Tudo', n: all.length }, ...cats.filter((c) => c.id === group || ['cafe', 'caseiro'].includes(c.id) || !isBaseRecipeCat(c.id) || all.some((r) => recipeTypeOf(r)?.group === c.id) || !all.length).map((c) => ({ value: c.id, label: c.label, n: all.filter((r) => recipeTypeOf(r)?.group === c.id).length })), ...(dishes.length || group === 'montagens' ? [{ value: 'montagens', label: 'Pratos montados', n: dishes.length }] : [])]} />
        <div className="wsh-filters">
          <PillSelect label="Mostrar" value={made} neutral="todas" onChange={setMade} options={[{ value: 'todas', label: 'todas' }, { value: 'fiz', label: 'já fiz' }, { value: 'quero', label: 'quero fazer' }]} />
          <FavFilter on={fav} onChange={setFav} />
          <button type="button" className="filter-pill" onClick={() => setCatsOpen(true)}>
            <Tags aria-hidden className="h-4 w-4" /> Categorias
          </button>
        </div>
      </div>
      {subs.length > 0 && <CountChips label={group === 'bolo' ? 'Tamanho' : 'Quente ou gelado'} value={sub} onChange={setSub} options={[{ value: '', label: { cafe: 'Todos os cafés', bolo: 'Todos os bolos e cookies' }[group] ?? 'Todas as sobremesas' }, ...subs.map((t) => ({ value: t.id, label: t.sub ?? t.label }))]} />}
      {['cafe', 'caseiro'].includes(group) && <CoffeeStart food={food} />}
      {shown.length && v.view !== 'cards' && v.view !== 'list' ? (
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
        {(rows) => v.view === 'list' ? (
          <RecipeRows food={food} rows={rows} onOpen={onOpen} />
        ) : (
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
      {catsOpen && (
        <CatsEditor
          page="Receitas"
          hint="As que já vêm prontas trocam de nome, cor e ordem. O que era de uma categoria sua que você tirar fica sem tipo."
          rows={cats.map((c) => ({ id: c.id, name: c.label, color: c.color, locked: isBaseRecipeCat(c.id) }))}
          count={(id) => { const n = all.filter((r) => recipeTypeOf(r)?.group === id).length; return `${n} ${n === 1 ? 'receita' : 'receitas'}` }}
          onSave={(l) => (food.saveRecipeCats(l.map((r) => ({ id: r.id, label: r.name, color: r.color }))), !l.some((r) => r.id === group) && setGroup(''))}
          onClose={() => setCatsOpen(false)}
        />
      )}
      {help && <WhereDialog food={food} onClose={() => setHelp(false)} />}
      {build && <Builder food={food} onClose={() => setBuild(false)} onOpen={onOpen} />}
      <FoodItemDialog food={food} open={adding} onClose={() => setAdding(false)} preset={{ kind: 'preparo', category: type ? `receitas:${type.id}` : 'receitas' }} />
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
  const pool = useMemo(() => food.items.filter((it) => (it.kind === 'preparo' || it.kind === 'montagem') && !isHomemade(it) && (it.ingredients.length > 0 || it.parts.length > 0) && canMake(consolidate(needsOf(it, it.servings || 2, food.byId, { t: 'receita', id: it.id, label: it.name })), food.byId)), [food.items, food.byId])
  const slotOf = (it: FoodItem) => slotsFor(it, food.catOf(it.category))
  const groups = MOMENTS.map((m) => ({ ...m, rows: pool.filter((it) => m.slots.includes(slotOf(it)[0]!)) })).filter((g) => g.rows.length)
  const withoutQty = food.items.filter((it) => isRecipe(it) && !needs(it).length).length
  // juntas, o estoque ainda dá?
  const short = consolidate(sel.flatMap((id) => { const it = food.byId.get(id); return it ? needsOf(it, it.servings || 2, food.byId, { t: 'receita', id, label: it.name }) : [] })).filter((n) => {
    const it = food.byId.get(n.itemId)
    return lacks(it, n.need, n.unit)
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
    <Dialog accent="#2f7a55" side wide open onOpenChange={(o) => !o && onClose()} title="O que posso fazer com o estoque" description={step === 'escolher' ? 'Só o que dá para fazer agora, com o que tem em casa. Escolha as que quiser.' : 'Confira o dia e a refeição de cada uma.'}>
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
