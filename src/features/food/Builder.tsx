import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import type { FoodItem, MealSlot } from '@/domain/entities'
import { consolidate, dishAsRecipe, madeWith, isProduct, isRecipe, MEAL_SLOT_LABELS, needsOf, needsOfMeals, PLAN_SLOTS, portionsText, yieldShown, prepCategory, recipeRole } from '@/domain/food'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { DayPicker } from '../common/DayPicker'
import { SearchBox } from '../common/SearchBox'
import { CountChips } from '../common/Toolbar'
import { Cap, catInfo, FoodItemDialog, ItemPicker, Thumb } from './parts'
import { RecipeCover } from './Shapes'
import type { Food } from './useFood'

const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const wd = (iso: string) => WD[new Date(`${iso}T12:00:00`).getDay()]!

const BUILDS = {
  tradicional: [
    { role: 'proteina', label: 'Proteína', min: 1, hint: 'escolha pelo menos uma' },
    { role: 'acompanhamento', label: 'Acompanhamento', min: 1, hint: 'pelo menos um' },
    { role: 'legume', label: 'Legumes e vegetais', min: 1, hint: 'pelo menos um' },
    { role: 'molho', label: 'Molhos', min: 0, hint: 'se quiser' },
    { role: 'extra', label: 'Extras', min: 0, hint: 'se quiser' },
  ],
  massa: [
    { role: 'massa', label: 'Massa', min: 1, hint: 'pelo menos uma' },
    { role: 'molho', label: 'Molhos', min: 1, hint: 'um ou mais' },
    { role: 'proteina', label: 'Proteína', min: 1, hint: 'pelo menos uma' },
    { role: 'legume', label: 'Legumes', min: 0, hint: 'se quiser' },
    { role: 'extra', label: 'Extras', min: 0, hint: 'se quiser' },
  ],
  inteiro: [
    { role: 'inteiro', label: 'Receita do prato', min: 1, hint: 'o prato inteiro já pronto' },
    { role: 'acompanhamento', label: 'Acompanhamento', min: 0, hint: 'se quiser' },
    { role: 'legume', label: 'Legumes e vegetais', min: 0, hint: 'se quiser' },
    { role: 'molho', label: 'Molhos', min: 0, hint: 'se quiser' },
    { role: 'extra', label: 'Extras', min: 0, hint: 'se quiser' },
  ],
} as const
/** A parte principal de cada tipo de prato, que a receita completa já traz. */
const role0 = (t: keyof typeof BUILDS) => BUILDS[t][0].role as string
const TYPES = [['tradicional', 'Tradicional'], ['massa', 'Massa'], ['inteiro', 'Prato inteiro']] as const

/** “tem / acabou / falta” no cartão de escolher: olha o estoque do próprio item ou dos ingredientes dele. */
function StockTag({ food, it }: { food: Food; it: FoodItem }) {
  const rows = isProduct(it) ? [{ itemId: it.id, need: 0 }] : consolidate(needsOf(it, it.servings || 1, food.byId, { t: 'receita', id: it.id, label: it.name }))
  const tracked = rows.map((r) => ({ r, ing: food.byId.get(r.itemId) })).filter((x) => x.ing?.stock != null)
  if (!tracked.length) return null
  const out = tracked.filter((x) => (x.ing!.stock ?? 0) <= 0 || (x.r.need > 0 && x.ing!.stock! < x.r.need))
  const st = !out.length ? 'tem' : out.length === tracked.length && tracked.length === 1 ? 'acabou' : 'falta'
  return <span className={`fd-st is-${st}`}>{st === 'falta' ? `falta ${out.length}` : st}</span>
}

