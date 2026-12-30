import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, SelectField, TextArea, TextField } from '@/design-system/components'
import type { FoodIngredient, FoodItem } from '@/domain/entities'
import { cookUnit, fmtQty, isBaseRecipeCat, isProduct, prepCategory, recipeRole, recipeTypes, videoOf, type RecipeType } from '@/domain/food'
import { findNamed, guessCats, parseIngredient } from '@/domain/kitchen'
import { cn } from '@/lib/cn'
import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { PhotoField } from '../explore/PhotoField'
import { forRecipe, ItemPicker, num, numIn, putInRecipe } from './parts'
import { symbolOf } from './Shapes'
import type { Food } from './useFood'

const HOME_UNITS = ['colher', 'xícara', 'un', 'g', 'kg', 'ml', 'L', 'pote']
/** Os tipos por momento, para achar rápido. */
const MOMENTS: { label: string; groups: string[] }[] = [
  { label: 'Almoço e jantar', groups: ['proteina', 'acompanhamento', 'legume', 'massa', 'molho', 'salada', 'principal', 'entrada'] },
  { label: 'Café e lanche', groups: ['cafe', 'vitamina', 'suco', 'sanduiche', 'tapioca', 'lanche'] },
  { label: 'Doces', groups: ['bolo', 'sobremesa'] },
  { label: 'Para guardar e usar em outra receita', groups: ['caseiro'] },
]
export const recipeMoments = () => {
  const types = recipeTypes()
  const rows = MOMENTS.map((m) => ({ label: m.label, types: m.groups.flatMap((g) => types.filter((t) => t.group === g)) }))
  const own = types.filter((t) => !isBaseRecipeCat(t.group))
  return own.length ? [...rows, { label: 'Suas categorias', types: own }] : rows
}
/** O que perguntar sobre quanto rende, em cada tipo. */
const yieldAsk = (t: RecipeType | undefined): { label: string; start: string; hint?: string } =>
  t?.group === 'caseiro' ? { label: 'Rende quanto', start: '', hint: 'ex.: 20' } : t?.drink ? { label: 'Para quantos copos', start: '1' } : t?.id === 'bolo-um' ? { label: 'Quantas unidades', start: '1' } : t?.group === 'bolo' ? { label: 'Quantas unidades ou pedaços', start: '', hint: 'ex.: 12' } : { label: 'Para quantas pessoas', start: '2' }

