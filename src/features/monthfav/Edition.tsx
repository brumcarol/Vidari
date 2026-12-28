import { useMemo, useState, type CSSProperties } from 'react'
import { Check, ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react'
import type { FavItem } from '@/domain/entities'
import { answerRows, cap, editionQuestions, FAV_COLOR, FAV_COLORS, FAV_PART_LABEL, FAV_PARTS, monthLong, monthName, setAnswer, shiftMonth } from '@/domain/favorites'
import { matchesQuery } from '@/lib/search'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { AddFavorite } from './AddFavorite'
import type { FavView, MonthFavs } from './data'
import { EditionDialog } from './EditionDialog'
import { Button, toast } from './kit'
import { resolveFav, type Resolved } from './sources'
import { Auto, bandColor, Cover, Note, Pills, ratingOf, useLatest } from './ui'

export const VIEWS = [['galeria', 'Galeria'], ['lista', 'Lista'], ['tabela', 'Tabela']] as const
export type Row = { i: FavItem; r: Resolved }
export const rowsOf = (favs: MonthFavs, month: string): Row[] => (favs.byMonth.get(month) ?? []).map((i) => ({ i, r: resolveFav(i, favs.src) }))
/** Os favoritos por categoria, na ordem das categorias dela (o principal primeiro). */
export function groupRows(favs: MonthFavs, rows: Row[]) {
  const order = [...favs.categories.map((c) => c.id), '']
  return order.map((id) => ({ id, name: favs.catName(id), rows: rows.filter((x) => (favs.catOf(x.i.categoryId) ? x.i.categoryId : '') === id).sort((a, b) => Number(b.i.main) - Number(a.i.main) || a.i.position - b.i.position) })).filter((g) => g.rows.length)
}
export const imagesOf = (rows: Row[]) => [...rows].sort((a, b) => Number(b.i.top) - Number(a.i.top) || Number(b.i.main) - Number(a.i.main)).map((x) => x.r.image).filter((x): x is string => !!x)

export const ItemRow = ({ x, favs, onOpen, right, why }: { x: Row; favs: MonthFavs; onOpen: () => void; right?: string; why?: boolean }) => (
  <li>
    <button type="button" onClick={onOpen}>
      <Cover thumb r={x.r} type={x.i.refType} />
      <span>
        <b>{x.r.title}</b>
        <small>{[!why && favs.catName(x.i.categoryId), favs.subOf(x.i)?.name].filter(Boolean).join(' · ')}</small>
        {why && x.i.why && <p>{x.i.why}</p>}
      </span>
      {right ? <span className="fm-sm">{right}</span> : <Note n={ratingOf(x.i, x.r)} />}
    </button>
  </li>
)

/** Um favorito na galeria: a capa de verdade, a etiqueta embaixo dela e o nome. */
export const Card = ({ x, sub, onOpen }: { x: Row; sub?: string | null; onOpen: () => void }) => (
  <button type="button" className={cn('fm-g', x.r.image && !x.r.tall && 'is-w')} onClick={onOpen}>
    <Cover r={x.r} type={x.i.refType} />
    {x.i.top ? <span className="fm-mk">Favorito do mês</span> : x.i.main ? <span className="fm-mk">Principal</span> : null}
    <b>{x.r.title}</b>
    <small>
      {sub} <Note n={ratingOf(x.i, x.r)} />
    </small>
  </button>
)

type SortKey = 'nome' | 'categoria' | 'tipo' | 'nota' | 'origem'
function Table({ favs, rows, onOpen }: { favs: MonthFavs; rows: Row[]; onOpen: (id: string) => void }) {
  const [sort, setSort] = useState<{ k: SortKey; d: 1 | -1 }>({ k: 'nome', d: 1 })
  const val = (x: Row, k: SortKey) => (k === 'nome' ? x.r.title : k === 'categoria' ? favs.catName(x.i.categoryId) : k === 'tipo' ? (favs.subOf(x.i)?.name ?? '') : k === 'nota' ? (ratingOf(x.i, x.r) ?? null) : (x.r.origin ?? 'Manual'))
  const sorted = [...rows].sort((a, b) => {
    const [x, y] = [val(a, sort.k), val(b, sort.k)]
    // sem nota fica sempre no fim, nunca vale zero
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
    return (typeof x === 'number' ? x - (y as number) : x.localeCompare(y as string, 'pt-BR')) * sort.d
  })
  return (
    <div className="fm-sc">
      <table aria-label="Favoritos do mês">
        <thead>
          <tr>
            {([['nome', 'Nome'], ['categoria', 'Categoria'], ['tipo', 'Tipo'], ['nota', 'Nota'], ['origem', 'De onde vem']] as const).map(([k, l]) => (
              <th key={k} className={k === 'tipo' || k === 'origem' ? 'fm-hm' : undefined} aria-sort={sort.k === k ? (sort.d > 0 ? 'ascending' : 'descending') : 'none'}>
                <button type="button" onClick={() => setSort({ k, d: sort.k === k ? (-sort.d as 1 | -1) : 1 })}>
                  {l} <span aria-hidden>{sort.k === k ? (sort.d > 0 ? '↑' : '↓') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((x) => (
            <tr key={x.i.id} onClick={() => onOpen(x.i.id)}>
              <td>
                <button type="button" className="fm-tb" onClick={(e) => (e.stopPropagation(), onOpen(x.i.id))}>
                  {x.r.title}
                </button>
              </td>
              <td>{favs.catName(x.i.categoryId)}</td>
              <td className="fm-hm">{favs.subOf(x.i)?.name}</td>
              <td>{ratingOf(x.i, x.r) ? <Note n={ratingOf(x.i, x.r)} /> : 'sem nota'}</td>
              <td className="fm-hm">{x.r.origin ?? 'Manual'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * A edição de um mês: a faixa colorida e a folha. É a peça que a futura página de organização vai mostrar:
 * basta passar o mês; com `embedded` ela fica presa nele (sem trocar de mês).
 */
export function MonthEdition({ favs, month, onMonth, onOpen, embedded }: { favs: MonthFavs; month: string; onMonth?: (m: string) => void; onOpen: (id: string) => void; embedded?: boolean }) {
  const [cat, setCat] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [cover, setCover] = useState(false)
  const [q, setQ] = useState('')
  const [sub, setSub] = useState('')
  const [origin, setOrigin] = useState('')
  const e = favs.editions.get(month)
  const color = e?.color ?? FAV_COLOR
  const view = favs.prefs.value.view
  const rows = useMemo(() => rowsOf(favs, month), [favs, month])
  const groups = groupRows(favs, rows)
  const n = rows.length
  const top = rows.find((x) => x.i.top)
  const inCat = rows.filter((x) => cat === null || (favs.catOf(x.i.categoryId) ? x.i.categoryId : '') === cat)
  const filtering = view !== 'galeria'
  const shown = filtering
    ? inCat.filter((x) => (!q.trim() || matchesQuery([x.r.title, x.r.by, x.i.why, x.i.quote, ...x.i.tags].filter(Boolean).join(' '), q)) && (!sub || favs.subOf(x.i)?.name === sub) && (!origin || (origin === 'manual' ? x.r.manual : !x.r.manual)))
    : inCat
  const subs = [...new Set(inCat.map((x) => favs.subOf(x.i)?.name).filter((s): s is string => !!s))]
  const mode = e?.coverMode ?? 'favoritos'
  const pics = mode === 'foto' ? (e?.cover ? [e.cover] : []) : mode === 'colagem' ? (e?.photos ?? []) : imagesOf(rows)
  const answers = useLatest(e?.answers ?? [])
  const qs = answerRows(editionQuestions(favs.questions), e?.answers ?? [])
  const parts = [...(e?.layout ?? []).filter((p) => (FAV_PARTS as readonly string[]).includes(p)), ...FAV_PARTS.filter((p) => !e?.layout.includes(p))]
  const leaf: Record<string, React.ReactNode> = {
    favoritos: n > 0 && (
      <div key="favoritos">
        {filtering && (
          <div className="fm-filters">
            <input className="input" type="search" aria-label="Buscar nos favoritos" placeholder="Buscar" value={q} onChange={(x) => setQ(x.target.value)} />
            <select className="input" aria-label="Filtrar por tipo" value={sub} onChange={(x) => setSub(x.target.value)}>
              <option value="">Todos os tipos</option>
              {subs.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select className="input" aria-label="Filtrar por origem" value={origin} onChange={(x) => setOrigin(x.target.value)}>
              <option value="">Ligados e manuais</option>
              <option value="ligado">Só os ligados</option>
              <option value="manual">Só os manuais</option>
            </select>
          </div>
        )}
        {view === 'galeria' ? (
          groupRows(favs, shown).map((g) => (
            <section className="fm-sec" key={g.id}>
              <h3>
                {g.name}
                <small>{g.rows.length}</small>
              </h3>
              <div className="fm-gal">
                {g.rows.map((x) => <Card key={x.i.id} x={x} sub={favs.subOf(x.i)?.name} onOpen={() => onOpen(x.i.id)} />)}
              </div>
            </section>
          ))
        ) : view === 'lista' ? (
          <ul className="fm-li" aria-label="Favoritos do mês">
            {groupRows(favs, shown).flatMap((g) => g.rows).map((x) => <ItemRow key={x.i.id} x={x} favs={favs} onOpen={() => onOpen(x.i.id)} />)}
          </ul>
        ) : (
          <Table favs={favs} rows={shown} onOpen={onOpen} />
        )}
        {!shown.length && <p className="fm-none">Nada com esses filtros.</p>}
      </div>
    ),
    fotos: !!e?.photos.length && mode !== 'colagem' && (
      <section className="fm-sec" key="fotos">
        <h3>{FAV_PART_LABEL.fotos}</h3>
        <div className="fm-photos">
          {e.photos.map((p, i) => <Photo key={p} src={p} alt={`Foto ${i + 1} de ${monthLong(month)}`} />)}
        </div>
      </section>
    ),
    perguntas: qs.length > 0 && (
      <section className="fm-sec" key="perguntas">
        <h3>{FAV_PART_LABEL.perguntas}</h3>
        <div className="fm-form">
          {qs.map((x) => (
            <Auto key={`${month}${x.id}`} label={x.text} value={x.a} onSave={(a) => favs.patchEdition(month, { answers: (answers.current = setAnswer(answers.current, x, a)) })} />
          ))}
        </div>
      </section>
    ),
    anotacoes: !!e?.notes?.trim() && (
      <section className="fm-sec" key="anotacoes">
        <h3>{FAV_PART_LABEL.anotacoes}</h3>
        <p className="fm-text">{e.notes}</p>
      </section>
    ),
  }
  const go = (d: number) => (setCat(null), onMonth?.(shiftMonth(month, d)))
  return (
    <>
      <div className="page-toolbar">
        <Pills label="Visualização" tabs value={view} options={VIEWS} onChange={(v: FavView) => favs.prefs.save({ view: v })} />
        <span className="fm-sm" role="status">
          {n} {n === 1 ? 'favorito' : 'favoritos'}
          {cat !== null && ` · ${favs.catName(cat)}`}
        </span>
        <Button className="ml-auto" onClick={() => setAdding(true)}>
          <Plus aria-hidden className="size-4" /> Favorito
        </Button>
      </div>
      <div className="fm-ed" style={{ '--c': bandColor(color) } as CSSProperties}>
        <aside className="fm-band" aria-label={`Edição de ${monthLong(month)}`}>
          <div className="fm-mnav">
            {!embedded && (
              <button type="button" className="fm-ic" aria-label="Mês anterior" onClick={() => go(-1)}>
                <ChevronLeft aria-hidden />
              </button>
            )}
            <h2>
              {cap(monthName(month))} <span>{month.slice(0, 4)}</span>
            </h2>
            {!embedded && (
              <button type="button" className="fm-ic" aria-label="Próximo mês" onClick={() => go(1)}>
                <ChevronRight aria-hidden />
              </button>
            )}
          </div>
          {pics.length > 0 && (
            <div className={cn('fm-cover', `is-${Math.min(4, pics.length)}`)} aria-hidden>
              {pics.slice(0, 4).map((p, i) => <span key={`${p}${i}`}><Photo src={p} alt="" /></span>)}
            </div>
          )}
          <div className="fm-words">
            {e?.title && <b className="fm-title">{e.title}</b>}
            {e?.word ? <div className="fm-word">{e.word}</div> : <button type="button" className="fm-word is-empty" onClick={() => setCover(true)}>Palavra do mês</button>}
            {e?.phrase && <p>{e.phrase}</p>}
          </div>
          {top && (
            <button type="button" className="fm-big" onClick={() => onOpen(top.i.id)}>
              <Cover thumb r={top.r} type={top.i.refType} />
              <span>
                <small>Favorito do mês</small>
                <b>{top.r.title}</b>
              </span>
            </button>
          )}
          {n > 0 && (
            <div className="fm-cats" role="group" aria-label="Categorias do mês">
              <button type="button" aria-pressed={cat === null} onClick={() => setCat(null)}>
                Tudo<span>{n}</span>
              </button>
              {groups.map((g) => (
                <button key={g.id} type="button" aria-pressed={cat === g.id} onClick={() => setCat(cat === g.id ? null : g.id)}>
                  {g.name}
                  <span>{g.rows.length}</span>
                </button>
              ))}
            </div>
          )}
          <div className="fm-dots" role="group" aria-label="Cor da edição">
            {FAV_COLORS.map((c) => <button key={c} type="button" style={{ background: c }} aria-label={`Cor ${c}`} aria-pressed={color === c} onClick={() => favs.patchEdition(month, { color: c })} />)}
          </div>
          <div className="fm-end">
            <button
              type="button"
              className="fm-done"
              aria-pressed={!!e?.done}
              onClick={() => {
                favs.finish(month, !e?.done)
                toast({ message: e?.done ? 'Mês reaberto' : 'Mês concluído. Dá para reabrir quando quiser.' })
              }}
            >
              {e?.done && <Check aria-hidden />} {e?.done ? 'Mês concluído' : 'Concluir o mês'}
            </button>
            <button type="button" className="fm-ic" aria-label="Editar a capa, a palavra e a frase" onClick={() => setCover(true)}>
              <Pencil aria-hidden />
            </button>
          </div>
        </aside>
        <div className="fm-leaf">
          {n === 0 && (
            <div className="fm-empty">
              <h3>{cap(monthLong(month))} ainda está em branco</h3>
              <p>Preencha só o que quiser, agora ou depois.</p>
              <Button onClick={() => setAdding(true)}>
                <Plus aria-hidden className="size-4" /> Primeiro favorito
              </Button>
            </div>
          )}
          {parts.map((p) => leaf[p])}
        </div>
      </div>
      {adding && <AddFavorite favs={favs} month={month} color={color} onClose={() => setAdding(false)} onSaved={(id, isNew) => (setAdding(false), setCat(null), !isNew && onOpen(id))} />}
      {cover && <EditionDialog favs={favs} month={month} onClose={() => setCover(false)} />}
    </>
  )
}