/** Montar prato: cada parte sai da Biblioteca ou das Receitas, e várias receitas podem formar um prato só. Abre na Biblioteca e em Receitas. */
export function Builder({ food, onClose, onOpen }: { food: Food; onClose: () => void; onOpen: (id: string) => void }) {
  const [type, setType] = useState<keyof typeof BUILDS>('tradicional')
  const [sel, setSel] = useState<Record<string, string[]>>({})
  const [servings, setServings] = useState(2)
  const [name, setName] = useState('')
  const [day, setDay] = useState(todayISO())
  const [slot, setSlot] = useState<MealSlot>('almoco')
  const steps = BUILDS[type]
  const [from, setFrom] = useState<'tudo' | 'biblioteca' | 'receitas'>('tudo')
  const [q, setQ] = useState('')
  const [more, setMore] = useState<string | null>(null)
  const [newWay, setNewWay] = useState<{ it: FoodItem; role: string; group: string[] } | null>(null)
  const roleOf = (it: FoodItem) => (isRecipe(it) ? recipeRole(it) : food.catOf(it.category)?.role)
  const flip = (role: string, id: string) => setSel((x) => ({ ...x, [role]: x[role]?.includes(id) ? x[role]!.filter((y) => y !== id) : [...(x[role] ?? []), id] }))
  /** Um produto (peito de frango) com os jeitos de preparar que servem nesta parte do prato e as receitas completas que saem dele. */
  const ways = (it: FoodItem, role: string) => {
    if (!isProduct(it)) return { prep: [], full: [] }
    const m = madeWith(it.id, food.items)
    return { prep: m.prep.map((p) => p.it).filter((r) => roleOf(r) === role), full: [...m.full, ...m.prep].map((x) => x.it).filter((r) => r.kind === 'preparo' && roleOf(r) === 'inteiro') }
  }
  /** Troca o produto pelo jeito escolhido (ou volta para ele mesmo). */
  const setWay = (role: string, group: string[], id: string) => setSel((x) => ({ ...x, [role]: [...new Set((x[role] ?? []).map((y) => (group.includes(y) ? id : y)))] }))
  /** A receita completa vale o prato inteiro: vira a escolha, e o resto que combina continua. */
  const whole = (id: string) => (setType('inteiro'), setSel((x) => ({ ...Object.fromEntries(BUILDS.inteiro.map((s) => [s.role, s.role === role0(type) ? [] : (x[s.role] ?? [])])), inteiro: [id] })))
  const chosen = steps.flatMap((s) => (sel[s.role] ?? []).map((id) => ({ id, role: s.role })))
  const ok = steps.every((s) => (sel[s.role]?.length ?? 0) >= s.min)
  const auto = chosen.map((c) => food.byId.get(c.id)?.name).filter(Boolean).slice(0, 4).join(', ')
  const montagem = useMemo(() => ({ kind: 'montagem' as const, parts: chosen, servings, ingredients: [], steps: [], links: [], uses: [], favorite: false, position: Date.now() }), [chosen, servings])
  const missing = consolidate(needsOfMeals([{ id: 'x', createdAt: '', updatedAt: '', day: todayISO(), slot: 'almoco', items: chosen.map((c) => ({ id: c.id, servings })), done: false, stockDone: false, position: 0 }], food.byId)).filter((n) => {
    const it = food.byId.get(n.itemId)
    return it?.stock != null && it.stock < n.need
  })
  const [asRecipe, setAsRecipe] = useState(false)
  const save = () => food.insertItem.mutate(asRecipe ? ({ ...montagem, ...dishAsRecipe(montagem, food.byId), name: (name.trim() || auto || 'Meu prato').slice(0, 200) } as never) : { ...montagem, name: (name.trim() || auto || 'Montagem').slice(0, 200), category: null } as never)
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} accent="#2f7a55" title="Montar prato" wide>
      <div className="fd-pills mb-3" role="group" aria-label="Tipo de prato">
        {TYPES.map(([t, label]) => (
          <button key={t} type="button" aria-pressed={type === t} onClick={() => (setType(t), setSel({}))}>
            {label}
          </button>
        ))}
      </div>
      <div className="fd-from">
        <CountChips label="De onde" value={from} onChange={setFrom} options={[{ value: 'tudo', label: 'Tudo' }, { value: 'biblioteca', label: 'Biblioteca' }, { value: 'receitas', label: 'Receitas' }]} />
        <SearchBox className="tb-search" label="Buscar para o prato" value={q} onChange={setQ} />
      </div>
      <div className="fd-build">
        <div className="min-w-0">
          {steps.map((s, i) => {
            const picked = sel[s.role] ?? []
            const all = food.items.filter((it) => it.kind !== 'montagem' && (roleOf(it) === s.role || picked.includes(it.id)) && (from === 'tudo' || isRecipe(it) === (from === 'receitas')) && matchesQuery(it.name, q))
            const w = new Map(all.filter(isProduct).map((it) => [it.id, ways(it, s.role)]))
            // o jeito de preparar aparece dentro do produto; na busca e em Receitas, solto
            const inside = new Set(q || from !== 'tudo' ? [] : [...w.values()].flatMap((x) => x.prep.map((p) => p.id)))
            const pool = all.filter((it) => !inside.has(it.id))
            const open = pool.filter((it) => w.has(it.id) && [it.id, ...w.get(it.id)!.prep.map((p) => p.id)].some((id) => picked.includes(id)))
            return (
              <section key={s.role} aria-label={s.label}>
                <p className="fd-step-t">
                  <span className="fd-n">{i + 1}</span> {s.label} <i>{s.hint}</i>
                </p>
                {pool.length ? (
                  <div className="fd-pick">
                    {pool.map((it) => {
                      const prep = w.get(it.id)?.prep ?? []
                      const group = [it.id, ...prep.map((p) => p.id)]
                      const cur = group.find((id) => picked.includes(id))
                      const way = prep.find((p) => p.id === cur)
                      return (
                        <button key={it.id} type="button" className={cn('fd-pc', cur && 'is-on')} aria-pressed={!!cur} onClick={() => (cur ? setSel((x) => ({ ...x, [s.role]: (x[s.role] ?? []).filter((y) => !group.includes(y)) })) : flip(s.role, it.id))}>
                          <RecipeCover food={food} it={way ?? it} className="is-lib" />
                          <b>{it.name}</b>
                          <small>{way ? way.name : prep.length ? `${prep.length} ${prep.length === 1 ? 'jeito' : 'jeitos'} de preparar` : isRecipe(it) ? 'receita' : yieldShown(it) && it.unit ? portionsText(yieldShown(it)!.n, yieldShown(it)!.unit) : 'biblioteca'}</small>
                          <StockTag food={food} it={it} />
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="m-0 text-sm text-muted">{q ? 'Nada com esse nome aqui.' : `Nada em ${s.label} ainda.`}</p>
                )}
                {open.map((it) => {
                  const { prep, full } = w.get(it.id)!
                  const group = [it.id, ...prep.map((p) => p.id)]
                  return (
                    <div key={it.id} className="fd-ways" role="group" aria-label={`Como preparar ${it.name}`}>
                      <h4>{it.name}: como vai preparar?</h4>
                      <div>
                        {[it, ...prep].map((p) => (
                          <button key={p.id} type="button" aria-pressed={picked.includes(p.id)} onClick={() => setWay(s.role, group, p.id)}>
                            <RecipeCover food={food} it={p} className="is-sm" />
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
                      {full.length > 0 && (
                        <>
                          <h4>Ou uma receita completa</h4>
                          <div>
                            {full.map((p) => (
                              <button key={p.id} type="button" onClick={() => whole(p.id)}>
                                <RecipeCover food={food} it={p} className="is-sm" />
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
                {from !== 'biblioteca' && (
                  <button type="button" className="fd-more" aria-label={`Outra receita em ${s.label}`} onClick={() => setMore(s.role)}>
                    <Plus aria-hidden /> Outra receita
                  </button>
                )}
              </section>
            )
          })}
        </div>
        <aside className="fd-plate" aria-label="Seu prato">
          <p className="text-center text-sm text-muted">Seu prato</p>
          <div className="fd-dish">
            {chosen.slice(0, 5).map((c, i) => {
              const it = food.byId.get(c.id)
              return it ? <Thumb key={c.id} it={it} className={`fd-dish-${i}`} /> : null
            })}
          </div>
          <div className="flex flex-wrap justify-center gap-1">
            {chosen.map((c) => {
              const it = food.byId.get(c.id)
              return it ? <Cap key={c.id + c.role} text={it.name} color={catInfo(food, it).color} onClick={() => onOpen(it.id)} /> : null
            })}
          </div>
          <div className="my-2 flex items-center justify-center gap-2">
            <b className="text-sm">Porções</b>
            <div className="fd-seg" role="group" aria-label="Porções do prato">
              {[1, 2, 3, 4].map((n) => (
                <button key={n} type="button" aria-pressed={servings === n} onClick={() => setServings(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          {missing.length > 0 && <p className="m-0 text-center text-xs text-muted">Falta no estoque: {missing.map((m) => food.byId.get(m.itemId)?.name).join(', ')}</p>}
          <label className="pill-f">
            Nome da montagem
            <input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} placeholder={auto || 'ex.: Frango com arroz'} />
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={asRecipe} onChange={(e) => setAsRecipe(e.target.checked)} /> Guardar como receita
          </label>
          <Button className="mt-2 w-full" disabled={!ok} onClick={() => (save(), onClose())}>
            {asRecipe ? 'Salvar receita' : 'Salvar montagem'}
          </Button>
          <div className="fd-when">
            <DayPicker label="Dia" value={day} onChange={setDay} text={`${wd(day)}, ${dm(day)}`} />
            <CountChips label="Horário" value={slot} onChange={setSlot} options={PLAN_SLOTS.map((s) => ({ value: s, label: MEAL_SLOT_LABELS[s] }))} />
          </div>
          <Button
            variant="secondary"
            className="mt-2 w-full"
            disabled={!ok}
            onClick={() => {
              const id = save()
              const m = food.meals.find((x) => x.day === day && x.slot === slot)
              const items = [...(m?.items ?? []), { id, servings, role: null }]
              if (m) food.updateMeal.mutate({ id: m.id, patch: { items } })
              else food.insertMeal.mutate({ day, slot, items, done: false, stockDone: false, position: Date.now() })
              onClose()
            }}
          >
            Salvar e pôr no planejamento
          </Button>
          {!ok && <p className="m-0 mt-1 text-center text-xs text-muted">Escolha os obrigatórios para salvar.</p>}
        </aside>
      </div>
      <FoodItemDialog
        food={food}
        open={!!newWay}
        onClose={() => setNewWay(null)}
        onCreated={(id, category) => newWay && recipeRole({ category }) === newWay.role && setWay(newWay.role, newWay.group, id)}
        preset={newWay ? { kind: 'preparo', category: prepCategory(newWay.role, newWay.it.marketCat), ingredients: [{ id: newWay.it.id, unit: newWay.it.unit }] as FoodItem['ingredients'] } : undefined}
      />
      <ItemPicker food={food} open={!!more} onClose={() => setMore(null)} title="Escolher das Receitas" filter={isRecipe} chosen={more ? (sel[more] ?? []) : []} onPick={(ids) => more && setSel((x) => ({ ...x, [more]: [...new Set([...(x[more] ?? []), ...ids])] }))} />
    </Dialog>
  )
}
