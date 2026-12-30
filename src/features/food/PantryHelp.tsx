import { useState } from 'react'
import { Button, Dialog, TextArea } from '@/design-system/components'
import { CAT_EXAMPLES, findNamed, guessCats, OLD_CATS } from '@/domain/kitchen'
import type { Food } from './useFood'

/** As categorias do que se compra, com exemplos. As antigas só entram quando já têm alguma coisa. */
export const pantryCats = (food: Food, keep: string[] = []) => food.foodCats.filter((c) => c.id !== 'receitas' && (!OLD_CATS.includes(c.id) || keep.includes(c.id)))

/** “Onde coloco?” (30/12): o que é Biblioteca, o que é receita e o que é prato, e onde fica cada coisa. */
export function WhereDialog({ food, onClose }: { food: Food; onClose: () => void }) {
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} accent="#2f7a55" title="Onde coloco?">
      <div className="wh">
        <ol className="wh-path">
          <li>
            <b>Comprou, vai na Biblioteca</b>
            <span>Peito de frango, arroz, leite, pó de café. Cadastra uma vez só.</span>
          </li>
          <li>
            <b>Preparou, vira receita</b>
            <span>Frango xadrez e frango desfiado são receitas feitas com o peito de frango. Bolo, café gelado e vitamina também.</span>
          </li>
          <li>
            <b>Fez para guardar, é Feito em casa</b>
            <span>Mistura de cappuccino, gelo de café. É uma receita que fica pronta no estoque e entra em outra receita.</span>
          </li>
          <li>
            <b>Vai comer, monta o prato</b>
            <span>Junta as receitas e o que for simples, e põe no dia.</span>
          </li>
        </ol>
        <CoffeeStart food={food} />
        <section>
          <h3>Categorias da Biblioteca</h3>
          <dl className="wh-cats">
            {pantryCats(food).map((c) => (
              <div key={c.id}>
                <dt>{c.label}</dt>
                {CAT_EXAMPLES[c.id] && <dd>{CAT_EXAMPLES[c.id]}</dd>}
              </div>
            ))}
          </dl>
        </section>
      </div>
    </Dialog>
  )
}

/** Cadastrar vários de uma vez (30/12): um nome por linha, cada um já na categoria, e ela confere antes. */
export function ManyDialog({ food, onClose }: { food: Food; onClose: () => void }) {
  const [text, setText] = useState('')
  const [cats, setCats] = useState<Record<string, string>>({})
  const names = [...new Map(text.split('\n').map((s) => s.trim().replace(/^[-•*]\s*/, '').slice(0, 200)).filter(Boolean).map((s) => [s.toLowerCase(), s.charAt(0).toUpperCase() + s.slice(1)])).values()]
  const items = food.items.filter((i) => i.kind === 'ingrediente')
  const rows = names.map((name) => ({ name, has: findNamed(name, items).same, cats: cats[name] != null ? (cats[name] ? [cats[name]!] : []) : guessCats(name) }))
  const fresh = rows.filter((r) => !r.has)
  const options = pantryCats(food)
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} accent="#2f7a55" title="Cadastrar vários" description="Escreva um embaixo do outro. O app já separa por categoria, e você confere.">
      <div className="mn-w">
        <TextArea label="Produtos, um por linha" value={text} onChange={(e) => setText(e.target.value)} rows={7} placeholder={'Açúcar\nFarinha de trigo\nFermento'} autoFocus />
        {rows.length > 0 && (
          <ul className="mn" aria-label="Conferir">
            {rows.map((r) => (
              <li key={r.name}>
                <b>{r.name}</b>
                {r.has ? (
                  <small>já está na Biblioteca</small>
                ) : (
                  <span>
                    <select aria-label={`Categoria de ${r.name}`} value={r.cats[0] ?? ''} onChange={(e) => setCats((s) => ({ ...s, [r.name]: e.target.value }))}>
                      <option value="">Escolha a categoria</option>
                      {options.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    {r.cats.length > 1 && <small>e também {r.cats.slice(1).map((c) => food.catOf(c)?.label).join(', ')}</small>}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!fresh.length} onClick={() => (food.addProducts(fresh), onClose())}>
            {fresh.length ? `Cadastrar ${fresh.length}` : 'Cadastrar'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

const COFFEES: { name: string; category: string; unit?: string; of: string[]; steps: string[] }[] = [
  { name: 'Mistura de cappuccino', category: 'receitas:caseiro', unit: 'colher', of: ['Leite em pó', 'Chocolate em pó', 'Café solúvel'], steps: ['Misturar tudo e guardar num pote fechado'] },
  { name: 'Cappuccino quente', category: 'receitas:cafe-quente', of: ['Mistura de cappuccino', 'Leite', 'Chantilly'], steps: ['Esquentar o leite', 'Misturar com a mistura de cappuccino', 'Pôr o chantilly por cima'] },
  { name: 'Gelo de café', category: 'receitas:caseiro', unit: 'un', of: ['Pó de café'], steps: ['Fazer o café e deixar esfriar', 'Congelar na forma de gelo'] },
  { name: 'Café gelado', category: 'receitas:cafe-gelado', of: ['Gelo de café', 'Leite', 'Chocolate em pó', 'Calda de caramelo', 'Chantilly'], steps: ['Bater as pedras de café com o leite e o chocolate em pó', 'Pôr a calda de caramelo no copo', 'Pôr o chantilly por cima'] },
]
/** Os cafés que ela contou, prontos para completar: só entram quando ela toca, sem quantidade inventada. O que já existe não repete. */
export function CoffeeStart({ food }: { food: Food }) {
  const has = (name: string) => findNamed(name, food.items).same
  const missing = COFFEES.filter((c) => !has(c.name))
  if (!missing.length || food.loading) return null
  const start = () => {
    const ids = new Map<string, string>()
    const names = [...new Set(missing.flatMap((c) => c.of))].filter((n) => !COFFEES.some((c) => c.name === n))
    for (const n of names) if (has(n)) ids.set(n, has(n)!.id)
    const fresh = names.filter((n) => !ids.has(n))
    food.addProducts(fresh.map((name) => ({ name, cats: guessCats(name) }))).forEach((id, i) => ids.set(fresh[i]!, id))
    missing.forEach((c, i) => {
      const ingredients = c.of.map((n) => ({ id: ids.get(n) ?? has(n)?.id ?? '', qty: null, unit: null })).filter((g) => g.id)
      ids.set(c.name, food.insertItem.mutate({ kind: 'preparo', name: c.name, category: c.category, unit: c.unit ?? null, servings: 1, ingredients, parts: [], steps: c.steps, links: [], uses: [], favorite: false, stock: null, position: Date.now() + 50 + i } as never))
    })
  }
  return (
    <section className="cf" aria-label="Começar pelos seus cafés">
      <div>
        <h3>Começar pelos seus cafés</h3>
        <p>{missing.map((c) => c.name).join(', ')}. Entram com os ingredientes e o modo de fazer; você só completa as quantidades.</p>
      </div>
      <Button size="sm" onClick={start}>
        Criar
      </Button>
    </section>
  )
}
