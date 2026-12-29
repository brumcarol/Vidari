import { useMemo, useState, type CSSProperties } from 'react'
import { Plus } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import type { FoodItem, MealSlot } from '@/domain/entities'
import { consolidate, dishAsRecipe, fmtQty, isProduct, isRecipe, lacks, madeWith, MEAL_SLOT_LABELS, needsOf, PLAN_SLOTS, prepCategory, recipeRole, round } from '@/domain/food'
import { autoName, BUILDS, defaultMeasure, DRINK_CATS, DRINK_COLORS, FILLINGS, measureStart, MEASURES, measureStep, partsFor, sidesOf, type BuildSide, type Measure } from '@/domain/meal-build'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { DayPicker } from '../common/DayPicker'
import { SearchBox } from '../common/SearchBox'
import { CountChips } from '../common/Toolbar'
import { Photo } from '../explore/PhotoField'
import { FoodItemDialog, ItemPicker } from './parts'
import { symbolOf } from './Shapes'
import type { Food } from './useFood'

const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const wd = (iso: string) => WD[new Date(`${iso}T12:00:00`).getDay()]!

/** O que diz embaixo do nome: se tem em casa (o próprio item ou os ingredientes dele). */
function stockWord(food: Food, it: FoodItem): { text: string; bad: boolean } | null {
  const rows = isProduct(it) ? [{ itemId: it.id, need: 0, unit: it.unit ?? null }] : consolidate(needsOf(it, it.servings || 1, food.byId, { t: 'receita', id: it.id, label: it.name }))
  const tracked = rows.map((r) => ({ r, ing: food.byId.get(r.itemId) })).filter((x) => x.ing?.stock != null)
  if (!tracked.length) return null
  const out = tracked.filter((x) => (x.ing!.stock ?? 0) <= 0 || (x.r.need > 0 && lacks(x.ing, x.r.need, x.r.unit)))
  return !out.length ? { text: 'tem em casa', bad: false } : isProduct(it) ? { text: 'acabou', bad: true } : { text: `falta ${out.length} ${out.length === 1 ? 'item' : 'itens'}`, bad: true }
}
const Pic = ({ food, it, className }: { food: Food; it: FoodItem; className?: string }) => (
  <span className={cn('mb-pic', className)} aria-hidden>
    {it.photo ? <Photo src={it.photo} alt="" fallback={<i>{symbolOf(food, it)}</i>} /> : <i>{symbolOf(food, it)}</i>}
  </span>
)
const SIDE_LABEL: Record<BuildSide, string> = { prato: 'No prato', comer: 'Para comer', beber: 'Para beber' }
const YOURS: Partial<Record<MealSlot, string>> = { cafe: 'Seu café', lanche: 'Seu lanche' }
const PREP_CAT: Record<string, string> = { 'c-recheio': 'proteina', 'c-trecheio': 'proteina', 'c-molho': 'molho' }

/**
 * Montar prato: cada parte sai da Biblioteca ou das Receitas, e várias receitas podem formar um prato só. No café e no lanche (30/12)
 * dá para montar o de comer e o de beber. Abre na Biblioteca, em Receitas e em cada refeição do planejamento.
 */
