import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { useMemo, useState, type ReactNode } from 'react'
import { Check, Minus, Plus, Search, Trash2, X } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import type { FoodIngredient, FoodItem, FoodKind } from '@/domain/entities'
import { cookUnit, homeCatOf, witchCatOf, unitWord, foodEmoji, isLoose, stockText, avgUnitPrice, itemQty, learnedPer, packInfo, PACK_UNITS, purchasesOf, fmtMoney, portionsPer, unitFactor, yieldLearned, yieldOf, fmtQty, intoStock, isProduct, isRecipe, prepCategory, recipeRole, recipeTypes, round, videoOf } from '@/domain/food'
import { CAT_EXAMPLES, guessCats, guessMarket, looseByName } from '@/domain/kitchen'
import { PLACES } from '@/domain/meal-build'
import { todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Photo, PhotoField } from '../explore/PhotoField'
import { CountChips } from '../common/Toolbar'
import { pantryCats } from './PantryHelp'
import { RecipeFormBody } from './RecipeForm'
import { RecipeCover, symbolOf } from './Shapes'
import { UnitField } from './UnitSelect'
import type { Food } from './useFood'

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const num = (s: string) => {
  const t = s.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
export const numIn = (n: number | null | undefined) => (n == null ? '' : String(round(n, 3)).replace('.', ','))

/** Cápsula de cantos suaves (a da prévia): tom claro da cor, texto escuro. */
export function Cap({ text, color, onClick, title, className }: { text: ReactNode; color?: string | null; onClick?: () => void; title?: string; className?: string }) {
  const style = { '--c': color ?? 'var(--v-muted)' } as React.CSSProperties
  return onClick ? (
    <button type="button" className={cn('cap-n', className)} style={style} onClick={onClick} title={title}>
      {text}
    </button>
  ) : (
    <span className={cn('cap-n', className)} style={style} title={title}>
      {text}
    </span>
  )
}

export const KIND_LABELS: Record<FoodKind, string> = { ingrediente: 'Ingrediente', preparo: 'Receita / preparo', montagem: 'Prato montado', produto: 'Produto de casa' }

/** A cor e o nome da categoria de uma coisa (Biblioteca para receitas; Mercado para ingredientes e produtos). */
export function catInfo(food: Food, it: FoodItem) {
  const c = food.catOf(it.category)
  if (c) return { label: c.label, color: c.color }
  const m = food.marketCatOf(it.marketCat)
  if (m) return { label: m.label, color: m.group === 'casa' ? '#3f8f8f' : '#5a6fa0' }
  if (it.kind === 'montagem') return { label: 'Prato montado', color: '#b0703a' }
  return { label: KIND_LABELS[it.kind], color: '#8a8399' }
}

/** Todas as categorias de uma coisa, a principal primeiro. */
export const catInfos = (food: Food, it: FoodItem) => {
  const more = food.catIdsOf(it).filter((c) => c !== it.category).map((c) => food.catOf(c)!)
  // sem a principal, vale a primeira que ela marcou (e não “Ingrediente”)
  return [...(more.length && !food.catOf(it.category) ? [] : [catInfo(food, it)]), ...more.map((c) => ({ label: c.label, color: c.color }))]
}

export function Thumb({ it, className }: { it: Pick<FoodItem, 'photo' | 'name'>; className?: string }) {
  return <Photo src={it.photo} alt="" className={cn('fd-thumb', className)} fallback={<span className={cn('fd-thumb is-empty', className)}>{foodEmoji(it.name, it.name.slice(0, 1).toUpperCase())}</span>} />
}

/** Escolher coisas da Biblioteca (busca + categorias + fotos). Marca várias e devolve os ids. */
/** O que aparece ao pôr na receita: em Temperos, o que é tempero; em Ingredientes, todo o resto (o tomate e a cebola aparecem nos dois). */
export const forRecipe = (food: Food, spice: boolean) => (i: FoodItem) => (spice ? food.catIdsOf(i).some((c) => food.catOf(c)?.role === 'tempero') || food.isSpice({ id: i.id }) : !food.isSpice({ id: i.id }))
/** Põe na receita onde ela escolheu; o que já estava só troca de lugar. */
export const putInRecipe = (food: Food, list: FoodIngredient[], ids: string[], spice: boolean): FoodIngredient[] => [
  ...list.map((x) => (ids.includes(x.id) ? { ...x, spice } : x)),
  ...ids.filter((id) => !list.some((x) => x.id === id)).map((id) => ({ id, qty: null, unit: cookUnit(food.byId.get(id)?.unit, spice), spice })),
]

export function ItemPicker({ food, open, onClose, title, filter, onPick, multi = true, chosen = [], plain, start = 'receitas' }: { /** qual lado abre primeiro */ start?: 'receitas' | 'biblioteca'; /** sem os filtros de categoria: a lista já é de uma coisa só */ plain?: boolean; food: Food; open: boolean; onClose: () => void; title: string; filter?: (it: FoodItem) => boolean; onPick: (ids: string[]) => void; multi?: boolean; chosen?: string[] }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [sel, setSel] = useState<string[]>([])
  const [from, setFrom] = useState<'receitas' | 'biblioteca' | null>(null)
  const every = useMemo(() => food.items.filter((i) => (filter ? filter(i) : true)), [food.items, filter])
  // escolher das Receitas ou da Biblioteca (23/12); com um lado vazio, as abas nem aparecem
  const recipes = every.filter(isRecipe)
  const both = recipes.length > 0 && recipes.length < every.length
  const side = both ? (from ?? start) : null
  const pool = useMemo(() => (side ? every.filter((i) => isRecipe(i) === (side === 'receitas')) : every), [every, side])
  const cats = useMemo(() => {
    const seen = new Map<string, { label: string; color: string }>()
    for (const i of pool) {
      for (const c of catInfos(food, i)) seen.set(c.label, c)
    }
    return [...seen.values()]
  }, [pool, food])
  const shown = pool.filter((i) => (!q || fold(i.name).includes(fold(q))) && (plain || !cat || catInfos(food, i).some((c) => c.label === cat)))
  const close = () => {
    setSel([])
    setQ('')
    setCat(null)
    setFrom(null)
    onClose()
  }
  return (
    <Dialog accent="#2f7a55" open={open} onOpenChange={(o) => !o && close()} title={title} wide>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {side && <CountChips label="De onde" value={side} onChange={(v) => (setFrom(v as 'receitas' | 'biblioteca'), setCat(null))} options={[{ value: 'receitas', label: 'Receitas', n: recipes.length }, { value: 'biblioteca', label: 'Biblioteca', n: every.length - recipes.length }].sort((a, b) => Number(b.value === start) - Number(a.value === start))} />}
          <label className="fd-search">
            <Search aria-hidden className="h-4 w-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label={side === 'receitas' ? 'Buscar nas receitas' : 'Buscar na Biblioteca'} />
          </label>
        </div>
        {cats.length > 1 && !plain && <CountChips label="Categorias" value={cat ?? ''} onChange={(v) => setCat(v || null)} options={[{ value: '', label: 'Todas' }, ...cats.map((c) => ({ value: c.label, label: c.label }))]} />}
        {shown.length ? (
          <div className="fd-pick">
            {shown.map((i) => {
              const on = sel.includes(i.id) || chosen.includes(i.id)
              const c = catInfo(food, i)
              return (
                <button
                  key={i.id}
                  type="button"
                  className={cn('fd-pc', on && 'is-on')}
                  aria-pressed={on}
                  onClick={() => {
                    if (!multi) {
                      onPick([i.id])
                      close()
                      return
                    }
                    setSel((s) => (s.includes(i.id) ? s.filter((x) => x !== i.id) : [...s, i.id]))
                  }}
                >
                  <RecipeCover food={food} it={i} className="is-lib" />
                  <b>{i.name}</b>
                  <small>{c.label}</small>
                </button>
              )
            })}
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">Nada encontrado. Cadastre na Biblioteca.</p>
        )}
        {multi && (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancelar
            </Button>
            <Button
              disabled={!sel.length}
              onClick={() => {
                onPick(sel)
                close()
              }}
            >
              Adicionar {sel.length ? `(${sel.length})` : ''}
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  )
}

/** Cadastrar ou editar qualquer coisa da Biblioteca (o mesmo registro serve ao estoque e às compras). */
export function FoodItemDialog({ food, open, onClose, item, preset, stock, onCreated }: { /** o que acabou de ser criado (ex.: já escolher no Montar prato) */ onCreated?: (id: string, category: string | null) => void; food: Food; open: boolean; onClose: () => void; item?: FoodItem | null; preset?: Partial<FoodItem>; /** abre com a parte do estoque à mostra (páginas de Estoque) */ stock?: boolean | 'witch' }) {
  return open ? <FoodItemForm food={food} onClose={onClose} item={item ?? null} preset={preset ?? {}} stock={stock} onCreated={onCreated} /> : null
}

function FoodItemForm(props: { food: Food; onClose: () => void; item: FoodItem | null; preset: Partial<FoodItem>; stock?: boolean | 'witch'; onCreated?: (id: string, category: string | null) => void }) {
  const { item, onClose } = props
  const product = item ? isProduct(item) : ['ingrediente', 'produto'].includes(props.preset.kind ?? '')
  const recipe = item ? isRecipe(item) : (props.preset.kind ?? 'preparo') === 'preparo' && !!props.preset.category?.startsWith('receitas')
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} accent="#2f7a55" title={item ? `Editar ${item.name}` : props.preset.category?.startsWith('receitas') ? 'Nova receita' : props.stock || props.preset.kind === 'produto' ? 'Novo no Estoque' : 'Novo na Biblioteca'} wide>
      {product ? <ProductFormBody {...props} /> : recipe ? <RecipeFormBody {...props} /> : <FoodItemFormBody {...props} />}
    </Dialog>
  )
}

/**
 * Produto ou ingrediente (29/12): o que se compra, não o que se cozinha. Nome, categoria, foto, por quanto compra e quantas porções rende;
 * o valor é calculado pelas compras dela. O que já estava escrito antes (descrição, observações) continua guardado.
 */
function ProductFormBody({ food, onClose, item, preset, stock }: Parameters<typeof FoodItemForm>[0]) {
  const flow = useCreateFlow()
  const base = { ...preset, ...(item ?? {}) } as Partial<FoodItem>
  const was = { unit: base.unit ?? null, yieldText: base.yieldText ?? null }
  const pack0 = packInfo(was)
  const [f, setF] = useState({ name: base.name ?? '', marketCat: (base.marketCat ?? null) as string | null, unit: pack0?.name ?? base.unit ?? '', packSize: numIn(pack0?.size), packUnit: pack0 ? (base.unit ?? 'kg') : 'kg', priceEst: numIn(base.priceEst != null ? round(base.priceEst * (pack0?.size ?? 1), 2) : null), portions: yieldLearned(was) ? '' : numIn(portionsPer(was)), stock: numIn(base.stock), stockMin: numIn(base.stockMin), stockIdeal: numIn(base.stockIdeal), brand: base.brand ?? '', location: base.location ?? '' })
  // no Estoque da casa entra comida e também limpeza, higiene…: segue o nome até ela escolher (30/12)
  const both = !item && !!stock && base.kind === 'ingrediente'
  const [homeSet, setHomeSet] = useState<boolean | null>(null)
  const home = base.kind === 'produto' || (both && (homeSet ?? !!homeCatOf(f.name)))
  const [photo, setPhoto] = useState<string[]>(base.photo ? [base.photo] : [])
  const set = (k: Exclude<keyof typeof f, 'marketCat'>) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  // comprado em embalagem fechada: o estoque, o preço e as porções contam pelo que vem dentro (saco de 5 kg = 5 kg)
  // onde aparece no Montar prato: segue o nome e a categoria até ela marcar
  const [picked, setPicked] = useState<string[] | null>(() => (item ? food.catIdsOf(item) : base.category ? [base.category] : null))
  // enquanto ela não toca, a categoria, o mercado e o jeito de contar seguem o nome
  const cats = picked ?? guessCats(f.name).filter((c) => food.catOf(c))
  const category = cats[0] ?? null
  const also = cats.slice(1)
  const [looseSet, setLooseSet] = useState<boolean | null>(item ? isLoose(item) : null)
  const loose = !home && (looseSet ?? looseByName(f.name))
  const [has, setHas] = useState(true)
  const market = f.marketCat ?? (stock === 'witch' && !item ? (food.marketCatOf(witchCatOf(f.name))?.id ?? food.marketCats.find((c) => c.group === 'bruxaria')?.id ?? '') : both && home ? (food.marketCatOf(homeCatOf(f.name) ?? 'casa')?.id ?? '') : item || home ? '' : (food.marketCatOf(guessMarket(f.name, cats))?.id ?? ''))
  const [spots, setSpots] = useState<string[] | null>(null)
  const roles = (l: string[]) => l.map((c) => food.catOf(c)?.role).filter((r): r is string => !!r)
  const was0 = item ? food.catIdsOf(item) : []
  const moved = !!item && food.hasPlaces(item.id) && cats.join() !== was0.join()
  const shown = spots ?? (moved ? [...new Set([...food.placesOf(item).filter((k) => !roles(was0).includes(k)), ...roles(cats)])] : item && food.hasPlaces(item.id) ? food.placesOf(item) : food.suggested({ name: f.name, kind: 'ingrediente', category, ingredients: [], parts: [], steps: [] }, also))
  const canPack = PACK_UNITS.includes(f.unit)
  const size = canPack ? num(f.packSize) : null
  const pack = size && size > 0 ? { name: f.unit, size } : null
  const own = pack ? f.packUnit : f.unit || null
  const unit = own || 'un'
  const factor = item ? unitFactor(was, own, pack) : 1
  const learned = item ? (learnedPer(food.moves, item.id) ?? (yieldLearned(was) ? portionsPer(was) : null)) : null
  const typed = num(f.portions)
  const per = typed && typed > 0 ? typed : learned ? learned / factor : null
  const avg = item ? avgUnitPrice(food.moves, item.id) : null
  // o preço das compras é na medida guardada; se ela trocar kg por g no formulário, a conta acompanha
  const est = num(f.priceEst)
  const price = avg != null ? avg / factor : est != null ? est / (pack?.size ?? 1) : null
  const buys = item ? purchasesOf(food.moves, item.id).filter((m) => m.price != null).length : 0
  // mínimo e ideal que ela não mexeu acompanham a troca da medida
  const level = (k: 'stockMin' | 'stockIdeal') => (factor !== 1 && base[k] != null && f[k] === numIn(base[k]) ? round(base[k]! * factor, 3) : num(f[k]))
  const save = () => {
    const data: Partial<FoodItem> = {
      kind: home ? 'produto' : 'ingrediente',
      name: f.name.trim().slice(0, 200),
      category: home ? (base.category ?? null) : category,
      marketCat: market || null,
      photo: photo[0] ?? null,
      unit: own,
      yieldText: yieldOf(loose ? null : per, unit, !(typed && typed > 0), pack, loose),
      priceEst: est != null ? round(est / (pack?.size ?? 1), 4) : null,
      stockMin: level('stockMin'),
      stockIdeal: level('stockIdeal'),
      brand: f.brand.trim().slice(0, 120) || null,
      location: f.location.trim().slice(0, 60) || null,
    }
    if (!item) {
      const id = food.insertItem.mutate({ ...data, stock: loose ? (has ? 1 : 0) : num(f.stock), ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() } as never)
      if (spots) food.savePlaces(id, spots)
      if (also.length) food.saveAlso(id, also)
      return flow.after(id, onClose)
    }
    if (spots || moved) food.savePlaces(item.id, shown)
    if (cats.join() !== was0.join()) food.saveAlso(item.id, also)
    if (loose && item.stock == null) data.stock = 1
    food.updateItem.mutate({ id: item.id, patch: factor !== 1 && item.stock != null ? { ...data, stock: round(item.stock * factor, 3) } : data })
    food.rescaleMoves(item.id, factor)
    onClose()
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), f.name.trim() && save())}>
      <TextField label="Nome" value={f.name} onChange={set('name')} autoFocus />
      {both && (
        <fieldset className="pf-what">
          <legend>É comida?</legend>
          <div className="mb-pills" role="group" aria-label="É comida?">
            <button type="button" aria-pressed={!home} onClick={() => setHomeSet(false)}>
              Comida
            </button>
            <button type="button" aria-pressed={home} onClick={() => setHomeSet(true)}>
              Limpeza, higiene e casa
            </button>
          </div>
        </fieldset>
      )}
      {!home && (
        <fieldset className="pf-what">
          <legend>
            O que é? <small>pode marcar mais de um</small>
          </legend>
          <div className="mb-pills" role="group" aria-label="O que é?">
            {pantryCats(food, cats).map((c) => (
              <button key={c.id} type="button" title={CAT_EXAMPLES[c.id]} aria-pressed={cats.includes(c.id)} onClick={() => setPicked(cats.includes(c.id) ? cats.filter((x) => x !== c.id) : [...cats, c.id])}>
                {c.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <PhotoField label="Foto" value={photo} onChange={setPhoto} folder="alimentacao" max={1} />
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
        <UnitField label="Compro por" value={f.unit} onChange={(u) => setF((s) => ({ ...s, unit: u }))} />
        {canPack && (
          <>
            <TextField label={`Quanto vem em 1 ${f.unit}`} value={f.packSize} onChange={set('packSize')} inputMode="decimal" placeholder="ex.: 5" />
            <SelectField label="Medida" value={f.packUnit} onChange={set('packUnit')} options={['kg', 'g', 'L', 'ml', 'un'].map((u) => ({ value: u, label: u }))} />
          </>
        )}
        {!home && !loose && <TextField label={`Porções por ${unit}`} value={f.portions} onChange={set('portions')} inputMode="decimal" placeholder={learned ? `${numIn(learned / factor)} pelo uso` : 'ex.: 8'} />}
        {avg == null && <TextField label={`Quanto custa (1 ${pack?.name ?? unit})`} value={f.priceEst} onChange={set('priceEst')} inputMode="decimal" placeholder="R$ 0,00" />}
      </div>
      {!home && !loose && (!typed || (avg == null && est == null)) && <p className="m-0 text-xs text-muted">Se não souber, deixe em branco: o preço vem das compras e as porções, do que você usar.</p>}
      {/^(kg|g|L|ml)$/.test(f.unit) && <p className="m-0 text-xs text-muted">Compra fechado, como um saco de 5 kg? Escolha saco ou pacote em “Compro por”.</p>}
      {price != null && (
        <div className="pf-price">
          <span>
            <b>{fmtMoney(price)}</b>
            <small>{unit === 'un' ? 'cada um' : `por ${unit}`}</small>
          </span>
          {pack && (
            <span>
              <b>{fmtMoney(price * pack.size)}</b>
              <small>{`1 ${pack.name} de ${numIn(pack.size)} ${unit}`}</small>
            </span>
          )}
          {!loose && !!per && per > 0 && (
            <span>
              <b>{fmtMoney(price / per)}</b>
              <small>cada porção</small>
            </span>
          )}
          <p>{buys ? `Média de ${buys} ${buys === 1 ? 'compra' : 'compras'}.` : 'O preço que você pôs. Depois da primeira compra, vira a média das suas compras.'}</p>
        </div>
      )}
      {!home && (
        <fieldset className="pf-what">
          <legend>Como controlar em casa</legend>
          <div className="mb-pills" role="group" aria-label="Como controlar em casa">
            <button type="button" aria-pressed={!loose} onClick={() => setLooseSet(false)}>
              Contar a quantidade
            </button>
            <button type="button" aria-pressed={loose} onClick={() => setLooseSet(true)}>
              Só tem ou acabou
            </button>
          </div>
          {loose && <p className="m-0 mt-2 text-xs text-muted">Você não mede cada colher. Quando acabar, toca em “Acabou”, e ele vai para o mercado.</p>}
        </fieldset>
      )}
      <SelectField label="Categoria no Mercado" className="pf-market" value={market} onChange={(e) => setF((s) => ({ ...s, marketCat: e.target.value }))} options={[{ value: '', label: '—' }, ...food.marketCats.map((c) => ({ value: c.id, label: `${c.emoji} ${c.label}` }))]} />
      {!home && (
        <details className="pf-more">
          <summary>
            Onde aparece no Montar prato {shown.length > 0 && <small className="text-muted">{PLACES.flatMap((g) => g.list).filter((p) => shown.includes(p.key)).map((p) => p.label).join(', ')}</small>}
          </summary>
          <div className="mb-where">
            {PLACES.map((g) => (
              <div key={g.group} role="group" aria-label={g.group}>
                <p>{g.group}</p>
                {g.list.map((p) => (
                  <button key={p.key} type="button" aria-pressed={shown.includes(p.key)} onClick={() => setSpots(shown.includes(p.key) ? shown.filter((k) => k !== p.key) : [...shown, p.key])}>
                    {p.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </details>
      )}
      <details className="pf-more" open={!!stock || home || undefined}>
        <summary>Estoque em casa</summary>
        <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
          {!item && loose && <SelectField label="Tenho agora" value={has ? 'tem' : 'acabou'} onChange={(e) => setHas(e.target.value === 'tem')} options={[{ value: 'tem', label: 'Tem em casa' }, { value: 'acabou', label: 'Acabou' }]} />}
          {!item && !loose && <TextField label={pack ? `Tenho agora (em ${unit})` : 'Tenho agora'} value={f.stock} onChange={set('stock')} inputMode="decimal" />}
          {!loose && <TextField label="Mínimo" value={f.stockMin} onChange={set('stockMin')} inputMode="decimal" />}
          {!loose && <TextField label="Ideal" value={f.stockIdeal} onChange={set('stockIdeal')} inputMode="decimal" />}
          <TextField label="Marca" value={f.brand} onChange={set('brand')} />
          <TextField label="Onde guardo" value={f.location} onChange={set('location')} />
        </div>
      </details>
      <div className="flex justify-end gap-2">
        {!item && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!f.name.trim()}>
          {item ? 'Salvar' : 'Criar'}
        </Button>
      </div>
    </form>
  )
}

function FoodItemFormBody({ food, onClose, item, preset, onCreated }: Parameters<typeof FoodItemForm>[0]) {
  const flow = useCreateFlow()
  const base = { ...preset, ...(item ?? {}) } as Partial<FoodItem>
  const [kind, setKind] = useState<FoodKind>(base.kind ?? 'preparo')
  const firstVideo = (base.links ?? []).find((l) => videoOf(l.url))
  const [video, setVideo] = useState(firstVideo?.url ?? '')
  const [f, setF] = useState({
    name: base.name ?? '',
    category: base.category ?? '',
    marketCat: base.marketCat ?? '',
    description: base.description ?? '',
    unit: base.unit ?? '',
    stock: numIn(base.stock),
    stockMin: numIn(base.stockMin),
    stockIdeal: numIn(base.stockIdeal),
    brand: base.brand ?? '',
    location: base.location ?? '',
    priceEst: numIn(base.priceEst),
    servings: numIn(base.servings ?? 2),
    minutes: base.minutes == null ? '' : String(base.minutes),
    yieldText: base.yieldText ?? '',
    glasses: base.glasses == null ? '' : String(base.glasses),
    difficulty: base.difficulty ?? '',
    steps: (base.steps ?? []).join('\n'),
    links: (base.links ?? []).filter((l) => l !== firstVideo).map((l) => (l.label ? `${l.label} | ${l.url}` : l.url)).join('\n'),
    notes: base.notes ?? '',
  })
  const [photo, setPhoto] = useState<string[]>(base.photo ? [base.photo] : [])
  const [asSpice, setAsSpice] = useState(false)
  const [ings, setIngs] = useState<FoodIngredient[]>(base.ingredients ?? [])
  const [picking, setPicking] = useState(false)
  const [newIng, setNewIng] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const recipe = !!f.category?.startsWith('receitas') && kind === 'preparo'
  // jeito de preparar: a receita é de um tipo que entra numa parte do prato e leva o produto nos ingredientes (nada guardado à parte)
  const part = recipeRole({ category: f.category })
  const prepOf = recipe && part && part !== 'inteiro' ? (ings.find((g) => isProduct(food.byId.get(g.id) ?? { kind: 'montagem' } as FoodItem))?.id ?? '') : ''
  const setPrepOf = (id: string) => {
    if (!id) return setF((s) => ({ ...s, category: 'receitas:principal' }))
    const p = food.byId.get(id)
    setIngs((s) => [s.find((g) => g.id === id) ?? { id, qty: null, unit: p?.unit ?? null }, ...s.filter((g) => g.id !== id)])
    if (!part || part === 'inteiro') setF((s) => ({ ...s, category: prepCategory(food.catOf(p?.category)?.role, p?.marketCat) }))
  }
  const stocky = kind === 'ingrediente' || kind === 'produto'
  const save = () => {
    if (!f.name.trim()) return
    const data: Partial<FoodItem> = {
      kind,
      name: f.name.trim().slice(0, 200),
      category: f.category || null,
      marketCat: f.marketCat || null,
      photo: photo[0] ?? null,
      description: f.description.trim() || null,
      unit: f.unit.trim() || null,
      stockMin: num(f.stockMin),
      stockIdeal: num(f.stockIdeal),
      ...(stocky ? { brand: f.brand.trim().slice(0, 120) || null } : {}),
      location: f.location.trim() || null,
      priceEst: num(f.priceEst),
      servings: num(f.servings) && num(f.servings)! > 0 ? num(f.servings)! : 2,
      minutes: f.minutes ? Math.max(0, Math.round(Number(f.minutes)) || 0) : null,
      yieldText: f.yieldText.trim() || null,
      glasses: f.glasses ? Math.max(0, Math.round(Number(f.glasses)) || 0) : null,
      difficulty: f.difficulty || null,
      steps: f.steps.split('\n').map((s) => s.trim()).filter(Boolean),
      links: [
        ...(video.trim() && !stocky ? [{ label: 'Vídeo', url: video.trim().slice(0, 2000) }] : []),
        ...f.links
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const [a, b] = l.includes('|') ? l.split('|').map((x) => x.trim()) : ['', l]
          return { label: (a ?? '').slice(0, 120), url: (b ?? '').slice(0, 2000) }
        }),
      ],
      notes: f.notes.trim() || null,
      ingredients: ings,
    }
    if (item) {
      // o estoque atual muda pelo histórico (− / + ou compra), não aqui; só no primeiro cadastro
      food.updateItem.mutate({ id: item.id, patch: data })
    } else {
      const id = food.insertItem.mutate({ ...data, stock: num(f.stock), parts: preset.parts ?? [], uses: [], favorite: false, position: Date.now() } as never)
      onCreated?.(id, data.category ?? null)
      return flow.after(id, onClose)
    }
    onClose()
  }
  const addNewIngredient = () => {
    const name = newIng.trim()
    if (!name) return
    const id = food.insertItem.mutate({ kind: 'ingrediente', name, ingredients: [], parts: [], steps: [], servings: 2, links: [], uses: [], favorite: false, position: Date.now() } as never)
    setIngs((s) => [...s, { id, qty: null, unit: null }])
    setNewIng('')
  }
  const ingRow = (g: FoodIngredient, i: number) => {
                const it = food.byId.get(g.id)
                return (
                  <div key={`${g.id}-${i}`} className="fd-ing-row">
                    <span className="truncate font-semibold">
                      {it && <span aria-hidden>{symbolOf(food, it)} </span>}
                      {it?.name ?? 'Item excluído'}
                    </span>
                    <input aria-label={`Quantidade de ${it?.name ?? ''}`} value={numIn(g.qty)} inputMode="decimal" placeholder="qtd." onChange={(e) => setIngs((s) => s.map((x, j) => (j === i ? { ...x, qty: num(e.target.value) } : x)))} />
                    <input aria-label={`Unidade de ${it?.name ?? ''}`} value={g.unit ?? it?.unit ?? ''} placeholder="un." onChange={(e) => setIngs((s) => s.map((x, j) => (j === i ? { ...x, unit: e.target.value.slice(0, 20) || null } : x)))} />
                    <button type="button" className={cn('chip', food.isSpice(g) && 'is-on')} aria-pressed={food.isSpice(g)} aria-label={`${it?.name ?? ''} é tempero nesta receita`} onClick={() => setIngs((s) => s.map((x, j) => (j === i ? { ...x, spice: !food.isSpice(g) } : x)))}>
                      tempero
                    </button>
                    <button type="button" className="icon-btn" aria-label={`Tirar ${it?.name ?? ''}`} onClick={() => setIngs((s) => s.filter((_, j) => j !== i))}>
                      <X aria-hidden className="h-4 w-4" />
                    </button>
                  </div>
                )
              }
  return (
    <>
      <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), f.name.trim() && save())}>
        {!item && !recipe && (
          <SelectField label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as FoodKind)} options={(Object.keys(KIND_LABELS) as FoodKind[]).filter((k) => k !== 'montagem').map((k) => ({ value: k, label: KIND_LABELS[k] }))} />
        )}
        <TextField label="Nome" value={f.name} onChange={set('name')} autoFocus />
        <div className="grid gap-3 tablet:grid-cols-2">
          {!stocky && (
            <SelectField
              label={recipe ? 'Tipo de receita' : 'Categoria da Biblioteca'}
              value={f.category}
              onChange={set('category')}
              options={recipe ? [...(f.category === 'receitas' ? [{ value: 'receitas', label: 'Escolha o tipo' }] : []), ...recipeTypes().map((t) => ({ value: `receitas:${t.id}`, label: t.label }))] : [{ value: '', label: '—' }, ...food.foodCats.filter((c) => c.id !== 'receitas').map((c) => ({ value: c.id, label: c.label })), ...recipeTypes().map((t) => ({ value: `receitas:${t.id}`, label: `Receita: ${t.label}` }))]}
            />
          )}
          {!recipe && <SelectField label="Categoria no Mercado" value={f.marketCat} onChange={set('marketCat')} options={[{ value: '', label: '—' }, ...food.marketCats.map((c) => ({ value: c.id, label: `${c.emoji} ${c.label}` }))]} />}
          {recipe && (
            <SelectField
              label="É um jeito de preparar de" className="fd-prepof"
              value={prepOf}
              onChange={(e) => setPrepOf(e.target.value)}
              options={[{ value: '', label: 'Não, é uma receita completa' }, ...food.items.filter((x) => isProduct(x) && x.id !== item?.id && (x.id === prepOf || food.marketCatOf(x.marketCat)?.group === 'alimentacao' || !x.marketCat)).sort((x, y) => x.name.localeCompare(y.name, 'pt-BR')).map((x) => ({ value: x.id, label: x.name }))]}
            />
          )}
        </div>
        <PhotoField label="Foto" value={photo} onChange={setPhoto} folder="alimentacao" max={1} />
        {!stocky && <TextField label="Vídeo (link do YouTube, Instagram ou TikTok)" value={video} onChange={(e) => setVideo(e.target.value)} inputMode="url" placeholder="https://" hint={video.trim() && !videoOf(video) ? 'Este link não é do YouTube, do Instagram ou do TikTok: ele fica em Links.' : undefined} />}
        <TextArea label="Descrição" value={f.description} onChange={set('description')} rows={2} />
        {stocky ? (
          <div className="grid gap-3 tablet:grid-cols-3">
            <TextField label="Marca" value={f.brand} onChange={set('brand')} />
            <UnitField label="Conta em" value={f.unit} onChange={(unit) => setF((s) => ({ ...s, unit }))} />
            {!item && <TextField label="Tenho agora" value={f.stock} onChange={set('stock')} inputMode="decimal" />}
            <TextField label="Mínimo" value={f.stockMin} onChange={set('stockMin')} inputMode="decimal" />
            <TextField label="Ideal" value={f.stockIdeal} onChange={set('stockIdeal')} inputMode="decimal" />
            <TextField label="Local (geladeira, despensa…)" value={f.location} onChange={set('location')} />
            <TextField label="Preço estimado (R$)" value={f.priceEst} onChange={set('priceEst')} inputMode="decimal" />
          </div>
        ) : (
          <>
            <div className="grid gap-3 tablet:grid-cols-3">
              <TextField label="Porções (pessoas)" value={f.servings} onChange={set('servings')} inputMode="decimal" />
              <TextField label="Tempo (min)" value={f.minutes} onChange={set('minutes')} inputMode="numeric" />
              <TextField label="Rendimento" value={f.yieldText} onChange={set('yieldText')} placeholder="ex.: 1 forma" />
              <TextField label="Copos / xícaras" value={f.glasses} onChange={set('glasses')} inputMode="numeric" />
              <SelectField label="Dificuldade" value={f.difficulty} onChange={set('difficulty')} options={[{ value: '', label: '—' }, { value: 'Fácil', label: 'Fácil' }, { value: 'Média', label: 'Média' }, { value: 'Difícil', label: 'Difícil' }]} />
            </div>
            <fieldset className="fd-fset">
              <legend>Ingredientes (para {f.servings || 2} porções)</legend>
              {ings.map((g, i) => !food.isSpice(g) && ingRow(g, i))}
              {ings.some((g) => food.isSpice(g)) && (
                <div className="grid gap-2" role="group" aria-label="Temperos">
                  <b className="fd-spice">Temperos</b>
                  {ings.map((g, i) => food.isSpice(g) && ingRow(g, i))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => (setAsSpice(false), setPicking(true))}>
                  <Plus aria-hidden className="h-4 w-4" /> Ingrediente
                </Button>
                <Button variant="secondary" size="sm" onClick={() => (setAsSpice(true), setPicking(true))}>
                  <Plus aria-hidden className="h-4 w-4" /> Tempero
                </Button>
                <input className="fd-inline" value={newIng} onChange={(e) => setNewIng(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addNewIngredient())} placeholder="ou digite um ingrediente novo" aria-label="Ingrediente novo" />
                {newIng.trim() && (
                  <Button size="sm" variant="ghost" onClick={addNewIngredient}>
                    Criar
                  </Button>
                )}
              </div>
            </fieldset>
            <TextArea label="Modo de preparo (uma etapa por linha)" value={f.steps} onChange={set('steps')} rows={4} />
            <TextArea label="Outros links (um por linha: nome | link)" value={f.links} onChange={set('links')} rows={2} />
          </>
        )}
        <TextArea label="Observações" value={f.notes} onChange={set('notes')} rows={2} />
        <div className="flex justify-end gap-2">
          {!item && <FlowAnother flow={flow} />}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!f.name.trim()}>
            {item ? 'Salvar' : 'Criar'}
          </Button>
        </div>
      </form>
      <ItemPicker food={food} open={picking} onClose={() => setPicking(false)} title={asSpice ? 'Temperos da Biblioteca' : 'Ingredientes da Biblioteca'} filter={(i) => i.id !== item?.id && i.kind !== 'montagem' && forRecipe(food, asSpice)(i)} start="biblioteca" onPick={(ids) => setIngs((s) => putInRecipe(food, s, ids, asSpice))} />
    </>
  )
}

/** Conferir a baixa no estoque: nada sai sem ela confirmar, e dá para mudar cada quantidade. */
export function ConsumeDialog({ food, rows, open, onClose, title, refId, note, portions, onDone }: { food: Food; rows: { itemId: string; qty: number; unit: string | null }[]; open: boolean; onClose: () => void; title: string; refId: string; note: string; portions?: number | null; onDone?: () => void }) {
  return open ? <ConsumeForm food={food} rows={rows} onClose={onClose} title={title} refId={refId} note={note} portions={portions} onDone={onDone} /> : null
}
/** Quanto sai do estoque de cada coisa, na medida do estoque. O que não dá para converter (1 xícara de um produto em kg) fica em branco para ela dizer. */
export function outRow(food: Food, r: { itemId: string; qty: number; unit: string | null }) {
  const it = food.byId.get(r.itemId)
  const q = it ? itemQty(r.qty, r.unit, it) : r.qty
  return { itemId: r.itemId, unit: it?.unit ?? r.unit, txt: q ? numIn(q) : '', hint: q == null && r.qty ? `a receita pede ${fmtQty(r.qty, r.unit)}` : null }
}
/** “Deu quantas porções?”: é com isso que o app aprende quanto cada produto rende. */
export const PortionsInput = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <label className="fd-use fd-gave">
    <span>
      <b>Deu quantas porções?</b> <small className="text-muted">Assim o app aprende quanto rende.</small>
    </span>
    <input aria-label="Deu quantas porções?" value={value} inputMode="decimal" onChange={(e) => onChange(e.target.value)} />
  </label>
)
function ConsumeForm({ food, rows, onClose, title, refId, note, portions, onDone }: { food: Food; rows: { itemId: string; qty: number; unit: string | null }[]; onClose: () => void; title: string; refId: string; note: string; portions?: number | null; onDone?: () => void }) {
  const [vals, setVals] = useState(() => rows.filter((r) => !isLoose(food.byId.get(r.itemId) ?? {})).map((r) => ({ ...outRow(food, r), on: true })))
  const [gave, setGave] = useState(numIn(portions))
  const learns = vals.some((v) => food.byId.get(v.itemId)?.kind !== 'produto')
  return (
    <Dialog accent="#2f7a55" open onOpenChange={(o) => !o && onClose()} title={title} description="Confira o que realmente usou. Só sai do estoque o que estiver marcado.">
      <div className="flex flex-col gap-2">
        {vals.length ? (
          vals.map((v, i) => {
            const it = food.byId.get(v.itemId)
            return (
              <label key={v.itemId + i} className="fd-use">
                <input type="checkbox" checked={v.on} onChange={(e) => setVals((s) => s.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))} />
                <span className="truncate font-semibold">{it?.name}</span>
                <input aria-label={`Quanto usou de ${it?.name ?? ''}`} value={v.txt} inputMode="decimal" onChange={(e) => setVals((s) => s.map((x, j) => (j === i ? { ...x, txt: e.target.value } : x)))} />
                <span className="text-sm text-muted">
                  {[v.unit && unitWord(num(v.txt) ?? 0, v.unit), `tem ${it ? stockText(it) : '—'}`, v.hint].filter(Boolean).join(', ')}
                </span>
              </label>
            )
          })
        ) : (
          <p className="m-0 text-sm text-muted">{rows.length ? 'Nada para medir: o que vai aqui é só “tem ou acabou”.' : 'Esta preparação ainda não tem ingredientes com quantidade.'}</p>
        )}
        {learns && <PortionsInput value={gave} onChange={setGave} />}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Não dar baixa
          </Button>
          <Button
            disabled={!vals.some((v) => v.on)}
            onClick={() => {
              food.consume(vals.filter((v) => v.on).map((v) => ({ itemId: v.itemId, qty: num(v.txt) ?? 0 })), refId, note, num(gave))
              onDone?.()
              onClose()
            }}
          >
            <Check aria-hidden className="h-4 w-4" /> Dar baixa
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** − e + do estoque (ajuste, fica no histórico). */
export function StockStepper({ food, it }: { food: Food; it: FoodItem }) {
  const step = it.unit && /^(g|ml)$/i.test(it.unit) ? 100 : 1
  if (isLoose(it)) {
    const has = (it.stock ?? 0) > 0
    return (
      <button
        type="button"
        className="fd-loose"
        aria-label={has ? `${it.name} acabou` : `Tem ${it.name} em casa`}
        onClick={() => {
          food.moveStock(it, has ? -(it.stock ?? 0) : 1, 'ajuste')
          if (has && !food.toBuy.some((s) => s.itemId === it.id)) food.addToMarket([{ itemId: it.id, unit: it.unit ?? null, need: 0, buy: 1, sources: [{ t: 'estoque', id: it.id, label: 'Estoque' }] }], food.nextList?.id ?? null)
        }}
      >
        {has ? 'Acabou' : 'Já tem'}
      </button>
    )
  }
  return (
    <span className="fd-step">
      <button type="button" aria-label={`Tirar ${step} de ${it.name}`} onClick={() => food.moveStock(it, -Math.min(step, Math.max(0, it.stock ?? 0)) || -0, 'ajuste')} disabled={(it.stock ?? 0) <= 0}>
        <Minus aria-hidden />
      </button>
      <button type="button" aria-label={`Pôr ${step} em ${it.name}`} onClick={() => food.moveStock(it, step, 'ajuste')}>
        <Plus aria-hidden />
      </button>
    </span>
  )
}

/** Registrar uma compra de verdade (vai para o histórico de preços e soma ao estoque). */
export function PurchaseDialog({ food, it, open, onClose }: { food: Food; it: FoodItem; open: boolean; onClose: () => void }) {
  const [qty, setQty] = useState('')
  const [unit, setUnit] = useState(packInfo(it)?.name ?? it.unit ?? '')
  const [price, setPrice] = useState('')
  const [store, setStore] = useState('')
  const [day, setDay] = useState(todayISO())
  if (!open) return null
  return (
    <Dialog accent="#2f7a55" open onOpenChange={(o) => !o && onClose()} title={`Compra de ${it.name}`}>
      <div className="grid gap-3 tablet:grid-cols-2">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Quantidade" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" autoFocus />
          <UnitField value={unit} onChange={setUnit} />
        </div>
        <TextField label="Valor pago (R$)" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
        <TextField label="Estabelecimento" value={store} onChange={(e) => setStore(e.target.value)} />
        <TextField label="Data" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={!(num(qty) && num(qty)! > 0)}
          onClick={() => {
            const n = intoStock(num(qty)!, unit, it)
            if (n.unit) food.updateItem.mutate({ id: it.id, patch: { unit: n.unit } })
            food.moveStock(it, n.qty, 'compra', { price: num(price), store: store.trim() || null, day })
            onClose()
          }}
        >
          Registrar compra
        </Button>
      </div>
    </Dialog>
  )
}

export function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} aria-label={label}>
      <Trash2 aria-hidden className="h-4 w-4" /> Excluir
    </Button>
  )
}
