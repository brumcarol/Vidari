import { useState, type ReactNode } from 'react'
import { ChefHat, ChevronLeft, Clock, ExternalLink, Heart, Pencil, Plus, Repeat, ShoppingBasket, Star, Users, Utensils, Wallet } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { MEAL_SLOTS, type FoodItem, type MealSlot } from '@/domain/entities'
import { isLoose, stockText, foodEmoji, isProduct, itemQty, lacks, packInfo, portionsPer, yieldLearned, yieldShown, unitPrice, consolidate, dishAsRecipe, MEAL_SLOT_LABELS, fmtMoney, fmtQty, needsOf, purchasesOf, restockQty, round, slotsFor, stockState, STOCK_STATE_COLORS, STOCK_STATE_LABELS, toBuy } from '@/domain/food'
import { longDate } from '../reading/BookArea'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { toast } from '@/design-system/components/Toaster'
import { useNavigate } from '@tanstack/react-router'
import { Photo, PhotoField } from '../explore/PhotoField'
import { Cap, catInfo, ConsumeDialog, DeleteButton, FoodItemDialog, KIND_LABELS, PurchaseDialog, StockStepper } from './parts'
import { MadeWith } from './MadeWith'
import type { Food } from './useFood'

/** A página de cada coisa da Biblioteca: ingrediente/produto (estoque e compras) ou receita/montagem (porções × estoque). */
export function FoodItemPage({ food, it, onBack, onOpen }: { food: Food; it: FoodItem; onBack: () => void; onOpen: (id: string) => void }) {
  const [edit, setEdit] = useState(false)
  const [put, setPut] = useState(false)
  const c = catInfo(food, it)
  const stocky = isProduct(it)
  // o que se come vira prato; limpeza, higiene e o resto da casa não têm nada de cardápio
  const eats = stocky && food.isFood({ category: it.marketCat ?? null, itemId: it.id } as never)
  const [dish, setDish] = useState(false)
  const navigate = useNavigate()
  return (
    <article className="fd-page" aria-label={it.name}>
      <button type="button" className="fd-back" onClick={onBack}>
        <ChevronLeft aria-hidden className="h-4 w-4" /> Voltar
      </button>
      <header className="fd-prod" style={{ '--c': c.color } as React.CSSProperties}>
        <div className="fd-prod-pic">
          <Photo src={it.photo} alt="" className="fd-prod-img" fallback={<span className="fd-prod-img is-empty">{foodEmoji(it.name, it.name.slice(0, 1).toUpperCase())}</span>} />
          <button type="button" className="fd-heart" aria-pressed={it.favorite} aria-label={it.favorite ? 'Tirar dos favoritos' : 'Pôr nos favoritos'} onClick={() => food.updateItem.mutate({ id: it.id, patch: { favorite: !it.favorite } })}>
            <Heart aria-hidden className="h-4 w-4" fill={it.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="fd-prod-inf">
          <p className="fd-kind">
            {stocky && it.kind === 'preparo' ? 'Ingrediente' : KIND_LABELS[it.kind]}{c.label !== KIND_LABELS[it.kind] && ` · ${c.label}`}
          </p>
          <h2 className="fd-title">{it.name}</h2>
          <div className="flex flex-wrap gap-1">
            {it.difficulty && <Cap text={it.difficulty} color="#4e8a6a" />}
            {it.yieldText && !stocky && <Cap text={it.yieldText} color="#8a6248" />}
            {it.glasses != null && <Cap text={`${it.glasses} copos`} color="#8b6bb8" />}
            {stocky && it.brand && <Cap text={it.brand} color="#7a5a86" />}
            {stocky && it.location && <Cap text={it.location} color="#3f8f8f" />}
          </div>
          {it.description && <p className="m-0 text-sm text-muted">{it.description}</p>}
          <ProdFacts food={food} it={it} stocky={stocky} />
          {!stocky && <IngChips food={food} it={it} onOpen={onOpen} />}
          <div className="fd-prod-act">
            {!stocky && (
              <Button onClick={() => setPut(true)}>
                <Utensils aria-hidden className="h-4 w-4" /> Pôr no cardápio
              </Button>
            )}
            {eats && food.catIdsOf(it).some((id) => { const r = food.catOf(id)?.role; return !!r && r !== 'tempero' }) && (
              <Button onClick={() => setDish(true)}>
                <ChefHat aria-hidden className="h-4 w-4" /> Criar prato
              </Button>
            )}
            <button type="button" className="fd-pen" aria-label={`Editar ${it.name}`} title="Editar" onClick={() => setEdit(true)}>
              <Pencil aria-hidden className="h-4 w-4" />
            </button>
            {it.kind === 'montagem' && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const before = { kind: it.kind, category: it.category ?? null, parts: it.parts, ingredients: it.ingredients, steps: it.steps }
                  food.updateItem.mutate({ id: it.id, patch: dishAsRecipe(it, food.byId) })
                  toast({ message: `${it.name} agora é uma receita.`, action: { label: 'Desfazer', onClick: () => food.updateItem.mutate({ id: it.id, patch: before }) } })
                  void navigate({ to: '/corpo/alimentacao/receitas' as never, search: { item: it.id } as never })
                }}
              >
                <ChefHat aria-hidden /> Virar receita
              </Button>
            )}
            <DeleteButton
              label={`Excluir ${it.name}`}
              onClick={() => {
                food.removeItem.mutate(it, `${it.name} excluído`)
                onBack()
              }}
            />
          </div>
        </div>
      </header>
      {stocky ? <StockSide food={food} it={it}>{eats && <MadeWith food={food} it={it} onOpen={onOpen} />}</StockSide> : <RecipeSide food={food} it={it} onOpen={onOpen} />}
      {!stocky && <MadeWith food={food} it={it} onOpen={onOpen} />}
      {it.notes && (
        <section className="fd-sec">
          <h3>Observações</h3>
          <p className="m-0 whitespace-pre-line text-sm">{it.notes}</p>
        </section>
      )}
      <FoodItemDialog food={food} open={edit} onClose={() => setEdit(false)} item={it} />
      <FoodItemDialog food={food} open={dish} onClose={() => setDish(false)} preset={{ kind: 'preparo', category: 'receitas:principal', ingredients: [{ id: it.id }] as FoodItem['ingredients'] }} />
      {put && <PutInMeal food={food} it={it} onClose={() => setPut(false)} />}
    </article>
  )
}

