import { useMemo, useState } from 'react'
import { Check, Plus, Shuffle } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { WardrobeItem } from '@/domain/entities'
import { colorRelation, fold, isAvailable, itemText, itemTitle, optColor, optName, roleOf, ROLE_LABELS, suggest, type Role, type Suggestion } from '@/domain/wardrobe'
import { cn } from '@/lib/cn'
import { dateShort } from '@/lib/format'
import { SearchBox } from '../common/SearchBox'
import { FavStar } from '../common/FavStar'
import { PillSelect } from '../common/Toolbar'
import { SubTabs, VHead } from '../visual/parts'
import { Empty, ItemPhoto, OptionChips } from './parts'
import { LookCanvas } from './lookView'
import { useWardrobeActions, useWardrobeNav, type Wardrobe } from './useWardrobe'
import { useWardrobeUI } from './ui'

/** Montar looks: combinar a partir de uma peça (com o porquê de cada sugestão) e a lista dos looks salvos. */
export function LooksPart({ w }: { w: Wardrobe }) {
  const nav = useWardrobeNav()
  const tab = nav.aba === 'meus' ? 'meus' : 'combinar'
  return (
    <div className="gr-looks">
      <SubTabs
        label="Looks"
        value={tab}
        onChange={(v) => nav.setSub({ aba: v === 'combinar' ? undefined : v })}
        options={[
          { value: 'combinar', label: 'Combinar a partir de uma peça' },
          { value: 'meus', label: 'Meus looks', n: w.looks.length },
        ]}
      />
      {tab === 'combinar' ? <Combine w={w} /> : <MyLooks w={w} />}
    </div>
  )
}

