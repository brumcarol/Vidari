import { Fragment, useState } from 'react'
import { Pencil, Plus, Star } from 'lucide-react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { LinksPanel } from '../links/LinksPanel'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { MEDIA_KIND_LABELS, type Book, type Genre, type MediaKind, type Title } from '@/domain/entities'
import { appliesFromCode, countLine, GENRE_QUESTIONS, genreColor, genreCount, genreHue, STARTER_GENRES, subsOf, topGenres } from '@/domain/genres'
import { tagsFromText } from '@/design-system/components'
import { fmtRating } from '@/domain/watch'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { Photo } from '../explore/PhotoField'
import { GenreDialog, type GenreDraft } from './GenreDialog'
import { NotionTable, textCol, type NotionSettings } from '../common/NotionTable'
import { ListStyleSwitch, listStyleOf } from '../common/ListStyle'
import { ColorList, ColorRow } from '../common/ColorRow'
import { PeekPencil } from '../calendar/ItemPencil'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { EditPencil } from '../common/EditPencil'
import { BlockCard, BlockGrid } from '../common/BlockCard'
import { MyOrderScope, useMyOrder } from '../common/MyOrder'

type Filter = 'tudo' | MediaKind

/** Músicas e álbuns da página Música (contam nos gêneros de música). */
function useMusicItems() {
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  return [...tracks, ...albums].filter((x) => !x.deletedAt)
}
const IDS = ['cards', 'list', 'table'] as const
type GView = (typeof IDS)[number] | AnyView
const OPTIONS = allViewOptions(IDS, { cards: 'cartões coloridos', list: 'em árvore' }, {}, { things: true })
const isOwn = (v: GView) => (IDS as readonly string[]).includes(v)
const DEFAULTS: GView[] = ['cards', 'list', 'table']
const EMPTY: never[] = []
const NO_DATES: CalendarData = { events: EMPTY, eventLogs: EMPTY, tasks: EMPTY, taskLogs: EMPTY, routine: EMPTY, routineLogs: EMPTY, habits: EMPTY, habitLogs: EMPTY }
const bg = (g: Genre) => (g.color ? { '--h': genreHue(g.name), '--gc': g.color } : { '--h': genreHue(g.name) }) as unknown as React.CSSProperties