export function Builder({ food, onClose, onOpen, start }: { food: Food; onClose: () => void; onOpen: (id: string) => void; start?: { day: string; slot: MealSlot } }) {
  const [slot, setSlot] = useState<MealSlot>(start?.slot ?? 'almoco')
  const [day, setDay] = useState(start?.day ?? todayISO())
  const [tab, setTab] = useState<BuildSide>('comer')
  const [types, setTypes] = useState<Record<BuildSide, string>>({ prato: 'Tradicional', comer: 'Sanduíche', beber: 'Vitamina' })
  const [sel, setSel] = useState<Record<BuildSide, Record<string, string[]>>>({ prato: {}, comer: {}, beber: {} })
  const [qtys, setQtys] = useState<Record<string, Measure>>({})
  const [names, setNames] = useState<Record<BuildSide, string>>({ prato: '', comer: '', beber: '' })
  const [people, setPeople] = useState<number | null>(null)
  const [from, setFrom] = useState<'tudo' | 'biblioteca' | 'receitas'>('tudo')
  const [q, setQ] = useState('')
  const [more, setMore] = useState<string | null>(null)
  const [newWay, setNewWay] = useState<{ it: FoodItem; role: string; group: string[] } | null>(null)
  const [asRecipe, setAsRecipe] = useState(false)
  const sides = sidesOf(slot)
  const servings = people ?? (sides.length > 1 ? 1 : 2)
  const side: BuildSide = sides.length > 1 ? tab : 'prato'
  const steps = BUILDS[side][types[side]]!
  const picks = sel[side]
  const setPicks = (fn: (x: Record<string, string[]>) => Record<string, string[]>) => setSel((s) => ({ ...s, [side]: fn(s[side]) }))
  const spots = useMemo(() => new Map(food.items.map((it) => [it.id, food.placesOf(it)])), [food])
  /** entra nesta parte? O recheio aceita também o jeito de preparar de uma proteína (frango desfiado) */
  const fits = (it: FoodItem, role: string) => !!spots.get(it.id)?.includes(role) || (FILLINGS.includes(role) && isRecipe(it) && food.roleOf(it) === 'proteina')
  const measure = (id: string): Measure => {
    const it = food.byId.get(id)
    return qtys[id] ?? (it ? defaultMeasure(it) : { n: 1, u: 'porção' })
  }
  const setN = (id: string, m: Measure, s: BuildSide) => (m.n > 0 ? setQtys((x) => ({ ...x, [id]: m })) : setSel((x) => ({ ...x, [s]: Object.fromEntries(Object.entries(x[s]).map(([k, l]) => [k, l.filter((y) => y !== id)])) })))
  /** Um produto (peito de frango) com os jeitos de preparar que servem nesta parte e as receitas completas que saem dele. */
  const ways = (it: FoodItem, role: string) => {
    if (!isProduct(it)) return { prep: [], full: [] }
    const m = madeWith(it.id, food.items)
    return { prep: m.prep.map((p) => p.it).filter((r) => fits(r, role)), full: side === 'prato' ? [...m.full, ...m.prep].map((x) => x.it).filter((r) => r.kind === 'preparo' && food.roleOf(r) === 'inteiro') : [] }
  }
  /** Troca o produto pelo jeito escolhido (ou volta para ele mesmo). */
  const setWay = (role: string, group: string[], id: string) => setPicks((x) => ({ ...x, [role]: [...new Set((x[role] ?? []).map((y) => (group.includes(y) ? id : y)))] }))
  /** A receita completa vale o prato inteiro: vira a escolha, e o resto que combina continua. */
  const whole = (id: string) => {
    const main = steps[0]!.role
    setPicks((x) => ({ ...Object.fromEntries(BUILDS.prato['Prato inteiro']!.map((s) => [s.role, s.role === main ? [] : (x[s.role] ?? [])])), inteiro: [id] }))
    setTypes((t) => ({ ...t, prato: 'Prato inteiro' }))
  }
  /** O que está escolhido de cada lado, na ordem das partes e sem repetir. */
  const chosenOf = (s: BuildSide) => {
    const seen = new Set<string>()
    return BUILDS[s][types[s]]!.flatMap((st) => (sel[s][st.role] ?? []).filter((id) => food.byId.has(id) && !seen.has(id) && !!seen.add(id)).map((id) => ({ id, role: st.role, name: food.byId.get(id)!.name })))
  }
  const built = sides.map((s) => {
    const chosen = chosenOf(s)
    // uma coisa já pronta sozinha não vira montagem: vai ela mesma para a refeição
    const alone = s !== 'prato' && types[s] === 'Já pronto' && chosen.length === 1
    return { s, type: types[s], chosen, alone, ok: BUILDS[s][types[s]]!.every((st) => (sel[s][st.role]?.length ?? 0) >= st.min), auto: autoName(s, types[s], chosen) }
  })
  const full = built.filter((b) => b.chosen.length)
  const ok = full.length > 0 && full.every((b) => b.ok)
  const partsOf = (b: (typeof built)[number]) => partsFor(b.chosen.map(({ id, role }) => ({ id, role })), measure, servings)
  const missing = consolidate(full.flatMap((b) => needsOf({ kind: 'montagem', parts: partsOf(b), servings, ingredients: [], steps: [] } as unknown as FoodItem, servings, food.byId, { t: 'refeicao', id: null, label: '' }))).filter((n) => lacks(food.byId.get(n.itemId), n.need, n.unit))
  const save = (b: (typeof built)[number]): string => {
    const m = { kind: 'montagem' as const, parts: partsOf(b), servings, ingredients: [], steps: [], links: [], uses: [], favorite: false, position: Date.now() }
    const drink = b.s === 'beber' ? DRINK_CATS[b.type] : undefined
    const name = (names[b.s].trim() || b.auto || 'Meu prato').slice(0, 200)
    if (asRecipe) return food.insertItem.mutate({ ...m, ...dishAsRecipe(m, food.byId), ...(b.s === 'prato' ? {} : { category: drink?.recipe ?? 'receitas:lanche' }), name } as never)
    return food.insertItem.mutate({ ...m, name, category: drink && food.foodCats.some((c) => c.id === drink.cat) ? drink.cat : null } as never)
  }
  const plan = () => {
    const add = full.map((b) => (b.alone ? { id: b.chosen[0]!.id, servings: measure(b.chosen[0]!.id).u === 'porção' ? measure(b.chosen[0]!.id).n * servings : servings, role: b.s as 'comer' | 'beber' } : { id: save(b), servings, role: b.s === 'prato' ? null : b.s }))
    const m = food.meals.find((x) => x.day === day && x.slot === slot)
    if (m) food.updateMeal.mutate({ id: m.id, patch: { items: [...m.items, ...add] } })
    else food.insertMeal.mutate({ day, slot, items: add, done: false, stockDone: false, position: Date.now() })
    onClose()
  }
  const thing = asRecipe ? 'receita' : 'montagem'
  const plate = full.filter((b) => b.s !== 'beber').flatMap((b) => b.chosen)
  const glass = built.find((b) => b.s === 'beber')
  const inGlass = (glass?.chosen ?? []).filter((c) => !['b-base', 'b-leite'].includes(c.role)).slice(0, 3)
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} accent="#2f7a55" title="Montar prato" wide>
      <div className="mb">
        <div className="mb-pills" role="group" aria-label="Horário">
          {PLAN_SLOTS.map((s) => (
            <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(s)}>
              {MEAL_SLOT_LABELS[s]}
            </button>
          ))}
        </div>
        <div className="mb-build">
          <div className="min-w-0">
            {sides.length > 1 && (
              <div className="mb-two" role="tablist" aria-label="O que montar">
                {built.map((b) => (
                  <button key={b.s} type="button" role="tab" aria-selected={side === b.s} onClick={() => setTab(b.s)}>
                    {SIDE_LABEL[b.s]} {b.chosen.length > 0 && <small>{b.chosen.length} {b.chosen.length === 1 ? 'item' : 'itens'}</small>}
                  </button>
                ))}
              </div>
            )}
            <div className="mb-pills" role="group" aria-label="Tipo de prato">
              {Object.keys(BUILDS[side]).map((t) => (
                <button key={t} type="button" aria-pressed={types[side] === t} onClick={() => types[side] !== t && (setTypes((x) => ({ ...x, [side]: t })), setPicks(() => ({})))}>
                  {t}
                </button>
              ))}
            </div>
            <div className="fd-from">
              <CountChips label="De onde" value={from} onChange={setFrom} options={[{ value: 'tudo', label: 'Tudo' }, { value: 'biblioteca', label: 'Biblioteca' }, { value: 'receitas', label: 'Receitas' }]} />
              <SearchBox className="tb-search" label="Buscar para o prato" value={q} onChange={setQ} />
            </div>
            {steps.map((s) => {
              const picked = picks[s.role] ?? []
              const all = food.items.filter((it) => it.kind !== 'montagem' && it.kind !== 'produto' && (fits(it, s.role) || picked.includes(it.id)) && (from === 'tudo' || isRecipe(it) === (from === 'receitas')) && matchesQuery(it.name, q))
              const w = new Map(all.filter(isProduct).map((it) => [it.id, ways(it, s.role)]))
              // o jeito de preparar aparece dentro do produto; na busca e em Receitas, solto
              const inside = new Set(q || from !== 'tudo' ? [] : [...w.values()].flatMap((x) => x.prep.map((p) => p.id)))
              const pool = all.filter((it) => !inside.has(it.id))
              const open = pool.filter((it) => w.has(it.id) && [it.id, ...w.get(it.id)!.prep.map((p) => p.id)].some((id) => picked.includes(id)) && (side === 'prato' || w.get(it.id)!.prep.length > 0))
              return (
                <section key={s.role} className="mb-step" aria-label={s.label}>
                  <h3>
                    {s.label} <i>{s.hint}</i>
                  </h3>
                  {pool.length ? (
                    <div className="mb-pick">
                      {pool.map((it) => {
                        const prep = w.get(it.id)?.prep ?? []
                        const group = [it.id, ...prep.map((p) => p.id)]
                        const cur = group.find((id) => picked.includes(id))
                        const way = prep.find((p) => p.id === cur)
                        const stock = stockWord(food, it)
                        const m = cur ? measure(cur) : null
                        return (
                          <button key={it.id} type="button" className="mb-pc" aria-pressed={!!cur} onClick={() => setPicks((x) => ({ ...x, [s.role]: cur ? (x[s.role] ?? []).filter((y) => !group.includes(y)) : [...(x[s.role] ?? []), it.id] }))}>
                            <Pic food={food} it={way ?? it} />
                            <b>{it.name}</b>
                            <small className={cn(!m && stock?.bad && 'is-bad')}>{m ? [way?.name, fmtQty(m.n, m.u)].filter(Boolean).join(', ') : prep.length ? `${prep.length} ${prep.length === 1 ? 'jeito' : 'jeitos'} de preparar` : (stock?.text ?? (isRecipe(it) ? 'receita' : 'biblioteca'))}</small>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="m-0 text-sm text-muted">{q ? 'Nada com esse nome aqui.' : 'Nada aqui ainda. Escolha da Biblioteca, e fica aparecendo.'}</p>
                  )}
                  {open.map((it) => {
                    const { prep, full: whole0 } = w.get(it.id)!
                    const group = [it.id, ...prep.map((p) => p.id)]
                    return (
                      <div key={it.id} className="fd-ways" role="group" aria-label={`Como preparar ${it.name}`}>
                        <h4>{it.name}: como vai preparar?</h4>
                        <div>
                          {[it, ...prep].map((p) => (
                            <button key={p.id} type="button" aria-pressed={picked.includes(p.id)} onClick={() => setWay(s.role, group, p.id)}>
                              <Pic food={food} it={p} className="is-sm" />
                              <span>
                                <b>{p.id === it.id ? 'Simples' : p.name}</b>
                                <small>{p.id === it.id ? 'sem receita' : p.minutes ? `${p.minutes} min` : 'receita'}</small>
                              </span>
                            </button>
                          ))}
                        </div>
                        <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => setNewWay({ it, role: s.role, group })}>
                          <Plus aria-hidden /> Jeito de preparar
                        </Button>
                        {whole0.length > 0 && (
                          <>
                            <h4>Ou uma receita completa</h4>
                            <div>
                              {whole0.map((p) => (
                                <button key={p.id} type="button" onClick={() => whole(p.id)}>
                                  <Pic food={food} it={p} className="is-sm" />
                                  <span>
                                    <b>{p.name}</b>
                                    <small>o prato inteiro</small>
                                  </span>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })}
                  <button type="button" className="fd-more" aria-label={`Escolher outro em ${s.label}`} onClick={() => setMore(s.role)}>
                    <Plus aria-hidden /> Outro
                  </button>
                </section>
              )
            })}
          </div>
          <aside className="mb-side" aria-label="Seu prato">
            <h3>{YOURS[slot] ?? 'Seu prato'}</h3>
            <div className="mb-art" aria-hidden>
              <div className="mb-plate">
                {plate.slice(0, 6).map((c) => (
                  <Pic key={c.id} food={food} it={food.byId.get(c.id)!} />
                ))}
              </div>
              {glass && (
                <div className="mb-glass" style={{ '--h': glass.chosen.length ? `${Math.min(88, 45 + glass.chosen.length * 13)}%` : '0%', '--c': DRINK_COLORS[glass.type] } as CSSProperties}>
                  {inGlass.map((c) => (
                    <i key={c.id}>{symbolOf(food, food.byId.get(c.id)!)}</i>
                  ))}
                </div>
              )}
            </div>
            <div className="mb-people">
              <b>Porções</b>
              <div className="fd-seg" role="group" aria-label="Porções do prato">
                {[1, 2, 3, 4].map((n) => (
                  <button key={n} type="button" aria-pressed={servings === n} onClick={() => setPeople(n)}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
            {built.map((b) => (
              <div key={b.s} role="group" aria-label={SIDE_LABEL[b.s]}>
                <h4>
                  {SIDE_LABEL[b.s]}
                  {servings > 1 && b.chosen.length > 0 && ' (para cada porção)'}
                </h4>
                {b.chosen.length ? (
                  <ul className="mb-list">
                    {b.chosen.map((c) => {
                      const m = measure(c.id)
                      const product = isProduct(food.byId.get(c.id)!)
                      return (
                        <li key={c.id}>
                          <button type="button" className="mb-name" onClick={() => onOpen(c.id)}>
                            {c.name}
                          </button>
                          <span className="mb-q">
                            <button type="button" aria-label={`Menos ${c.name}`} onClick={() => setN(c.id, { ...m, n: round(m.n - measureStep(m.u), 2) }, b.s)}>
                              −
                            </button>
                            {product ? (
                              <select aria-label={`Quanto de ${c.name}`} value={m.u} onChange={(e) => setN(c.id, { n: measureStart(e.target.value), u: e.target.value }, b.s)}>
                                {[...new Set([m.u, ...MEASURES])].map((u) => (
                                  <option key={u} value={u}>
                                    {fmtQty(u === m.u ? m.n : measureStart(u), u)}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span>{fmtQty(m.n, m.u)}</span>
                            )}
                            <button type="button" aria-label={`Mais ${c.name}`} onClick={() => setN(c.id, { ...m, n: round(m.n + measureStep(m.u), 2) }, b.s)}>
                              +
                            </button>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="m-0 text-sm text-muted">{sides.length > 1 ? 'Nada ainda. Pode deixar sem.' : 'Nada ainda.'}</p>
                )}
              </div>
            ))}
            {missing.length > 0 && <p className="m-0 text-sm text-muted">Falta no estoque: {[...new Set(missing.map((m) => food.byId.get(m.itemId)?.name))].join(', ')}</p>}
            {full.filter((b) => !b.alone).map((b) => (
              <label key={b.s} className="pill-f">
                {b.s === 'prato' ? 'Nome da montagem' : b.s === 'comer' ? 'Nome da comida' : 'Nome da bebida'}
                <input value={names[b.s]} maxLength={200} onChange={(e) => setNames((x) => ({ ...x, [b.s]: e.target.value }))} placeholder={b.auto} />
              </label>
            ))}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={asRecipe} onChange={(e) => setAsRecipe(e.target.checked)} /> Guardar como receita
            </label>
            <DayPicker label="Dia" value={day} onChange={setDay} text={`${wd(day)}, ${dm(day)}`} />
            <Button className="w-full" disabled={!ok} onClick={plan}>
              Salvar e pôr no planejamento
            </Button>
            <Button variant="secondary" className="w-full" disabled={!ok || full.every((b) => b.alone)} onClick={() => (full.filter((b) => !b.alone).forEach(save), onClose())}>
              Salvar {thing}
            </Button>
            {!ok && <p className="m-0 text-center text-xs text-muted">{full.length ? `Falta escolher: ${full.flatMap((b) => BUILDS[b.s][b.type]!.filter((st) => (sel[b.s][st.role]?.length ?? 0) < st.min).map((st) => st.label)).join(', ')}.` : 'Escolha alguma coisa para salvar.'}</p>}
          </aside>
        </div>
      </div>
      <FoodItemDialog
        food={food}
        open={!!newWay}
        onClose={() => setNewWay(null)}
        onCreated={(id, category) => newWay && (recipeRole({ category }) === (PREP_CAT[newWay.role] ?? newWay.role)) && setWay(newWay.role, newWay.group, id)}
        preset={newWay ? { kind: 'preparo', category: prepCategory(PREP_CAT[newWay.role] ?? newWay.role, newWay.it.marketCat), ingredients: [{ id: newWay.it.id, unit: newWay.it.unit }] as FoodItem['ingredients'] } : undefined}
      />
      <ItemPicker
        food={food}
        open={!!more}
        onClose={() => setMore(null)}
        title={`Escolher: ${steps.find((s) => s.role === more)?.label ?? ''}`}
        filter={(it) => it.kind !== 'montagem' && it.kind !== 'produto'}
        chosen={more ? (picks[more] ?? []) : []}
        onPick={(ids) => {
          if (!more) return
          // o que ela põe numa parte passa a aparecer nela
          food.addPlace(ids.filter((id) => !spots.get(id)?.includes(more)), more)
          setPicks((x) => ({ ...x, [more]: [...new Set([...(x[more] ?? []), ...ids])] }))
        }}
      />
    </Dialog>
  )
}