function StockSide({ food, it, children }: { food: Food; it: FoodItem; children?: ReactNode }) {
  const [buy, setBuy] = useState(false)
  const [use, setUse] = useState(false)
  const pack = packInfo(it)
  const st = stockState(it)
  const ps = purchasesOf(food.moves, it.id)
  const restock = restockQty(it)
  const moves = food.moves.filter((m) => m.itemId === it.id).sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt))
  const last = ps[0]
  return (
    <>
      <section className="fd-strip" aria-label="Estoque">
        <div>
          <small>Em casa</small>
          <span className="fd-strip-q">
            <b>{stockText(it)}</b>
            <StockStepper food={food} it={it} />
          </span>
          {!isLoose(it) && <Cap text={STOCK_STATE_LABELS[st]} color={STOCK_STATE_COLORS[st]} />}
        </div>
        {!isLoose(it) && <div>
          <small>Quero ter</small>
          <b>{it.stockIdeal != null ? fmtQty(it.stockIdeal, it.unit) : '—'}</b>
          <span>{it.stockMin != null ? `no mínimo ${fmtQty(it.stockMin, it.unit)}` : 'sem mínimo anotado'}</span>
        </div>}
        <div>
          <small>Última compra</small>
          <b>{last ? longDate(last.day).replace(/ de \d{4}$/, '') : '—'}</b>
          <span>{last ? [last.price != null ? fmtMoney(last.price) : null, last.store].filter(Boolean).join(', ') : pack ? `compro ${pack.name} de ${fmtQty(pack.size, it.unit)}` : 'nenhuma ainda'}</span>
        </div>
      </section>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setBuy(true)}>
          <Plus aria-hidden className="h-4 w-4" /> Registrar compra
        </Button>
        {!isLoose(it) && <Button variant="secondary" disabled={!(it.stock != null && it.stock > 0)} onClick={() => setUse(true)}>
          <Utensils aria-hidden className="h-4 w-4" /> Usei
        </Button>}
        {!isLoose(it) && <Button
          variant="secondary"
          disabled={restock <= 0}
          onClick={() => food.addToMarket([{ itemId: it.id, unit: it.unit ?? null, need: 0, buy: restock, sources: [{ t: 'estoque', id: it.id, label: 'reposição do mínimo' }] }], null)}
        >
          <ShoppingBasket aria-hidden className="h-4 w-4" /> {restock > 0 ? `Repor ${fmtQty(restock, it.unit)} no Mercado` : 'Estoque em dia'}
        </Button>}
      </div>
      {children}
      <section className="fd-sec">
        <h3>Entradas e saídas</h3>
        {moves.length ? (
          <div className="nt-scroll">
            <table className="nt-table" aria-label={`Histórico de ${it.name}`}>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Movimento</th>
                  <th>Quantidade</th>
                  <th>Valor pago</th>
                  <th>Preço por {it.unit ?? 'un'}</th>
                  <th>Onde / por quê</th>
                </tr>
              </thead>
              <tbody>
                {moves.map((m) => (
                  <tr key={m.id}>
                    <td>{longDate(m.day)}</td>
                    <td>
                      <Cap text={m.reason === 'compra' ? 'Compra' : m.reason === 'uso' ? 'Uso' : 'Ajuste'} color={m.reason === 'compra' ? '#4e8a6a' : m.reason === 'uso' ? '#b4533f' : '#8a8399'} />
                    </td>
                    <td className="tabular-nums">{(m.delta > 0 ? '+' : '') + fmtQty(m.delta, it.unit)}</td>
                    <td>{m.price != null ? fmtMoney(m.price) : '—'}</td>
                    <td>{m.price != null && m.delta > 0 ? fmtMoney(round(m.price / m.delta, 4)) : '—'}</td>
                    <td className="text-muted">{[m.store, m.note].filter(Boolean).join(' · ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">Nenhum movimento ainda.</p>
        )}
      </section>
      <ConsumeDialog food={food} open={use} onClose={() => setUse(false)} title={`Usei: ${it.name}`} rows={[{ itemId: it.id, qty: 0, unit: it.unit ?? null }]} refId={`item:${it.id}`} note="Usei" />
      <PurchaseDialog food={food} it={it} open={buy} onClose={() => setBuy(false)} />
    </>
  )
}

function RecipeSide({ food, it, onOpen }: { food: Food; it: FoodItem; onOpen: (id: string) => void }) {
  const base = it.servings || 2
  const [servings, setServings] = useState(base)
  const [custom, setCustom] = useState(false)
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [used, setUsed] = useState(false)
  const [useLog, setUseLog] = useState(false)
  const rows = consolidate(needsOf(it, servings, food.byId, { t: it.kind === 'montagem' ? 'montagem' : 'receita', id: it.id, label: it.name }))
  const lines = rows.map((r) => {
    const ing = food.byId.get(r.itemId)!
    const have = Math.max(0, ing?.stock ?? 0)
    const missing = round(Math.max(0, r.need - have), 3)
    const belowMin = ing?.stockMin != null && have - r.need < ing.stockMin
    // 2 fatias de um pacote não se comparam com o estoque: só falta quando acabou
    if (ing && itemQty(r.need, r.unit, ing) == null) return { r, ing, have, missing: have > 0 ? 0 : r.need, belowMin: false, buy: have > 0 ? 0 : r.need }
    return { r, ing, have, missing, belowMin, buy: toBuy(r.need, ing?.stock, ing?.stockMin) }
  })
  const opts = [1, 2, 3, 4]
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-sm">Porções</b>
        <div className="fd-seg" role="group" aria-label="Porções">
          {opts.map((n) => (
            <button key={n} type="button" aria-pressed={servings === n && !custom} onClick={() => (setCustom(false), setServings(n))}>
              {n}
            </button>
          ))}
          <button type="button" aria-pressed={custom} onClick={() => setCustom(true)}>
            +
          </button>
        </div>
        {custom && <input className="fd-inline w-20" aria-label="Outras porções" inputMode="numeric" value={servings} onChange={(e) => setServings(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} />}
        <span className="text-sm text-muted">
          para {servings} {servings === 1 ? 'pessoa' : 'pessoas'}
          {servings !== base ? ` · a receita guardada é para ${base}` : ''}
        </span>
      </div>
      {it.kind === 'montagem' && (
        <section className="fd-sec">
          <h3>O que vai no prato</h3>
          <div className="flex flex-wrap gap-1">
            {it.parts.map((p) => {
              const part = food.byId.get(p.id)
              if (!part) return null
              const pc = catInfo(food, part)
              return <Cap key={p.id + p.role} text={it.parts.some((x) => x.id === p.id && x.role !== p.role) ? `${part.name} (${p.role})` : part.name} color={pc.color} onClick={() => onOpen(part.id)} />
            })}
          </div>
        </section>
      )}
      <section className="fd-sec">
        <h3>Ingredientes × estoque</h3>
        {lines.length ? (
          <>
            <div className="nt-scroll">
              <table className="nt-table" aria-label="Ingredientes e estoque">
                <thead>
                  <tr>
                    <th aria-label="Comprar" />
                    <th>Ingrediente</th>
                    <th>Precisa</th>
                    <th>Tem</th>
                    <th>Situação</th>
                    <th>Comprar</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.r.itemId + (l.r.unit ?? '')}>
                      <td>
                        <input type="checkbox" aria-label={`Comprar ${l.ing?.name}`} checked={sel.has(l.r.itemId)} onChange={(e) => setSel((s) => { const n = new Set(s); if (e.target.checked) n.add(l.r.itemId); else n.delete(l.r.itemId); return n })} />
                      </td>
                      <td>
                        <button type="button" className="fd-link" onClick={() => onOpen(l.r.itemId)}>
                          {l.ing?.name}
                        </button>
                      </td>
                      <td className="tabular-nums">{fmtQty(l.r.need, l.r.unit)}</td>
                      <td className="tabular-nums">{l.ing?.stock == null ? '—' : fmtQty(l.have, l.ing.unit)}</td>
                      <td>{l.missing > 0 ? <Cap text={`falta ${fmtQty(l.missing, l.r.unit)}`} color="#b4533f" /> : l.belowMin ? <Cap text="fica abaixo do mínimo" color="#b0703a" /> : <Cap text="tem" color="#4e8a6a" />}</td>
                      <td className="tabular-nums">{l.buy > 0 ? fmtQty(l.buy, l.r.unit) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!sel.size} onClick={() => (food.addToMarket(lines.filter((l) => sel.has(l.r.itemId)).map((l) => ({ ...l.r, buy: l.buy > 0 ? l.buy : l.r.need })), null), setSel(new Set()))}>
                <ShoppingBasket aria-hidden className="h-4 w-4" /> Pôr os marcados no Mercado
              </Button>
              <Button variant="secondary" onClick={() => setSel(new Set(lines.filter((l) => l.buy > 0).map((l) => l.r.itemId)))}>
                Marcar o que falta
              </Button>
              <Button variant="secondary" onClick={() => setUsed(true)}>
                <Utensils aria-hidden className="h-4 w-4" /> Fiz agora (baixa no estoque)
              </Button>
            </div>
          </>
        ) : (
          <p className="m-0 text-sm text-muted">Ainda sem ingredientes com quantidade. Toque em Editar para pôr.</p>
        )}
      </section>
      {it.steps.length > 0 && (
        <section className="fd-sec">
          <h3>Modo de preparo</h3>
          <ol className="fd-steps">
            {it.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </section>
      )}
      {it.links.length > 0 && (
        <section className="fd-sec">
          <h3>Vídeos e referências</h3>
          <ul className="fd-links">
            {it.links.map((l, i) => (
              <li key={i}>
                <a href={l.url} target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden className="h-3.5 w-3.5" /> {l.label || l.url}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="fd-sec">
        <div className="flex items-center justify-between gap-2">
          <h3>Histórico de uso</h3>
          <Button size="sm" variant="secondary" onClick={() => setUseLog(true)}>
            <Plus aria-hidden className="h-4 w-4" /> Registrar
          </Button>
        </div>
        {it.uses.length ? (
          <ul className="fd-uses">
            {[...it.uses].sort((a, b) => b.day.localeCompare(a.day)).map((u) => (
              <li key={u.id}>
                {u.photo && <Photo src={u.photo} alt="" className="fd-use-ph" />}
                <div>
                  <b>{longDate(u.day)}</b> {u.rating ? <span aria-label={`${u.rating} estrelas`}>{'★'.repeat(u.rating)}{'☆'.repeat(5 - u.rating)}</span> : null}
                  {u.comment && <p className="m-0 text-sm">{u.comment}</p>}
                </div>
                <button type="button" className="icon-btn ml-auto" aria-label="Apagar registro" onClick={() => food.updateItem.mutate({ id: it.id, patch: { uses: it.uses.filter((x) => x.id !== u.id) } })}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">Quando fizer, registre aqui a nota, o que mudaria e uma foto.</p>
        )}
      </section>
      <ConsumeDialog food={food} open={used} onClose={() => setUsed(false)} title={`Baixa: ${it.name}`} rows={rows.map((r) => ({ itemId: r.itemId, qty: r.need, unit: r.unit }))} refId={`item:${it.id}`} note={it.name} portions={servings} onDone={() => setUseLog(true)} />
      {useLog && <UseDialog food={food} it={it} onClose={() => setUseLog(false)} />}
    </>
  )
}

function UseDialog({ food, it, onClose }: { food: Food; it: FoodItem; onClose: () => void }) {
  const [day, setDay] = useState(todayISO())
  const [rating, setRating] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [photo, setPhoto] = useState<string[]>([])
  return (
    <Dialog accent="#2f7a55" side open onOpenChange={(o) => !o && onClose()} title={`Como ficou: ${it.name}`}>
      <div className="flex flex-col gap-3">
        <TextField label="Data" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        <div className="flex items-center gap-1" role="group" aria-label="Avaliação">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className="icon-btn" aria-label={`${n} estrelas`} aria-pressed={rating === n} onClick={() => setRating(rating === n ? null : n)}>
              <Star aria-hidden className="h-5 w-5" fill={rating && n <= rating ? 'currentColor' : 'none'} />
            </button>
          ))}
        </div>
        <TextArea label="O que achou e o que mudaria" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
        <PhotoField label="Foto do resultado" value={photo} onChange={setPhoto} folder="alimentacao" max={1} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Agora não
          </Button>
          <Button
            onClick={() => {
              food.updateItem.mutate({ id: it.id, patch: { uses: [...it.uses, { id: crypto.randomUUID().slice(0, 12), day, rating, comment: comment.trim() || null, photo: photo[0] ?? null }].slice(-500) } })
              onClose()
            }}
          >
            Salvar
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** Custo do prato pelas compras de verdade: só aparece se todos os ingredientes têm preço registrado. */
export function recipeCost(food: Food, it: FoodItem) {
  const rows = consolidate(needsOf(it, it.servings || 2, food.byId, { t: 'receita', id: it.id, label: it.name }))
  if (!rows.length) return null
  let total = 0
  for (const r of rows) {
    const ing = food.byId.get(r.itemId)
    const avg = ing ? unitPrice(food.moves, ing) : null
    if (avg == null || !ing || (r.unit ?? null) !== (ing.unit ?? null)) return null
    total += avg * r.need
  }
  return round(total, 2)
}

/** A faixa de informações com ícone (prévia aprovada em 23/12). */
function ProdFacts({ food, it, stocky }: { food: Food; it: FoodItem; stocky: boolean }) {
  const last = [...it.uses].sort((a, b) => b.day.localeCompare(a.day))[0]
  const cost = stocky ? unitPrice(food.moves, it) : recipeCost(food, it)
  const buys = purchasesOf(food.moves, it.id).filter((m) => m.price != null).length
  const facts = stocky
    ? [
                { I: Wallet, v: cost == null ? '—' : fmtMoney(cost), l: `${it.unit ? `por ${it.unit}` : 'cada um'}${buys ? `, média de ${buys} ${buys === 1 ? 'compra' : 'compras'}` : cost == null ? ', sem preço ainda' : ', o que você pôs'}` },
        ...(portionsPer(it) ? [{ I: Users, v: `${fmtQty(yieldShown(it)!.n)} porções`, l: `rende 1 ${yieldShown(it)!.unit}${yieldLearned(it) ? ', pelo que você usou' : ''}` }] : []),
        ...(portionsPer(it) && cost != null ? [{ I: Utensils, v: fmtMoney(cost / portionsPer(it)!), l: 'cada porção' }] : []),
      ]
    : [
        { I: Clock, v: it.minutes != null ? `${it.minutes} min` : '—', l: 'tempo' },
        { I: Users, v: String(it.servings || 2), l: 'porções' },
        { I: Repeat, v: it.uses.length ? `${it.uses.length} ${it.uses.length === 1 ? 'vez' : 'vezes'}` : 'nunca', l: last ? `feito · última ${longDate(last.day)}` : 'feito' },
        { I: Wallet, v: cost == null ? '—' : fmtMoney(cost), l: cost == null ? 'custo (sem preços)' : 'custo pelas compras' },
      ]
  return (
    <div className={cn('fd-facts', stocky && 'is-prod')}>
      {facts.map((f) => (
        <div key={f.l}>
          <i aria-hidden>
            <f.I className="h-4 w-4" />
          </i>
          <b>{f.v}</b>
          <small>{f.l}</small>
        </div>
      ))}
    </div>
  )
}

/** Os ingredientes em pílulas com foto; o que falta no estoque fica marcado. */
function IngChips({ food, it, onOpen }: { food: Food; it: FoodItem; onOpen: (id: string) => void }) {
  const rows = consolidate(needsOf(it, it.servings || 2, food.byId, { t: 'receita', id: it.id, label: it.name }))
  if (!rows.length) return null
  return (
    <div className="fd-ing" aria-label="Ingredientes">
      {rows.map((r) => {
        const ing = food.byId.get(r.itemId)
        if (!ing) return null
        const miss = lacks(ing, r.need, r.unit)
        return (
          <button key={r.itemId + (r.unit ?? '')} type="button" className={miss ? 'is-miss' : undefined} onClick={() => onOpen(ing.id)} title={miss ? 'Falta no estoque' : undefined}>
            <Photo src={ing.photo} alt="" className="fd-ing-ph" fallback={<span className="fd-ing-ph is-empty">{foodEmoji(ing.name, ing.name.slice(0, 1))}</span>} />
            {miss && <span className="sr-only">Falta: </span>}
            {ing.name} {r.need ? <small>{fmtQty(r.need, r.unit)}</small> : null}
          </button>
        )
      })}
    </div>
  )
}

/** Pôr numa refeição: o dia e o horário em pílulas. */
export function PutInMeal({ food, it, onClose }: { food: Food; it: FoodItem; onClose: () => void }) {
  const [day, setDay] = useState(todayISO())
  const [slot, setSlot] = useState<MealSlot>(slotsFor(it, food.catOf(it.category))[0]!)
  return (
    <Dialog accent="#2f7a55" open onOpenChange={(o) => !o && onClose()} title={`Pôr no cardápio: ${it.name}`}>
      <div className="flex flex-col gap-3">
        <TextField label="Dia" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        <div className="fd-pills" role="group" aria-label="Horário">
          {MEAL_SLOTS.map((s) => (
            <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(s)}>
              {MEAL_SLOT_LABELS[s]}
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              if (day) food.addToMeal(day, slot, it.id)
              onClose()
            }}
          >
            Pôr no cardápio
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