/** Gêneros: todos os gêneros e subgêneros, ligados aos filmes, séries e livros. */
export function GenresPage() {
  const page = pageByKey('generos')!
  const today = todayISO()
  const navigate = useNavigate()
  const q = useCollection('genres')
  const raw = q.data ?? EMPTY
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const music = useMusicItems()
  const insert = useInsert('genres')
  const update = useUpdate('genres')
  const [filter, setFilter] = useState<Filter>('tudo')
  const [onlyFav, setOnlyFav] = useState(false)
  const [find, setFind] = useState('')
  const search = useSearch({ strict: false }) as { g?: string }
  const [selected, setSelected] = useState<string | null>(() => search.g ?? null)
  const [detail, setDetail] = useState<string | null>(() => search.g ?? null)
  const [editing, setEditing] = useState<Genre | null>(null)
  const [draft, setDraft] = useState<GenreDraft | null>(null)
  const views = usePageViews('generos', 'genres', OPTIONS, DEFAULTS)
  const [picked, setPicked] = useState<GView | null>(null)
  const view: GView = picked && views.enabled.includes(picked) ? picked : (views.enabled[0] ?? 'cards')

  // subgêneros de um gênero excluído saem junto da lista
  const tops = topGenres(raw)
  const all = raw.filter((g) => !g.parentId || tops.some((t) => t.id === g.parentId))
  const words = find.trim().toLocaleLowerCase('pt-BR')
  const pass = (g: Genre) =>
    (filter === 'tudo' || g.appliesTo.includes(filter)) &&
    (!onlyFav || g.favorite || subsOf(all, g.id).some((s) => s.favorite)) &&
    (!words || [g, ...subsOf(all, g.id)].some((x) => x.name.toLocaleLowerCase('pt-BR').includes(words)))
  // “Minha ordem” dos Gêneros (3.14): o ⋮⋮ vale nas visualizações desta página; não muda a ordem em outros lugares
  const order = useMyOrder('generos')
  const visible = order.apply(tops.filter(pass), (g) => g.id)
  // um subgênero escolhido (ex.: vindo de uma ligação) abre a página do gênero dele
  const current = tops.find((g) => g.id === selected) ?? tops.find((t) => all.find((x) => x.id === selected)?.parentId === t.id) ?? null
  const shownDetail = all.find((g) => g.id === detail && (g.id === current?.id || g.parentId === current?.id)) ?? current
  const count = (g: Genre) => genreCount(all, g.id, titles, books, music)
  const toggleFav = (g: Genre) => update.mutate({ id: g.id, patch: { favorite: !g.favorite } })
  const pick = (g: Genre) => {
    setSelected(g.id)
    setDetail(g.id)
  }
  const openTitle = (t: Title) => void navigate({ to: t.kind === 'filme' ? '/assistir/filmes' : '/assistir/series', search: { t: t.id } })
  const openBook = (b: Book) => void navigate({ to: '/biblioteca/livros', search: { b: b.id } })

  const seed = () => {
    let pos = Date.now()
    for (const s of STARTER_GENRES) {
      if (raw.some((g) => !g.parentId && g.name.toLowerCase() === s.name.toLowerCase())) continue
      const appliesTo = appliesFromCode(s.applies)
      const id = insert.mutate({ name: s.name, appliesTo, vibe: [], refs: [], answers: {}, music: [], favorite: false, position: pos++ })
      for (const sub of s.subs) insert.mutate({ name: sub, parentId: id, appliesTo, vibe: [], refs: [], answers: {}, music: [], favorite: false, position: pos++ })
    }
  }

  const genreSheet = (layout: 'table' | 'list', stored: NotionSettings | undefined, onStore: (s: NotionSettings) => void) => (
    <NotionTable
      props="genero"
      label="Gêneros"
      layout={layout}
      stored={stored}
      onStore={onStore}
      rows={visible.flatMap((g) => [g, ...subsOf(all, g.id)])}
      rowKey={(g) => g.id}
      rowStyle={(g) => ({ '--p': genreColor(all, g) }) as React.CSSProperties}
      searchText={(g) => g.name}
      countLabel={(n) => (n === 1 ? '1 gênero' : `${n} gêneros`)}
      columns={[
        textCol<Genre>('name', 'Gênero', (g) => g.name, {
          fixed: true,
          group: undefined,
          filter: undefined,
          cell: (g) => (
            <span className="flex items-center gap-1.5">
              <button type="button" className="pend-title text-left" onClick={() => (setDraft(null), setEditing(g))}>
                {g.name}
              </button>
              <EditPencil title={g.name} onClick={() => (setDraft(null), setEditing(g))} />
            </span>
          ),
        }),
        textCol<Genre>('parent', 'Subgênero de', (g) => (g.parentId ? all.find((x) => x.id === g.parentId)?.name : '')),
        textCol<Genre>('applies', 'Vale para', (g) => g.appliesTo.map((k) => MEDIA_KIND_LABELS[k]).join(', ')),
        textCol<Genre>('filmes', 'Filmes', (g) => count(g).filmes, { group: undefined, filter: undefined }),
        textCol<Genre>('series', 'Séries', (g) => count(g).series, { group: undefined, filter: undefined }),
        textCol<Genre>('livros', 'Livros', (g) => count(g).livros, { group: undefined, filter: undefined }),
        textCol<Genre>('fav', 'Favorito', (g) => (g.favorite ? 'Favorito' : 'Não favorito'), { cell: (g) => <FavButton g={g} onFav={toggleFav} /> }),
      ]}
    />
  )

  return (
    <MyOrderScope order={order}>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <ViewTabs label="Visualização dos gêneros" options={OPTIONS} enabled={views.enabled} value={view} onChange={setPicked} />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ViewsMenu pageLabel="Gêneros" options={OPTIONS} enabled={views.enabled} onToggle={views.toggle} onMove={views.move} />
            <Button size="sm" onClick={() => (setEditing(null), setDraft({ parentId: null }))}>
              <Plus /> Gênero
            </Button>
          </div>
        </div>
        <div className="filter-bar">
          <PillGroup active={filter} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar">
            {(['tudo', 'filme', 'serie', 'livro', 'musica'] as const).map((f) => (
              <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === 'tudo' ? 'Tudo' : MEDIA_KIND_LABELS[f]}
              </button>
            ))}
          </PillGroup>
          <FavFilter on={onlyFav} onChange={setOnlyFav} />
          <SearchBox label="Buscar em Gêneros" value={find} onChange={setFind} />
        </div>

        {current ? (
          <div className="flex flex-col gap-3" style={bg(current)}>
            <button type="button" className="inspo-crumb self-start" onClick={() => (setSelected(null), setDetail(null))}>
              ‹ Todos os gêneros
            </button>
            <div className="genre-capsules" role="group" aria-label={`Subgêneros de ${current.name}`}>
              {[current, ...subsOf(all, current.id)].map((x) => (
                <button key={x.id} type="button" className="genre-capsule" style={bg(x)} aria-pressed={shownDetail?.id === x.id} onClick={() => setDetail(x.id)}>
                  {x.id === current.id ? `${x.name} (geral)` : x.name}
                  {x.favorite ? ' ★' : ''}
                </button>
              ))}
              <button type="button" className="chip chip-dashed" onClick={() => (setEditing(null), setDraft({ parentId: current.id }))}>
                + subgênero
              </button>
            </div>
            {shownDetail && <GenreDetail g={shownDetail} parent={shownDetail.parentId ? current : null} all={all} titles={titles} books={books} onFav={toggleFav} onEdit={() => (setDraft(null), setEditing(shownDetail))} onOpenTitle={openTitle} onOpenBook={openBook} />}
            {shownDetail && (
              <section className="card flex flex-col gap-2" aria-label="Ligações">
                <span className="lab">Ligações</span>
                <LinksPanel me={{ type: 'genero', id: shownDetail.id }} name={`o gênero ${shownDetail.name}`} />
              </section>
            )}
          </div>
        ) : !isOwn(view) ? (
          <ForeignView key={view} id={view} data={NO_DATES} today={today} options={views.optionsOf(view)} setOptions={(p) => views.setOptions(view, p)}
            items={visible.map((g) => ({
              key: g.id, props: { scope: 'genero', id: g.id },
              title: g.name,
              color: g.color ?? 'var(--v-brand)',
              group: { key: g.id, label: g.name, color: g.color ?? 'var(--v-brand)' },
              facts: [{ label: 'Subgêneros', value: String(subsOf(all, g.id).length) }],
              note: g.description ?? null,
              onOpen: () => pick(g),
              onEdit: () => (setDraft(null), setEditing(g)),
            }))} />
        ) : q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : tops.length === 0 ? (
          <div className="card">
            <EmptyState title="Nenhum gênero ainda">
              <p className="m-0">Comece com a lista pronta dos gêneros mais comuns (só os nomes, com os subgêneros) e depois edite, apague ou crie os seus. Ou crie do zero.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button onClick={seed}>Começar com a lista pronta</Button>
                <Button variant="secondary" onClick={() => setDraft({ parentId: null })}>
                  Criar gênero
                </Button>
              </div>
            </EmptyState>
          </div>
        ) : view === 'cards' ? (
          <BlockGrid label="Gêneros" reorder>
            {visible.map((g) => {
              const c = count(g)
              const subs = subsOf(all, g.id)
              const total = c.filmes + c.series + c.livros
              const seen = c.vistos.filmes + c.vistos.series + c.vistos.livros
              const color = genreColor(all, g)
              const kinds = g.appliesTo.map((k) => MEDIA_KIND_LABELS[k].toLowerCase())
              return (
                <BlockCard
                  key={g.id}
                  color={color}
                  kicker={`Gênero${kinds.length ? ` · ${kinds.length > 1 ? `${kinds.slice(0, -1).join(', ')} e ${kinds.at(-1)}` : kinds[0]}` : ''}`}
                  title={g.name}
                  onOpen={() => pick(g)}
                  actions={
                    <>
                      <EditPencil title={g.name} onClick={() => (setDraft(null), setEditing(g))} />
                      <FavButton g={g} onFav={toggleFav} />
                    </>
                  }
                  capsules={subs.slice(0, 4).map((x) => ({ text: x.name, color: x.color ?? color }))}
                  meta={[total ? `${seen} de ${total} ${seen === 1 ? 'visto ou lido' : 'vistos ou lidos'}` : countLine(c, g.appliesTo), c.media ? `média ${fmtRating(c.media)}★` : null, subs.length ? (subs.length > 4 ? `+${subs.length - 4} subgêneros` : null) : 'sem subgêneros'].filter(Boolean).join(' · ')}
                >
                  {total > 0 && (
                    <span className="rich-card-bar" role="img" aria-label={`${seen} de ${total}`}>
                      <i style={{ width: `${(seen / total) * 100}%` }} />
                    </span>
                  )}
                </BlockCard>
              )
            })}
          </BlockGrid>
        ) : view === 'list' && listStyleOf(views.optionsOf('list')) === 'notion' ? (
          <>
            <ListStyleSwitch value="notion" onChange={(v) => views.setOptions('list', { listStyle: v })} />
            {genreSheet('list', views.optionsOf('list').ntl as NotionSettings | undefined, (ntl) => views.setOptions('list', { ntl }))}
          </>
        ) : view === 'list' ? (
          <>
          <ListStyleSwitch value="cor" onChange={(v) => views.setOptions('list', { listStyle: v })} />
          <ColorList label="Árvore de gêneros">
            {visible.map((g) => (
              <Fragment key={g.id}>
                <TreeRow g={g} all={all} count={count(g)} onFav={toggleFav} onEdit={(x) => (setDraft(null), setEditing(x))} />
                {subsOf(all, g.id).map((s) => (
                  <TreeRow key={s.id} sub g={s} all={all} count={count(s)} onFav={toggleFav} onEdit={(x) => (setDraft(null), setEditing(x))} />
                ))}
                <div role="listitem" className="c-row-add">
                  <button type="button" className="genre-sub is-add" onClick={() => (setEditing(null), setDraft({ parentId: g.id }))}>
                    + subgênero de {g.name}
                  </button>
                </div>
              </Fragment>
            ))}
          </ColorList>
          </>
        ) : (
          genreSheet('table', views.optionsOf('table').nt as NotionSettings | undefined, (nt) => views.setOptions('table', { nt }))
        )}
      </div>
      <GenreDialog
        genre={editing}
        draft={draft}
        onOpenChange={(o) => {
          if (!o) {
            setEditing(null)
            setDraft(null)
          }
        }}
      />
    </MyOrderScope>
  )
}

