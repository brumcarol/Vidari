import { Fragment, useState } from 'react'
import { ChevronLeft, ExternalLink, Heart, Pencil, Play, ShoppingBasket, Trash2, Utensils } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import type { FoodItem, FoodUse } from '@/domain/entities'
import { consolidate, convertQty, isHomemade, isLoose, itemQty, fmtMoney, fmtQty, needsOf, recipeTypeOf, recipeVideo, RECIPE_COLOR, round, scaleQty, toBuy, unitWord, yieldLabel, type RecipeVideo } from '@/domain/food'
import { dateWithWeekday, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { toast } from '@/design-system/components/Toaster'
import { Photo, PhotoField } from '../explore/PhotoField'
import { ReviewDiary } from '../reviews/ReviewDiary'
import { StarInput, Stars } from '../watch/parts'
import { longDate } from '../reading/BookArea'
import { FoodItemDialog, num, numIn, outRow, PortionsInput } from './parts'
import { MadeWith } from './MadeWith'
import { PutInMeal, recipeCost } from './ItemPage'
import { Dish, symbolOf } from './Shapes'
import { phraseOf, recipeRating, shortDate, usesInOrder } from './recipeUses'
import type { Food } from './useFood'

/** A página de uma receita (prévia aprovada em 23/12): a faixa de cor com a foto e, ao lado, a receita ou como ficou. */
export function RecipePage({ food, it, onBack, onOpen, vez }: { food: Food; it: FoodItem; onBack: () => void; onOpen: (id: string) => void; vez?: string }) {
  const [tab, setTab] = useState<'receita' | 'ficou'>('receita')
  const [edit, setEdit] = useState(false)
  const [put, setPut] = useState(false)
  const [made, setMade] = useState<FoodUse | 'nova' | null>(null)
  const [servings, setServings] = useState(it.servings || 2)
  const navigate = useNavigate()
  const type = recipeTypeOf(it)
  const uses = usesInOrder(it)
  const cost = recipeCost(food, it)
  const rating = recipeRating(it)
  const video = recipeVideo(it)
  const others = it.links.filter((l) => l.url !== video?.url)
  const openUse = (id: string | null) => void navigate({ to: '.', search: ((s: Record<string, unknown>) => ({ ...s, vez: id ?? undefined })) as never } as never)
  const reading = vez ? uses.find((u) => u.id === vez) : undefined
  const facts: [string, string][] = [
    ['Primeira vez', uses[0] ? shortDate(uses[0].day) : 'ainda não fiz'],
    ['Já fiz', uses.length === 1 ? '1 vez' : `${uses.length} vezes`],
    ...(it.minutes != null ? ([['Tempo', it.minutes >= 60 ? `${Math.floor(it.minutes / 60)} h${it.minutes % 60 ? ` ${it.minutes % 60}` : ''}` : `${it.minutes} min`]] as [string, string][]) : []),
    ['Rende', it.yieldText || (isHomemade(it) ? ((it.servings ?? 0) > 1 ? fmtQty(it.servings, it.unit) : 'falta pôr') : type?.drink || type?.group === 'bolo' ? yieldLabel(it) : `${it.servings || 2} ${(it.servings || 2) === 1 ? 'porção' : 'porções'}`)],
    ...(isHomemade(it) ? ([['Pronto em casa', it.stock ? fmtQty(it.stock, it.unit) : 'nada ainda']] as [string, string][]) : []),
    ...(it.glasses != null ? ([['Copos', String(it.glasses)]] as [string, string][]) : []),
    ...(it.difficulty ? ([['Dificuldade', it.difficulty.toLowerCase()]] as [string, string][]) : []),
    ...(cost != null ? ([['Custo', fmtMoney(cost)]] as [string, string][]) : []),
  ]
  const color = { '--c': type?.color ?? RECIPE_COLOR } as React.CSSProperties
  if (reading) {
    const n = uses.indexOf(reading) + 1
    return (
      <div className="fd-page" style={color}>
        <button type="button" className="fd-back" onClick={() => (setTab('ficou'), openUse(null))}>
          <ChevronLeft aria-hidden className="h-4 w-4" /> {it.name}
        </button>
        <ReviewDiary
          d={{
            label: `Avaliação de ${it.name}`,
            eyebrow: `Minha avaliação · ${n}ª vez`,
            name: it.name,
            image: reading.photo ?? it.photo,
            fallback: <Dish food={food} it={it} />,
            rating: reading.rating,
            sub: dateWithWeekday(reading.day),
            quote: reading.phrase,
            qa: [
              ...(reading.comment ? [{ q: reading.phrase !== undefined ? 'O que achei' : 'O que achei e o que mudaria', a: reading.comment }] : []),
              ...(reading.change ? [{ q: 'O que mudo da próxima vez', a: reading.change }] : []),
            ],
          }}
          onEdit={() => setMade(reading)}
          actions={
            <Button size="sm" variant="ghost" onClick={() => (food.updateItem.mutate({ id: it.id, patch: { uses: it.uses.filter((x) => x.id !== reading.id) } }), setTab('ficou'), openUse(null))}>
              <Trash2 aria-hidden /> Apagar
            </Button>
          }
        />
        {made && <MadeDialog food={food} it={it} use={made === 'nova' ? null : made} onClose={() => setMade(null)} />}
      </div>
    )
  }
  return (
    <article className="fd-page" aria-label={it.name} style={color}>
      <button type="button" className="fd-back" onClick={onBack}>
        <ChevronLeft aria-hidden className="h-4 w-4" /> Voltar
      </button>
      <div className="rp">
        <aside className="rp-band">
          <span className="rp-pic">
            {it.photo ? <Photo src={it.photo} alt="" className="rp-img" fallback={<Dish food={food} it={{ ...it, photo: null }} />} /> : <Dish food={food} it={it} />}
            <button type="button" className="fd-heart" aria-pressed={it.favorite} aria-label={it.favorite ? 'Tirar dos favoritos' : 'Pôr nos favoritos'} onClick={() => food.updateItem.mutate({ id: it.id, patch: { favorite: !it.favorite } })}>
              <Heart aria-hidden className="h-4 w-4" fill={it.favorite ? 'currentColor' : 'none'} />
            </button>
          </span>
          <h2>{it.name}</h2>
          <p className="rp-type">{type?.label ?? 'Receita'}</p>
          {rating && <Stars value={rating} />}
          <dl>
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="rp-acts">
            <button type="button" className="rp-btn is-main" onClick={() => setMade('nova')}>
              {uses.length ? 'Fiz de novo' : 'Fiz'}
            </button>
            {!isHomemade(it) && (
              <button type="button" className="rp-btn" onClick={() => setPut(true)}>
                Pôr no cardápio
              </button>
            )}
          </div>
          {video && <Video v={video} name={it.name} />}
        </aside>
        <div className="rp-page">
          <header>
            <div className="count-chips" role="group" aria-label="Parte da receita">
              <button type="button" className="chip" aria-pressed={tab === 'receita'} onClick={() => setTab('receita')}>
                A receita
              </button>
              <button type="button" className="chip" aria-pressed={tab === 'ficou'} onClick={() => setTab('ficou')}>
                Como ficou{uses.length ? ` · ${uses.length}` : ''}
              </button>
            </div>
            <span className="ml-auto flex gap-1">
              <Button size="sm" variant="secondary" onClick={() => setEdit(true)}>
                <Pencil aria-hidden /> Editar
              </Button>
              <button type="button" className="icon-btn" aria-label={`Excluir ${it.name}`} onClick={() => (food.removeItem.mutate(it, `${it.name} excluída`), onBack())}>
                <Trash2 aria-hidden className="h-4 w-4" />
              </button>
            </span>
          </header>
          {tab === 'receita' ? (
            <>
              {it.description && <p className="rp-desc">{it.description}</p>}
              <Ingredients food={food} it={it} servings={servings} onServings={setServings} onOpen={onOpen} onEdit={() => setEdit(true)} />
              <section>
                <h3>Modo de preparo</h3>
                {it.steps.length ? (
                  <ol className="rp-steps">
                    {it.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-muted">Ainda sem o passo a passo. Toque em Editar para escrever.</p>
                )}
              </section>
              {it.notes && (
                <section>
                  <h3>Observações</h3>
                  <p className="whitespace-pre-line">{it.notes}</p>
                </section>
              )}
              {others.length > 0 && (
                <section>
                  <h3>Links</h3>
                  <ul className="fd-links">
                    {others.map((l, i) => (
                      <li key={i}>
                        <a href={l.url} target="_blank" rel="noreferrer">
                          <ExternalLink aria-hidden className="h-3.5 w-3.5" /> {l.label || l.url}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : uses.length ? (
            <ul className="rp-made" aria-label="Como ficou">
              {[...uses].reverse().map((u) => {
                const n = uses.indexOf(u) + 1
                const p = phraseOf(u)
                return (
                  <li key={u.id}>
                    <button type="button" onClick={() => openUse(u.id)}>
                      <span className="rp-made-pic">{u.photo ? <Photo src={u.photo} alt="" className="rp-img" /> : <Dish food={food} it={it} />}</span>
                      <span className="rp-made-t">
                        <small>
                          {longDate(u.day)}, {n}ª vez
                        </small>
                        {u.rating ? <Stars value={u.rating} /> : null}
                        {p ? <em>{p}</em> : <small>sem nada escrito ainda</small>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-muted">Quando fizer, toque em “Fiz”: a foto, a nota e o que achou ficam guardados aqui.</p>
          )}
        </div>
      </div>
      <MadeWith food={food} it={it} onOpen={onOpen} />
      <FoodItemDialog food={food} open={edit} onClose={() => setEdit(false)} item={it} />
      {put && <PutInMeal food={food} it={it} onClose={() => setPut(false)} />}
      {made && <MadeDialog food={food} it={it} use={made === 'nova' ? null : made} servings={servings} onClose={() => setMade(null)} onSaved={() => setTab('ficou')} />}
    </article>
  )
}

/** O vídeo na faixa: só carrega quando ela toca. */
function Video({ v, name }: { v: RecipeVideo; name: string }) {
  const [on, setOn] = useState(false)
  if (on && v.embed) return <iframe className={cn('rp-video', v.tall && 'is-tall')} src={v.embed} title={`Vídeo de ${name}`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
  const inner = (
    <>
      <i aria-hidden>
        <Play fill="currentColor" />
      </i>
      <span>
        <b>Ver o vídeo</b>
        <small>{v.site}</small>
      </span>
    </>
  )
  return v.embed ? (
    <button type="button" className="rp-play" onClick={() => setOn(true)}>
      {inner}
    </button>
  ) : (
    <a className="rp-play" href={v.url} target="_blank" rel="noreferrer">
      {inner}
    </a>
  )
}

function Ingredients({ food, it, servings, onServings, onOpen, onEdit }: { food: Food; it: FoodItem; servings: number; onServings: (n: number) => void; onOpen: (id: string) => void; onEdit: () => void }) {
  const base = it.servings || 2
  // o feito em casa muda de receita em receita (20, 40 colheres)
  const step = isHomemade(it) ? base : 1
  const source = { t: 'receita', id: it.id, label: it.name }
  const all = consolidate(needsOf(it, servings, food.byId, source))
  const missing = all
    .map((r) => {
      const ing = food.byId.get(r.itemId)
      const have = ing?.stock == null ? 0 : isLoose(ing) ? (ing.stock > 0 ? r.need : 0) : (convertQty(ing.stock, ing.unit, r.unit) ?? (ing.stock > 0 ? r.need : 0))
      return { ...r, lack: round(Math.max(0, r.need - Math.max(0, have)), 3), buy: toBuy(r.need, have, ing && itemQty(1, r.unit, ing) != null ? ing.stockMin : 0) }
    })
    .filter((r) => r.lack > 0)
  const send = (rows: typeof missing) => food.addToMarket(rows, food.nextList?.id ?? null)
  const inMarket = (id: string) => food.toBuy.some((s) => s.itemId === id)
  const toSend = missing.filter((m) => !inMarket(m.itemId))
  if (!it.ingredients.length)
    return (
      <section>
        <h3>Ingredientes</h3>
        <p className="text-muted">Ainda sem ingredientes.</p>
        <Button size="sm" variant="secondary" onClick={onEdit}>
          Pôr os ingredientes
        </Button>
      </section>
    )
  return (
    <section>
      <div className="rp-h">
        <h3>Ingredientes</h3>
        <span className="rp-serv" role="group" aria-label="Porções">
          <button type="button" aria-label="Menos porções" disabled={servings <= step} onClick={() => onServings(Math.max(step, servings - step))}>
            −
          </button>
          <span>
            {isHomemade(it) ? fmtQty(servings, it.unit) : `${servings} ${servings === 1 ? 'porção' : 'porções'}`}
          </span>
          <button type="button" aria-label="Mais porções" onClick={() => onServings(servings + step)}>
            +
          </button>
        </span>
      </div>
      {[false, true].map((spice) => ({ spice, list: it.ingredients.filter((g) => food.isSpice(g) === spice) })).filter((x) => x.list.length).map(({ spice, list }) => (
      <Fragment key={String(spice)}>
      {spice && <h3 className="fd-spice">Temperos</h3>}
      <ul className="rp-ing" aria-label={spice ? 'Temperos' : 'Ingredientes'}>
        {list.map((g, i) => {
          const ing = food.byId.get(g.id)
          if (!ing) return null
          const m = missing.find((x) => x.itemId === g.id)
          return (
            <li key={g.id + i}>
              <span className="rp-sym" aria-hidden>
                {ing.photo ? <Photo src={ing.photo} alt="" /> : symbolOf(food, ing)}
              </span>
              <button type="button" className="fd-link" onClick={() => onOpen(ing.id)}>
                {ing.name}
              </button>
              <span className="rp-qty">{g.qty != null ? fmtQty(scaleQty(g.qty, base, servings), g.unit ?? ing.unit) : (g.note ?? 'a gosto')}</span>
              {m ? (
                inMarket(m.itemId) ? (
                  <small className="rp-in">já está no Mercado</small>
                ) : (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => send([m])} aria-label={`Pôr ${ing.name} no mercado`}>
                    <ShoppingBasket aria-hidden /> Pôr no mercado
                  </button>
                )
              ) : isHomemade(ing) ? (
                <small className={(ing.stock ?? 0) > 0 ? 'rp-ok' : 'rp-in'}>{(ing.stock ?? 0) > 0 ? 'pronto em casa' : 'fazer antes'}</small>
              ) : g.qty != null && !(isLoose(ing) && ing.stock == null) ? (
                <small className="rp-ok">tem em casa</small>
              ) : (
                <span />
              )}
            </li>
          )
        })}
      </ul>
      </Fragment>
      ))}
      {toSend.length > 1 && (
        <Button size="sm" onClick={() => send(toSend)}>
          <ShoppingBasket aria-hidden /> Pôr os {toSend.length} que faltam no mercado
        </Button>
      )}
      {base !== servings && <small className="text-muted">A receita guardada é para {base}.</small>}
    </section>
  )
}

/** “Fiz” (23/12): a avaliação já aberta e, embaixo, o que sai do estoque. Um botão só guarda as duas coisas. */
export function MadeDialog({ food, it, use, servings, onClose, onSaved }: { food: Food; it: FoodItem; use?: FoodUse | null; servings?: number; onClose: () => void; onSaved?: () => void }) {
  const [day, setDay] = useState(use?.day ?? todayISO())
  const [rating, setRating] = useState<number | null>(use?.rating ?? null)
  const [phrase, setPhrase] = useState(use?.phrase ?? '')
  const [comment, setComment] = useState(use?.comment ?? '')
  const [change, setChange] = useState(use?.change ?? '')
  const [photo, setPhoto] = useState<string[]>(use?.photo ? [use.photo] : [])
  const [rows, setRows] = useState(() =>
    use
      ? []
      : consolidate(needsOf(it, servings ?? it.servings ?? 2, food.byId, { t: 'receita', id: it.id, label: it.name })).map((r) => {
          const ing = food.byId.get(r.itemId)
          return { ...outRow(food, { itemId: r.itemId, qty: r.need, unit: r.unit }), on: ing?.stock != null && ing.stock > 0 }
        }).filter((r) => !isLoose(food.byId.get(r.itemId) ?? {})),
  )
  const home = isHomemade(it)
  const [gave, setGave] = useState(home && (it.servings ?? 0) <= 1 ? '' : numIn(servings ?? it.servings ?? 2))
  const n = use ? usesInOrder(it).findIndex((u) => u.id === use.id) + 1 : it.uses.length + 1
  const save = (withReview: boolean) => {
    const data = withReview ? { day, rating, phrase: phrase.trim() || null, comment: comment.trim() || null, change: change.trim() || null, photo: photo[0] ?? null } : { day, rating: null, phrase: null, comment: null, change: null, photo: null }
    const uses = use ? it.uses.map((u) => (u.id === use.id ? { ...u, ...data } : u)) : [...it.uses, { id: crypto.randomUUID().slice(0, 12), ...data }].slice(-300)
    if (home && !use) food.makeHomemade(it, num(gave) ?? 0, uses)
    else food.updateItem.mutate({ id: it.id, patch: { uses } })
    const out = rows.filter((r) => r.on).map((r) => ({ itemId: r.itemId, qty: num(r.txt) ?? 0 }))
    if (out.length) food.consume(out, `item:${it.id}`, it.name, home ? null : num(gave))
    else if (!use) toast({ message: 'Guardado em Como ficou.' })
    onSaved?.()
    onClose()
  }
  return (
    <Dialog accent="#2f7a55" side open onOpenChange={(o) => !o && onClose()} title={use ? `Avaliação: ${it.name}` : `Fiz: ${it.name}`} description={`${n}ª vez. ${use ? '' : 'Conte como ficou; se quiser, dá para escrever depois.'}`.trim()}>
      <form className="flex flex-col gap-3" onSubmit={(e) => (e.preventDefault(), save(true))}>
        {home && !use && <TextField label={`Quanto rendeu (${unitWord(2, it.unit === 'un' ? 'unidades' : (it.unit ?? 'colher'))})`} value={gave} onChange={(e) => setGave(e.target.value)} inputMode="decimal" hint="Entra no estoque, pronto para usar." />}
        <StarInput value={rating} onChange={setRating} label="Nota" />
        <TextField label="Como ficou, em uma frase" value={phrase} onChange={(e) => setPhrase(e.target.value.slice(0, 300))} />
        <TextArea label="O que achei" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
        <TextArea label="O que mudo da próxima vez" value={change} onChange={(e) => setChange(e.target.value)} rows={2} />
        <PhotoField label="Foto de como ficou" value={photo} onChange={setPhoto} folder="alimentacao" max={1} />
        <TextField label="Data" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
        {rows.length > 0 && (
          <fieldset className="fd-fset" aria-label="Sai do estoque">
            <legend>Sai do estoque</legend>
            {rows.map((r, i) => {
              const ing = food.byId.get(r.itemId)
              return (
                <label key={r.itemId + i} className="rp-out">
                  <input type="checkbox" checked={r.on} disabled={ing?.stock == null} onChange={(e) => setRows((s) => s.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))} />
                  <span aria-hidden>{ing ? symbolOf(food, ing) : ''}</span>
                  <b>{ing?.name}</b>
                  {ing?.stock == null ? (
                    <small>sem controle no estoque</small>
                  ) : (
                    <>
                      <input aria-label={`Quanto usei de ${ing.name}`} value={r.txt} inputMode="decimal" onChange={(e) => setRows((s) => s.map((x, j) => (j === i ? { ...x, txt: e.target.value } : x)))} />
                      <small>
                        {unitWord(num(r.txt) ?? 0, r.unit ?? '')} de {fmtQty(ing.stock, ing.unit)}
                      </small>
                      {r.hint && <small className="rp-hint">{r.hint}</small>}
                    </>
                  )}
                </label>
              )
            })}
            {!home && rows.some((r) => r.on) && <PortionsInput value={gave} onChange={setGave} />}
          </fieldset>
        )}
        <div className="flex justify-end gap-2">
          {!use && (
            <Button variant="secondary" onClick={() => save(false)}>
              Avaliar depois
            </Button>
          )}
          <Button type="submit">
            {!use && <Utensils aria-hidden className="h-4 w-4" />} Salvar
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

