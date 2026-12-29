import { useState } from 'react'
import { BookMarked, Image, LibraryBig, Link2, List, Plus, Table2, UserPen } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { useCollection, useInsert } from '@/data/hooks'
import type { Book } from '@/domain/entities'
import type { SpiritArea } from '@/domain/practices'
import { AREA_NAME } from '@/domain/spirit'
import { matchesQuery } from '@/lib/search'
import { BookDialog } from '../books/BookDialog'
import { HardBook } from '../books/HardBook'
import { MiniShelf } from '../books/MiniShelf'
import { NotionTable, textCol } from '../common/NotionTable'
import { PageHeader } from '../common/PageHeader'
import { ViewsMenu, ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { Photo } from '../explore/PhotoField'
import { usePeek } from '../item/peek'
import { PickLinksDialog } from '../links/LinksPanel'
import { useOpenRef } from '../links/useLinkables'
import { usePreference } from '../prefs/usePreference'
import { useSpirit, type SpiritData } from './data'
import { CAT_LABEL, LIB, useSpiritItems, type Cat } from './library'
import { Loading, WRAP } from './ui'

const EMPTY: never[] = []
const VIEWS = [
  { id: 'estante', label: 'Estante', icon: LibraryBig, hint: 'os livros em pé na tábua' },
  { id: 'capas', label: 'Capas', icon: Image, hint: 'só as capas' },
  { id: 'livro', label: 'Livro', icon: BookMarked, hint: 'livros de capa dura' },
  { id: 'lista', label: 'Lista', icon: List, hint: 'um embaixo do outro' },
  { id: 'tabela', label: 'Tabela', icon: Table2, hint: 'com colunas e filtros' },
  { id: 'autor', label: 'Autor', icon: UserPen, hint: 'as capas juntas por autor' },
]
const STATUS: Record<string, string> = { quero: 'Quero ler', lendo: 'Lendo', lido: 'Lido', pausado: 'Pausado', abandonado: 'Abandonado' }

export function SpiritLibraryPage() {
  const data = useSpirit()
  return (
    <>
      <PageHeader page={pageByKey('biblioteca-espiritual')!} />
      <div className={WRAP}>{data.loading ? <Loading data={data} /> : <SpiritLibrary data={data} />}</div>
    </>
  )
}

/** A Biblioteca geral, só com o que está ligado à Espiritualidade: os mesmos registros, uma única vez. */
export function SpiritLibrary({ area, data }: { area?: SpiritArea; data: SpiritData }) {
  const items = useSpiritItems(data)
  const all = useCollection('books').data ?? EMPTY
  const openRef = useOpenRef()
  const peek = usePeek((s) => s.open)
  const link = useInsert('entity_links')
  const pref = usePreference('biblioteca-espiritual', { on: ['estante', 'capas', 'livro'], view: 'estante' })
  const [cat, setCat] = useState<Cat | 'tudo'>(area ?? 'tudo')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [creating, setCreating] = useState(false)
  const view = pref.value.on.includes(pref.value.view) ? pref.value.view : pref.value.on[0]!
  const mine = items.filter((x) => (cat === 'tudo' || x.cats.has(cat)) && (!q.trim() || matchesQuery(`${x.item.title} ${x.item.sub} ${[...x.nodes.values()].join(' ')}`, q)))
  const books = mine.filter((x) => x.item.type === 'livro').map((x) => all.find((b) => b.id === x.item.id)).filter((b): b is Book => !!b)
  const rest = mine.filter((x) => x.item.type !== 'livro')
  const open = (b: Book) => peek({ tipo: 'livro', id: b.id })
  const from = area ?? (cat === 'pombagira' ? 'pombagira' : 'bruxaria')
  const target = cat === 'adivinhacoes' ? data.nodes.find((n) => n.builtinKey?.endsWith(':adivinhacoes')) : data.of('livro', `${from}-grimorio`)[0]
  const toggle = (id: string) => {
    const on = pref.value.on.includes(id) ? pref.value.on.filter((x) => x !== id) : VIEWS.map((v) => v.id).filter((x) => x === id || pref.value.on.includes(x))
    if (on.length) pref.save({ on, view: on.includes(view) ? view : on[0]! })
  }
  const cover = (b: Book) => (
    <li key={b.id}>
      <button type="button" className="sp-lib-book" onClick={() => open(b)} aria-label={`Abrir ${b.title}`}>
        <span className="sp-lib-img">{b.cover ? <Photo src={b.cover} alt="" /> : <i aria-hidden>{b.title.slice(0, 1)}</i>}</span>
        <b>{b.title}</b>
        {b.author && <small>{b.author}</small>}
      </button>
    </li>
  )
  const authors = [...new Set(books.map((b) => b.author?.trim() || 'Sem autor'))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  return (
    <section aria-label="Biblioteca" className="flex flex-col gap-4">
      <div className="page-toolbar">
        <ViewTabs label="Ver a biblioteca" options={VIEWS as never} enabled={VIEWS.map((v) => v.id).filter((id) => pref.value.on.includes(id))} value={view} onChange={(v) => pref.save({ on: pref.value.on, view: v })} />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <SearchBox className="tb-search" label="Buscar na Biblioteca" value={q} onChange={setQ} />
          <ViewsMenu pageLabel="Biblioteca" options={VIEWS as never} enabled={pref.value.on as never} onToggle={toggle as never} />
          {target && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
                <Link2 aria-hidden /> Da Biblioteca
              </Button>
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus aria-hidden /> Livro
              </Button>
            </>
          )}
        </span>
      </div>
      {!area && (
        <div className="page-toolbar">
          <ViewTabs label="De onde são os livros" options={[{ id: 'tudo', label: 'Todos' }, ...(Object.keys(CAT_LABEL) as Cat[]).map((c) => ({ id: c, label: CAT_LABEL[c] }))] as never} enabled={['tudo', ...(Object.keys(CAT_LABEL) as Cat[])]} value={cat} onChange={(c) => setCat(c as Cat | 'tudo')} />
        </div>
      )}
      <p className="sp-count m-0">{books.length === 1 ? '1 livro' : `${books.length} livros`}</p>
      {!books.length ? (
        <p className="m-0 text-muted">{q.trim() ? 'Nenhum livro com esse nome.' : `Ponha um livro novo ou traga um da Biblioteca geral${cat === 'tudo' ? '' : ` para ${CAT_LABEL[cat]}`}. O livro continua sendo um só.`}</p>
      ) : view === 'estante' ? (
        <MiniShelf books={books} scale={7.4} label="Estante" onOpen={open} />
      ) : view === 'livro' ? (
        <ul className="hb-grid" aria-label="Livros de capa dura">
          {books.map((b) => (
            <li key={b.id} className="hb-item">
              <button type="button" className="hb-open" onClick={() => open(b)} aria-label={`Abrir ${b.title}`}>
                <HardBook book={b} />
                <b className="line-clamp-2">{b.title}</b>
                {b.author && <span className="hb-sub line-clamp-1">{b.author}</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : view === 'lista' ? (
        <ul className="sp-lines card" aria-label="Livros">
          {books.map((b) => (
            <li key={b.id}>
              <button type="button" onClick={() => open(b)}>
                <span>{b.title}</span>
                <small>{[b.author, STATUS[b.status]].filter(Boolean).join(' · ')}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : view === 'tabela' ? (
        <NotionTable
          label="Livros"
          rows={books}
          rowKey={(b) => b.id}
          searchText={(b) => b.title}
          countLabel={(n) => (n === 1 ? '1 livro' : `${n} livros`)}
          columns={[
            textCol<Book>('title', 'Livro', (b) => b.title, { fixed: true, filter: undefined, group: undefined, cell: (b) => (
              <button type="button" className="pend-title text-left" onClick={() => open(b)}>
                {b.title}
              </button>
            ) }),
            textCol<Book>('autor', 'Autor', (b) => b.author ?? ''),
            textCol<Book>('status', 'Status', (b) => STATUS[b.status] ?? ''),
            textCol<Book>('de', 'De', (b) => [...(items.find((x) => x.item.id === b.id)?.cats ?? [])].map((c) => CAT_LABEL[c]).join(', ')),
          ]}
        />
      ) : view === 'autor' ? (
        authors.map((a) => (
          <section key={a} aria-label={a}>
            <h2 className="sp-h3">{a}</h2>
            <ul className="sp-lib">{books.filter((b) => (b.author?.trim() || 'Sem autor') === a).map(cover)}</ul>
          </section>
        ))
      ) : (
        <ul className="sp-lib" aria-label="Capas">
          {books.map(cover)}
        </ul>
      )}
      {rest.length > 0 && (
        <section aria-label="Filmes, séries e músicas">
          <h2 className="sp-h3">Filmes, séries e músicas</h2>
          <ul className="sp-lib">
            {rest.map((x) => (
              <li key={`${x.item.type}:${x.item.id}`}>
                <button type="button" onClick={() => openRef({ type: x.item.type, id: x.item.id })}>
                  <span className="sp-lib-img">{x.item.image ? <Photo src={x.item.image} alt="" /> : <i aria-hidden>{x.item.title.slice(0, 1)}</i>}</span>
                  <b>{x.item.title}</b>
                  <small>{x.item.sub}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {target && <PickLinksDialog open={adding} me={{ type: 'espirito', id: target.id }} title={`Da Biblioteca para ${cat === 'adivinhacoes' ? 'Adivinhações' : AREA_NAME[from]}`} only={LIB} relation="material de estudo" onClose={() => setAdding(false)} />}
      <BookDialog book={null} open={creating} onOpenChange={setCreating} onCreated={(id) => target && link.mutate({ fromType: 'espirito', fromId: target.id, toType: 'livro', toId: id, relation: 'material de estudo', note: null } as never)} />
    </section>
  )
}