function FavButton({ g, onFav }: { g: Genre; onFav: (g: Genre) => void }) {
  return (
    <button type="button" className={cn('inspo-star', g.favorite && 'is-on')} aria-pressed={g.favorite} aria-label={g.favorite ? `Tirar ${g.name} dos favoritos` : `Favoritar ${g.name}`} onClick={() => onFav(g)}>
      <Star className="h-4 w-4" fill={g.favorite ? 'currentColor' : 'none'} />
    </button>
  )
}

function TreeRow({ g, all, count, onFav, onEdit, sub }: { g: Genre; all: Genre[]; count: ReturnType<typeof genreCount>; onFav: (g: Genre) => void; onEdit: (g: Genre) => void; sub?: boolean }) {
  return (
    <ColorRow
      color={genreColor(all, g)}
      title={g.name}
      className={sub ? 'is-sub' : undefined}
      onOpen={() => onEdit(g)}
      chips={[sub ? 'subgênero' : 'gênero', countLine(count, g.appliesTo)]}
      extra={<FavButton g={g} onFav={onFav} />}
      onEdit={() => onEdit(g)}
    />
  )
}

function GenreDetail({ g, parent, all, titles, books, onFav, onEdit, onOpenTitle, onOpenBook }: { g: Genre; parent: Genre | null; all: Genre[]; titles: Title[]; books: Book[]; onFav: (g: Genre) => void; onEdit: () => void; onOpenTitle: (t: Title) => void; onOpenBook: (b: Book) => void }) {
  const music = useMusicItems()
  const c = genreCount(all, g.id, titles, books, music)
  const linked = [...c.titles].sort((a, b) => (b.finishedOn ?? '').localeCompare(a.finishedOn ?? ''))
  const linkedBooks = [...c.books].sort((a, b) => (b.finishedOn ?? '').localeCompare(a.finishedOn ?? ''))
  return (
    <section className="card flex flex-col gap-3" aria-label={`Sobre ${g.name}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="genre-dot" style={{ '--p': genreColor(all, g) } as React.CSSProperties} aria-hidden="true" />
        <h2 className="m-0 text-2xl font-semibold leading-tight">{parent ? `${parent.name} › ${g.name}` : g.name}</h2>
        <FavButton g={g} onFav={onFav} />
        {g.favorite && <span className="tag">favorito</span>}
        <Button size="sm" variant="ghost" className="ml-auto" onClick={onEdit}>
          <Pencil /> Editar
        </Button>
      </div>
      <p className="m-0 max-w-[80ch] whitespace-pre-line text-sm text-muted">{g.description || 'Sem descrição ainda. Toque em Editar para escrever com as suas palavras.'}</p>
      <div className="grid gap-4 tablet:grid-cols-2">
        <div className="flex flex-col gap-2">
          <ChipRow label="Música que lembra" items={g.music ?? []} icon="♪" />
          <ChipRow label="Exemplos de títulos" items={tagsFromText(g.examples)} />
          <span className="lab">Referências visuais</span>
          {g.refs.length ? (
            <div className="genre-refs">
              {g.refs.map((r, i) => (
                <span key={r.slice(-40) + i} className="genre-ref">
                  <Photo src={r} alt={`Referência ${i + 1}`} />
                </span>
              ))}
            </div>
          ) : (
            <span className="text-xs text-muted">Envie fotos em Editar.</span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <span className="lab">Quanto você já consumiu</span>
          <div className="grid grid-cols-3 gap-2">
            {(['filme', 'serie', 'livro'] as const)
              .filter((k) => g.appliesTo.includes(k))
              .map((k) => {
                const n = k === 'filme' ? c.vistos.filmes : k === 'serie' ? c.vistos.series : c.vistos.livros
                return (
                  <div key={k} className="watch-stat">
                    <b>{n}</b>
                    <span>{k === 'filme' ? (n === 1 ? 'filme visto' : 'filmes vistos') : k === 'serie' ? (n === 1 ? 'série vista' : 'séries vistas') : n === 1 ? 'livro lido' : 'livros lidos'}</span>
                  </div>
                )
              })}
          </div>
          {c.media && <span className="text-xs text-muted">Nota média {fmtRating(c.media)}★</span>}
          <span className="lab">Ligados aqui</span>
          {linked.length || linkedBooks.length ? (
            <div className="flex flex-wrap gap-1.5">
              {linked.slice(0, 30).map((t) => (
                <span key={t.id} className="link-chip-wrap">
                  <button type="button" className="link-chip" onClick={() => onOpenTitle(t)}>
                    <em aria-hidden="true">▶</em> {t.title}
                  </button>
                  <PeekPencil tipo="titulo" id={t.id} title={t.title} />
                </span>
              ))}
              {linkedBooks.slice(0, 30).map((b) => (
                <span key={b.id} className="link-chip-wrap">
                  <button type="button" className="link-chip" onClick={() => onOpenBook(b)}>
                    <em aria-hidden="true">❧</em> {b.title}
                  </button>
                  <PeekPencil tipo="livro" id={b.id} title={b.title} />
                </span>
              ))}
            </div>
          ) : null}
          <span className="text-xs text-muted">Para ligar: na página do filme, da série ou do livro, em Editar informações, escolha o gênero e o subgênero. Ele aparece aqui sozinho.</span>
        </div>
      </div>
      {GENRE_QUESTIONS.some((q) => g.answers?.[q.id]) ? (
        <dl className="genre-answers">
          {GENRE_QUESTIONS.filter((q) => g.answers?.[q.id]).map((q) => (
            <div key={q.id}>
              <dt>{q.q}</dt>
              <dd>{g.answers[q.id]}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="m-0 text-xs text-muted">Em Editar há perguntas para descrever {g.parentId ? 'o subgênero' : 'o gênero'} com as suas palavras (sentimento, cores, cheiro, humor…).</p>
      )}
    </section>
  )
}

function ChipRow({ label, items, icon }: { label: string; items: string[]; icon?: string }) {
  return (
    <>
      <span className="lab">{label}</span>
      {items.length ? (
        <ul className="tag-list" aria-label={label}>
          {items.map((v) => (
            <li key={v} className="tag-chip pr-3">
              {icon && <span aria-hidden="true">{icon}</span>}
              {v}
            </li>
          ))}
        </ul>
      ) : (
        <span className="text-xs text-muted">—</span>
      )}
    </>
  )
}