/** Cadastrar receita (30/12, prévia aprovada): o tipo primeiro, só os campos dele, os ingredientes escritos do jeito dela, e o resto em Mais detalhes. */
export function RecipeFormBody({ food, onClose, item, preset, onCreated }: { food: Food; onClose: () => void; item: FoodItem | null; preset: Partial<FoodItem>; onCreated?: (id: string, category: string | null) => void }) {
  const flow = useCreateFlow()
  const base = { ...preset, ...(item ?? {}) } as Partial<FoodItem>
  const typeOf = (c: string | null | undefined) => recipeTypes().find((t) => `receitas:${t.id}` === c)
  const firstVideo = (base.links ?? []).find((l) => videoOf(l.url))
  const [category, setCategory] = useState(base.category ?? 'receitas')
  const type = typeOf(category)
  const ask = yieldAsk(type)
  const home = type?.group === 'caseiro'
  // quem já sabe o tipo (editar, “nova receita de frango”) não precisa ver todos
  const [open, setOpen] = useState(!item && !typeOf(category))
  const [name, setName] = useState(base.name ?? '')
  const [rende, setRende] = useState<string | null>(item || base.servings ? numIn(base.servings ?? 2) : null)
  const [unit, setUnit] = useState(base.unit ?? 'colher')
  const [minutes, setMinutes] = useState(base.minutes == null ? '' : String(base.minutes))
  const [ings, setIngs] = useState<FoodIngredient[]>(base.ingredients ?? [])
  const [text, setText] = useState('')
  const [told, setTold] = useState('')
  const [steps, setSteps] = useState((base.steps ?? []).join('\n'))
  const [photo, setPhoto] = useState<string[]>(base.photo ? [base.photo] : [])
  const [video, setVideo] = useState(firstVideo?.url ?? '')
  const [f, setF] = useState({ description: base.description ?? '', yieldText: base.yieldText ?? '', glasses: base.glasses == null ? '' : String(base.glasses), difficulty: base.difficulty ?? '', links: (base.links ?? []).filter((l) => l !== firstVideo).map((l) => (l.label ? `${l.label} | ${l.url}` : l.url)).join('\n'), notes: base.notes ?? '' })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  const [picking, setPicking] = useState<'ingrediente' | 'tempero' | null>(null)

  // em bebida, doce e feito em casa não existe “tempero”
  const spices = !type || !(type.drink || ['caseiro', 'bolo', 'sobremesa'].includes(type.group))
  const part = recipeRole({ category })
  const meal = !!part && category.startsWith('receitas')
  const main = meal && part !== 'inteiro' ? (ings.find((g) => { const it = food.byId.get(g.id); return !!it && isProduct(it) && !food.isSpice(g) })?.id ?? '') : ''
  const setMain = (id: string) => {
    if (!id) return setCategory('receitas:principal')
    const p = food.byId.get(id)
    setIngs((s) => [s.find((g) => g.id === id) ?? { id, qty: null, unit: p?.unit ?? null }, ...s.filter((g) => g.id !== id)])
    if (!part || part === 'inteiro') setCategory(prepCategory(food.catOf(p?.category)?.role, p?.marketCat))
  }
  const pool = food.items.filter((i) => i.id !== item?.id && i.kind !== 'montagem' && i.kind !== 'produto')
  const said = parseIngredient(text)
  const found = text.trim() ? findNamed(said.name, pool) : { same: null, near: [] }
  const put = (id: string, label: string, spice?: boolean) => {
    setIngs((s) => (s.some((x) => x.id === id) ? s.map((x) => (x.id === id && said.qty != null ? { ...x, qty: said.qty, unit: said.unit } : x)) : [...s, { id, qty: said.qty, unit: said.unit }]))
    setTold(`${label} entrou em ${spice ? 'Temperos' : 'Ingredientes'}.`)
    setText('')
  }
  /** O que ela escreveu: usa o que já tem na Biblioteca; se não tem, cadastra lá, já na categoria. */
  const add = () => {
    if (!said.name.trim()) return
    if (found.same) return put(found.same.id, found.same.name, food.isSpice({ id: found.same.id }))
    const cats = guessCats(said.name)
    const id = food.addProducts([{ name: said.name, cats }])[0]!
    put(id, said.name, cats.length === 1 && cats[0] === 'temperos')
  }
  const save = () => {
    const n = num(rende ?? ask.start)
    const data: Partial<FoodItem> = {
      kind: 'preparo',
      name: name.trim().slice(0, 200),
      category,
      photo: photo[0] ?? null,
      description: f.description.trim() || null,
      servings: n && n > 0 ? n : home ? 1 : 2,
      unit: home ? unit : (base.unit ?? null),
      minutes: minutes ? Math.max(0, Math.round(Number(minutes)) || 0) : null,
      yieldText: f.yieldText.trim() || null,
      glasses: f.glasses ? Math.max(0, Math.round(Number(f.glasses)) || 0) : null,
      difficulty: f.difficulty || null,
      steps: steps.split('\n').map((s) => s.trim()).filter(Boolean),
      links: [
        ...(video.trim() ? [{ label: 'Vídeo', url: video.trim().slice(0, 2000) }] : []),
        ...f.links.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
          const [a, b] = l.includes('|') ? l.split('|').map((x) => x.trim()) : ['', l]
          return { label: (a ?? '').slice(0, 120), url: (b ?? '').slice(0, 2000) }
        }),
      ],
      notes: f.notes.trim() || null,
      ingredients: ings,
    }
    if (item) {
      food.updateItem.mutate({ id: item.id, patch: data })
      return onClose()
    }
    const id = food.insertItem.mutate({ ...data, stock: null, parts: preset.parts ?? [], uses: [], favorite: false, position: Date.now() } as never)
    onCreated?.(id, category)
    return flow.after(id, onClose)
  }
  const row = (g: FoodIngredient, i: number) => {
    const it = food.byId.get(g.id)
    const change = (p: Partial<FoodIngredient>) => setIngs((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)))
    return (
      <div key={`${g.id}-${i}`} className="fd-ing-row">
        <span className="truncate font-semibold">
          {it && <span aria-hidden>{symbolOf(food, it)} </span>}
          {it?.name ?? 'Item excluído'}
        </span>
        <input aria-label={`Quantidade de ${it?.name ?? ''}`} value={numIn(g.qty)} inputMode="decimal" placeholder="a gosto" onChange={(e) => change({ qty: num(e.target.value), unit: cookUnit(g.unit ?? it?.unit, food.isSpice(g)) })} />
        <input aria-label={`Unidade de ${it?.name ?? ''}`} value={g.qty == null && !g.unit ? '' : cookUnit(g.unit ?? it?.unit, food.isSpice(g)) ?? ''} placeholder="un." onChange={(e) => change({ unit: e.target.value.slice(0, 20) || null })} />
        {(spices || food.isSpice(g)) && <button type="button" className={cn('chip', food.isSpice(g) && 'is-on')} aria-pressed={food.isSpice(g)} aria-label={`${it?.name ?? ''} é tempero nesta receita`} onClick={() => change({ spice: !food.isSpice(g) })}>
          tempero
        </button>}
        <button type="button" className="icon-btn" aria-label={`Tirar ${it?.name ?? ''}`} onClick={() => setIngs((s) => s.filter((_, j) => j !== i))}>
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>
    )
  }
  const hasMore = !!item && !!(photo.length || video || f.description || f.yieldText || f.glasses || f.difficulty || f.links || f.notes)
  return (
    <>
      <form className="rf" onSubmit={(e) => (e.preventDefault(), name.trim() && save())}>
        {open ? (
          <div className="rf-types">
            {recipeMoments().map((m) => (
              <div key={m.label} role="group" aria-label={m.label}>
                <h3>{m.label}</h3>
                <div className="mb-pills">
                  {m.types.map((t) => (
                    <button key={t.id} type="button" aria-pressed={category === `receitas:${t.id}`} onClick={() => (setCategory(`receitas:${t.id}`), setOpen(false))}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mb-pills">
            <button type="button" aria-pressed="true" aria-label={`Tipo: ${type?.label ?? 'Receita'}. Trocar`} onClick={() => setOpen(true)}>
              {type?.label ?? 'Receita'}
            </button>
            <button type="button" className="rf-link" onClick={() => setOpen(true)}>
              Trocar o tipo
            </button>
          </div>
        )}
        {home && <p className="m-0 text-sm text-muted">Você faz uma vez, guarda, e usa um pouco em cada receita. Quando fizer, o que rendeu entra no estoque.</p>}
        <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
          <TextField label={ask.label} value={rende ?? ask.start} onChange={(e) => setRende(e.target.value)} inputMode="decimal" placeholder={ask.hint} />
          {home && <SelectField label="Em" value={unit} onChange={(e) => setUnit(e.target.value)} options={[...new Set([unit, ...HOME_UNITS])].map((u) => ({ value: u, label: u === 'un' ? 'unidades' : fmtQty(2, u).replace('2 ', '') }))} />}
          <TextField label="Tempo (min)" value={minutes} onChange={(e) => setMinutes(e.target.value)} inputMode="numeric" placeholder="se souber" />
          {meal && <SelectField label="Feita com" className="fd-prepof" value={main} onChange={(e) => setMain(e.target.value)} options={[{ value: '', label: 'Nada só, é um prato completo' }, ...food.items.filter((x) => isProduct(x) && x.kind !== 'produto' && (x.id === main || food.marketCatOf(x.marketCat)?.group === 'alimentacao' || !x.marketCat)).sort((x, y) => x.name.localeCompare(y.name, 'pt-BR')).map((x) => ({ value: x.id, label: x.name }))]} />}
        </div>
        <section className="rf-ings">
          <h3>Ingredientes</h3>
          {ings.map((g, i) => !food.isSpice(g) && row(g, i))}
          {ings.some((g) => food.isSpice(g)) && (
            <div className="grid gap-2" role="group" aria-label="Temperos">
              <h3>Temperos</h3>
              {ings.map((g, i) => food.isSpice(g) && row(g, i))}
            </div>
          )}
          <div className="rf-add">
            <input className="input" value={text} onChange={(e) => (setText(e.target.value), setTold(''))} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} placeholder="Escreva: 2 dentes de alho" aria-label="Ingrediente novo" autoComplete="off" />
            <Button variant="secondary" disabled={!text.trim()} onClick={add}>
              Adicionar
            </Button>
          </div>
          {found.near.length > 0 && (
            <div className="rf-near" role="group" aria-label="Já tem na Biblioteca">
              <small>Já tem:</small>
              {found.near.map((i) => (
                <button key={i.id} type="button" className="chip" onClick={() => put(i.id, i.name, food.isSpice({ id: i.id }))}>
                  {i.name}
                </button>
              ))}
            </div>
          )}
          {told && <p className="m-0 text-sm text-muted" role="status">{told}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setPicking('ingrediente')}>
              <Plus aria-hidden className="h-4 w-4" /> Ingrediente
            </Button>
            {spices && (
              <Button variant="ghost" size="sm" onClick={() => setPicking('tempero')}>
                <Plus aria-hidden className="h-4 w-4" /> Tempero
              </Button>
            )}
          </div>
        </section>
        <TextArea label="Como fazer (um passo por linha)" value={steps} onChange={(e) => setSteps(e.target.value)} rows={4} />
        <details className="pf-more" open={hasMore || undefined}>
          <summary>
            Mais detalhes <small className="text-muted">foto, vídeo, dificuldade, observações</small>
          </summary>
          <div className="grid gap-3">
            <PhotoField label="Foto" value={photo} onChange={setPhoto} folder="alimentacao" max={1} />
            <TextField label="Vídeo (link do YouTube, Instagram ou TikTok)" value={video} onChange={(e) => setVideo(e.target.value)} inputMode="url" placeholder="https://" hint={video.trim() && !videoOf(video) ? 'Este link não é do YouTube, do Instagram ou do TikTok: ele fica em Links.' : undefined} />
            <TextArea label="Descrição" value={f.description} onChange={set('description')} rows={2} />
            <div className="grid gap-3 tablet:grid-cols-3">
              <SelectField label="Dificuldade" value={f.difficulty} onChange={set('difficulty')} options={[{ value: '', label: '—' }, { value: 'Fácil', label: 'Fácil' }, { value: 'Média', label: 'Média' }, { value: 'Difícil', label: 'Difícil' }]} />
              {/* escritos antes: continuam aqui para ela mudar ou apagar */}
              {base.yieldText && <TextField label="Rendimento" value={f.yieldText} onChange={set('yieldText')} />}
              {base.glasses != null && <TextField label="Copos / xícaras" value={f.glasses} onChange={set('glasses')} inputMode="numeric" />}
            </div>
            <TextArea label="Outros links (um por linha: nome | link)" value={f.links} onChange={set('links')} rows={2} />
            <TextArea label="Observações" value={f.notes} onChange={set('notes')} rows={2} />
          </div>
        </details>
        <div className="flex justify-end gap-2">
          {!item && <FlowAnother flow={flow} />}
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!name.trim()}>
            {item ? 'Salvar' : 'Criar'}
          </Button>
        </div>
      </form>
      <ItemPicker
        food={food}
        open={!!picking}
        onClose={() => setPicking(null)}
        title={picking === 'tempero' ? 'Temperos da Biblioteca' : 'Ingredientes da Biblioteca'}
        plain={picking === 'tempero'}
        start="biblioteca"
        filter={(i) => i.id !== item?.id && i.kind !== 'montagem' && (!spices || forRecipe(food, picking === 'tempero')(i))}
        onPick={(ids) => setIngs((s) => putInRecipe(food, s, ids, picking === 'tempero'))}
      />
    </>
  )
}