/** Escolher a peça principal (busca + grade). */
function PiecePicker({ w, onPick, label }: { w: Wardrobe; onPick: (it: WardrobeItem) => void; label: string }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const needle = fold(q.trim())
    return w.items.filter((i) => !i.archived && roleOf(i, w.o) !== 'outro' && (!needle || itemText(i, w.o).includes(needle)))
  }, [w.items, w.o, q])
  return (
    <div className="gr-picker">
      <SearchBox value={q} onChange={setQ} label={label} />
      {list.length ? (
        <ul className="gr-pick-grid">
          {list.map((it) => (
            <li key={it.id}>
              <button type="button" className={cn('gr-pick', !isAvailable(it, w.o) && 'is-away')} onClick={() => onPick(it)}>
                <ItemPhoto item={it} o={w.o} />
                <span>{itemTitle(it, w.o)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{w.items.length ? 'Nenhuma peça com essa busca.' : 'Cadastre peças no acervo para montar looks com elas.'}</p>
      )}
    </div>
  )
}

const LESSONS: { title: string; text: string }[] = [
  { title: 'Harmonia', text: 'Cores vizinhas no círculo (azul e verde, rosa e vermelho) ou tom sobre tom dão um visual calmo. Um neutro (preto, branco, bege, jeans, marinho) faz a ponte entre quase todas.' },
  { title: 'Contraste', text: 'Cores opostas (azul e laranja, roxo e amarelo) ou uma clara com uma escura chamam atenção. Funciona bem com uma peça forte e o resto mais calmo.' },
  { title: 'Volume', text: 'Uma peça mais larga pede outra mais justa para equilibrar a silhueta (blusa ampla com calça reta, saia rodada com blusa ajustada). Duas largas também podem: aí é escolha, não descuido.' },
  { title: 'Estilo', text: 'Peças que dividem um estilo (clássico, esportivo, romântico…) conversam com facilidade. Misturar estilos é um jeito de criar: uma peça “de fora” dá personalidade.' },
  { title: 'Ocasião', text: 'Pense em onde vai e no clima. As sugestões sobem quando a peça está marcada para a ocasião e o clima escolhidos, e descem quando está marcada para outros.' },
]

/** Combinação inteligente: peça principal → ocasião e clima → sugestões por parte, cada uma com o motivo. */
function Combine({ w }: { w: Wardrobe }) {
  const nav = useWardrobeNav()
  const ui = useWardrobeUI()
  const main = nav.peca ? w.itemById.get(nav.peca) : undefined
  const [occasion, setOccasion] = useState<string | null>(null)
  const [climate, setClimate] = useState<string | null>(null)
  const [picked, setPicked] = useState<Partial<Record<Role, string>>>({})
  const sugg = useMemo(() => (main ? suggest(main, w.items, w.o, { occasion, climate }) : new Map<Role, Suggestion[]>()), [main, w.items, w.o, occasion, climate])
  const chosen = Object.values(picked)
    .map((id) => (id ? w.itemById.get(id) : undefined))
    .filter((x): x is WardrobeItem => !!x)
  const all = main ? [main, ...chosen] : []

  if (!main)
    return (
      <section className="vi-card">
        <VHead title="Escolha a peça principal" text="A partir dela, o app mostra peças suas que combinam, sempre dizendo o porquê. Peças na lavanderia (ou em outro estado fora de uso) não entram nas sugestões." />
        <PiecePicker w={w} label="Buscar a peça principal" onPick={(it) => (setPicked({}), nav.setSub({ peca: it.id }))} />
      </section>
    )

  const notes = lookNotes(w, all)
  const shuffle = () => {
    // a próxima melhor de cada parte já escolhida
    const next: Partial<Record<Role, string>> = {}
    for (const [role, list] of sugg) {
      if (!picked[role]) continue
      const i = list.findIndex((s) => s.item.id === picked[role])
      next[role] = list[(i + 1) % list.length]?.item.id
    }
    setPicked(next)
  }

  return (
    <div className="gr-combine">
      <section className="vi-card gr-combine-head">
        <div className="gr-main-piece">
          <ItemPhoto item={main} o={w.o} className="gr-main-pic" />
          <div className="min-w-0">
            <span className="gr-label">Peça principal</span>
            <b className="block">{itemTitle(main, w.o)}</b>
            <small className="text-muted">{ROLE_LABELS[roleOf(main, w.o)]}</small>
            {!isAvailable(main, w.o) && <small className="block text-danger">Ela está fora de uso agora ({optName(w.o, 'estado', main.status)}).</small>}
            <div className="mt-2">
              <Button size="sm" variant="secondary" onClick={() => (setPicked({}), nav.setSub({ peca: undefined }))}>
                Trocar a peça principal
              </Button>
            </div>
          </div>
        </div>
        <div className="gr-context">
          <OptionChips o={w.o} kind="ocasiao" multi={false} label="Ocasião" value={occasion ? [occasion] : []} onChange={(v) => setOccasion(v[0] ?? null)} />
          <OptionChips o={w.o} kind="clima" multi={false} label="Clima (você escolhe)" value={climate ? [climate] : []} onChange={(v) => setClimate(v[0] ?? null)} />
        </div>
      </section>

      {roleOf(main, w.o) === 'outro' && <Empty>Esta peça está numa categoria sem tipo de combinação. Em Organizar › Categorias, diga se ela é parte de cima, de baixo, sapato, etc.</Empty>}

      {[...sugg.keys()].length === 0 && roleOf(main, w.o) !== 'outro' && <Empty>Ainda não há outras peças disponíveis que completem esta. Cadastre mais peças (com a categoria) e volte aqui.</Empty>}

      <div className="gr-roles">
        {[...sugg.entries()].map(([role, list]) => (
          <section key={role} className="vi-card gr-role">
            <VHead title={ROLE_LABELS[role]} level={3}>
              {picked[role] && (
                <Button size="sm" variant="ghost" onClick={() => setPicked({ ...picked, [role]: undefined })}>
                  Tirar
                </Button>
              )}
            </VHead>
            <ul className="gr-sugg-list">
              {list.slice(0, 8).map((s) => {
                const on = picked[role] === s.item.id
                return (
                  <li key={s.item.id}>
                    <button type="button" className={cn('gr-sugg', on && 'is-on')} aria-pressed={on} onClick={() => setPicked({ ...picked, [role]: on ? undefined : s.item.id })}>
                      <span className="gr-sugg-pic">
                        <ItemPhoto item={s.item} o={w.o} />
                        {on && (
                          <span className="gr-sugg-check" aria-hidden>
                            <Check />
                          </span>
                        )}
                      </span>
                      <b>{itemTitle(s.item, w.o)}</b>
                      <small>{s.reasons.slice(0, 2).join(' · ') || 'sem informações para comparar'}</small>
                      {s.cautions[0] && <small className="gr-caution">{s.cautions[0]}</small>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      {chosen.length > 0 && (
        <section className="vi-card gr-result">
          <VHead title="Seu look" level={3} text="Por que estas peças conversam (só com o que está na ficha delas).">
            <Button size="sm" variant="secondary" onClick={shuffle}>
              <Shuffle aria-hidden /> Variar
            </Button>
            <Button size="sm" onClick={() => ui.openLook('novo', { itemIds: all.map((i) => i.id), occasion, climate })}>
              Salvar e ajustar no editor
            </Button>
          </VHead>
          <div className="gr-result-body">
            <ul className="gr-result-pieces">
              {all.map((it) => (
                <li key={it.id}>
                  <ItemPhoto item={it} o={w.o} />
                  <small>{itemTitle(it, w.o)}</small>
                </li>
              ))}
            </ul>
            <ul className="gr-notes">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="vi-card">
        <VHead title="Para aprender a escolher" level={3} text="O app sugere; quem decide é você." />
        <dl className="gr-lessons">
          {LESSONS.map((l) => (
            <div key={l.title}>
              <dt>{l.title}</dt>
              <dd>{l.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}

/** Frases curtas sobre o conjunto: cores, estampas, estilos e ocasiões em comum. */
function lookNotes(w: Wardrobe, all: WardrobeItem[]): string[] {
  const out: string[] = []
  const withColor = all.filter((i) => i.colors[0])
  for (let i = 0; i < withColor.length; i++)
    for (let j = i + 1; j < withColor.length; j++) {
      const a = withColor[i]!
      const b = withColor[j]!
      const r = colorRelation({ key: a.colors[0]!, hex: optColor(w.o, a.colors[0]!) }, { key: b.colors[0]!, hex: optColor(w.o, b.colors[0]!) })
      if (r.kind !== 'outras' || withColor.length <= 3) out.push(`${optName(w.o, 'cor', a.colors[0]!)} + ${optName(w.o, 'cor', b.colors[0]!)}: ${r.text}.`)
    }
  const printed = all.filter((i) => i.patterns.some((p) => p !== 'lisa'))
  if (printed.length === 1) out.push(`Uma peça estampada (${itemTitle(printed[0]!, w.o)}) e o resto liso: a estampa vira o destaque.`)
  if (printed.length >= 2) out.push('Mais de uma estampa: fica mais harmônico se elas dividirem uma cor ou tiverem tamanhos diferentes.')
  const styleCount = new Map<string, number>()
  for (const it of all) for (const s of it.styles) styleCount.set(s, (styleCount.get(s) ?? 0) + 1)
  const common = [...styleCount].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0]
  if (common) out.push(`Estilo em comum: ${optName(w.o, 'estilo', common[0])?.toLowerCase()} (${common[1]} peças).`)
  const away = all.filter((i) => !isAvailable(i, w.o))
  if (away.length) out.push(`${away.map((i) => itemTitle(i, w.o)).join(', ')} está fora de uso agora.`)
  if (!out.length) out.push('Complete cores, estampas e estilos nas fichas para ver as explicações aqui.')
  return [...new Set(out)].slice(0, 8)
}

/** Meus looks: grade com busca, ocasião, favoritos e o número de usos. */
function MyLooks({ w }: { w: Wardrobe }) {
  const ui = useWardrobeUI()
  const act = useWardrobeActions()
  const [q, setQ] = useState('')
  const [occ, setOcc] = useState('')
  const [fav, setFav] = useState<'todos' | 'favoritos'>('todos')
  const [sort, setSort] = useState<'recentes' | 'nome' | 'mais-usados' | 'nunca'>('recentes')
  const list = useMemo(() => {
    const needle = fold(q.trim())
    const out = w.looks.filter((l) => {
      if (fav === 'favoritos' && !l.favorite) return false
      if (occ && !l.occasions.includes(occ)) return false
      if (!needle) return true
      const text = fold([l.name, l.notes, ...l.occasions.map((k) => optName(w.o, 'ocasiao', k)), ...l.styles.map((k) => optName(w.o, 'estilo', k)), ...l.elements.map((e) => e.label)].filter(Boolean).join(' '))
      return text.includes(needle)
    })
    const n = (id: string) => w.lookUsage.get(id)?.count ?? 0
    if (sort === 'nome') out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    if (sort === 'mais-usados') out.sort((a, b) => n(b.id) - n(a.id))
    if (sort === 'nunca') out.sort((a, b) => Number(n(a.id) > 0) - Number(n(b.id) > 0))
    return out
  }, [w.looks, w.o, w.lookUsage, q, occ, fav, sort])
  return (
    <div className="gr-mylooks">
      <div className="page-toolbar">
        <PillSelect label="Mostrar" value={fav} neutral="todos" onChange={setFav} options={[{ value: 'todos', label: 'Todos' }, { value: 'favoritos', label: 'Favoritos' }]} />
        <PillSelect label="Ocasião" value={occ} neutral="" onChange={setOcc} options={[{ value: '', label: 'Todas' }, ...w.o.ocasiao.map((o) => ({ value: o.key, label: o.name }))]} />
        <PillSelect
          label="Ordem"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'recentes', label: 'Mais recentes' },
            { value: 'nome', label: 'Nome' },
            { value: 'mais-usados', label: 'Mais usados' },
            { value: 'nunca', label: 'Nunca usados primeiro' },
          ]}
        />
        <SearchBox value={q} onChange={setQ} label="Buscar looks" className="ml-auto" />
        <Button size="sm" onClick={() => ui.openLook('novo')}>
          <Plus aria-hidden /> Look livre
        </Button>
      </div>
      {w.looks.length === 0 ? (
        <Empty action={<Button onClick={() => ui.openLook('novo')}>Montar um look livre</Button>}>Nenhum look salvo ainda. Combine a partir de uma peça ou monte do seu jeito no editor livre.</Empty>
      ) : list.length === 0 ? (
        <Empty>Nenhum look com esses filtros.</Empty>
      ) : (
        <ul className="gr-look-grid" aria-label="Looks">
          {list.map((l) => {
            const u = w.lookUsage.get(l.id)
            const missing = l.elements.some((e) => e.itemId && !w.itemById.has(e.itemId))
            return (
              <li key={l.id} className="gr-look-card">
                <button type="button" className="gr-look-open" onClick={() => ui.openLook(l.id)} aria-label={`Abrir o look ${l.name}`}>
                  <LookCanvas look={l} itemById={w.itemById} o={w.o} />
                </button>
                <div className="gr-look-meta">
                  <b className="truncate">{l.name}</b>
                  <FavStar on={l.favorite} label={l.name} onChange={(v) => act.updateLook(l.id, { favorite: v })} />
                </div>
                <small className="text-muted">
                  {u ? `usado ${u.count}× · ${dateShort(u.last!)}` : 'ainda não usado'}
                  {l.occasions[0] && ` · ${optName(w.o, 'ocasiao', l.occasions[0])}`}
                </small>
                {missing && <small className="gr-caution">tem peça que saiu do acervo</small>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
