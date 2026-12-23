import { Fragment, useState } from 'react'
import { Clapperboard, Music, Pause, Play, Plus, Star } from 'lucide-react'
import { Navigate, useSearch } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Button, EmptyState, PillGroup } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import { MEDIA_KIND_LABELS, type Book, type Genre, type MediaKind, type Title } from '@/domain/entities'
import { appliesFromCode, countLine, familyIds, genreColor, genreCount, isMusicGenre, STARTER_GENRES, subsOf, topGenres } from '@/domain/genres'
import { fmtRating } from '@/domain/watch'
import { cn } from '@/lib/cn'
import { todayISO } from '@/lib/format'
import { SubpageHub } from '../common/SubpageHub'
import { PageHeader } from '../common/PageHeader'
import { ForeignView } from '../catalog/ForeignView'
import { allViewOptions, type AnyView } from '../catalog/options'
import { usePageViews, ViewsMenu, ViewTabs } from '../common/PageViews'
import { GenreDialog, type GenreDraft, type GenreType } from './GenreDialog'
import { NotionTable, textCol, type NotionSettings } from '../common/NotionTable'
import { ListStyleSwitch, listStyleOf } from '../common/ListStyle'
import { ColorList, ColorRow } from '../common/ColorRow'
import { usePeek } from '../item/peek'
import { FavFilter } from '../common/FavFilter'
import { SearchBox } from '../common/SearchBox'
import { EditPencil } from '../common/EditPencil'
import { BlockGrid } from '../common/BlockCard'
import { Disc } from '../music/Disc'
import { useMusic, type PlayRef } from '../music/store'
import { Poster } from '../watch/parts'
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
const SECTIONS: { type: GenreType; title: string; label: string; hint: string }[] = [
  { type: 'midia', title: 'Filmes, séries e livros', label: 'Gêneros de filmes, séries e livros', hint: 'Os gêneros das histórias: valem para o que você assiste e lê.' },
  { type: 'musica', title: 'Música', label: 'Gêneros de música', hint: 'Os gêneros do que você ouve: músicas, álbuns e playlists.' },
]
const typeOf = (g: Genre): GenreType => (isMusicGenre(g) ? 'musica' : 'midia')

/** Gêneros: todos os gêneros e subgêneros, em duas partes: os de filmes, séries e livros, e os de música. Cada um tem a sua página (/ver/genero/…). */
export function GenresPage() {
  const search = useSearch({ strict: false }) as { g?: string }
  // o endereço antigo (?g=) leva para a página do gênero
  if (search.g) return <Navigate to="/ver/$tipo/$id" params={{ tipo: 'genero', id: search.g } as never} replace />
  return <GenresOverview />
}

/** Gêneros › Filmes, Séries e Livros (22/12): só os gêneros das histórias. */
export function GenresMediaPage() {
  return <GenresList type="midia" />
}
/** Gêneros › Músicas (22/12): só os gêneros do que ela ouve. */
export function GenresMusicPage() {
  return <GenresList type="musica" />
}

/** A lista pronta dos gêneros mais comuns (só os nomes), uma vez, sem repetir os que já existem. */
function useSeedGenres(raw: Genre[]) {
  const insert = useInsert('genres')
  return () => {
    let pos = Date.now()
    for (const s of STARTER_GENRES) {
      if (raw.some((g) => !g.parentId && g.name.toLowerCase() === s.name.toLowerCase())) continue
      const appliesTo = appliesFromCode(s.applies)
      const id = insert.mutate({ name: s.name, appliesTo, vibe: [], refs: [], answers: {}, music: [], favorite: false, position: pos++ })
      for (const sub of s.subs) insert.mutate({ name: sub, parentId: id, appliesTo, vibe: [], refs: [], answers: {}, music: [], favorite: false, position: pos++ })
    }
  }
}

/** Gêneros (visão geral, 22/12): as duas partes lado a lado, com os mais vistos e lidos e os mais ouvidos. */
function GenresOverview() {
  const page = pageByKey('generos')!
  const peek = usePeek((x) => x.open)
  const q = useCollection('genres')
  const raw = q.data ?? EMPTY
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const music = useMusicItems()
  const seed = useSeedGenres(raw)
  const [draft, setDraft] = useState<GenreDraft | null>(null)
  const tops = topGenres(raw)
  const all = raw.filter((g) => !g.parentId || tops.some((t) => t.id === g.parentId))
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        {/* 22/12: os cartões das subpáginas no padrão do site (com os números); embaixo, o que mais aparece e os favoritos */}
        <SubpageHub
          parent="generos"
          label="Partes de Gêneros"
          stats={Object.fromEntries(
            SECTIONS.map((sec) => {
              const mine = tops.filter((g) => typeOf(g) === sec.type)
              const subs = all.filter((g) => g.parentId && mine.some((t) => t.id === g.parentId)).length
              const favs = all.filter((g) => g.favorite && typeOf(g) === sec.type).length
              return [sec.type === 'musica' ? 'generos-musica' : 'generos-midia', [{ n: mine.length, label: mine.length === 1 ? 'gênero' : 'gêneros' }, { n: subs, label: subs === 1 ? 'subgênero' : 'subgêneros' }, ...(favs ? [{ n: favs, label: favs === 1 ? 'favorito' : 'favoritos' }] : [])]]
            }),
          )}
        />
        {q.isLoading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !tops.length ? (
          <div className="card">
            <EmptyState title="Nenhum gênero ainda">
              <p className="m-0">Comece com a lista pronta dos gêneros mais comuns (de filmes, séries e livros, e de música; só os nomes, com os subgêneros) e depois edite, apague ou crie os seus. Ou crie do zero.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button onClick={seed}>Começar com a lista pronta</Button>
                <Button variant="secondary" onClick={() => setDraft({ parentId: null, type: 'midia' })}>
                  Criar gênero
                </Button>
                <Button variant="secondary" onClick={() => setDraft({ parentId: null, type: 'musica' })}>
                  Criar gênero de música
                </Button>
              </div>
            </EmptyState>
          </div>
        ) : (
          <>
            {SECTIONS.map((sec) => {
              const isMusic = sec.type === 'musica'
              const mine = tops.filter((g) => typeOf(g) === sec.type)
              if (!mine.length) return null
              const score = (g: Genre) => {
                const c = genreCount(all, g.id, titles, books, music)
                return isMusic ? c.musicas : c.vistos.filmes + c.vistos.series + c.vistos.livros
              }
              const best = mine
                .map((g) => ({ g, n: score(g), subs: subsOf(all, g.id).length }))
                .filter((x) => x.n > 0)
                .sort((a, b) => b.n - a.n)
                .slice(0, 7)
              const favs = all.filter((g) => g.favorite && typeOf(g) === sec.type).slice(0, 8)
              const see = (g: Genre) => peek({ tipo: 'genero', id: g.id })
              const max = best[0]?.n ?? 1
              return (
                <section key={sec.type} className="gx-sec" aria-label={sec.title}>
                  <header className="gx-h">
                    <h2>{isMusic ? 'Mais ouvidos' : 'Mais vistos e lidos'}</h2>
                    {best.length > 1 && <span>{isMusic ? 'músicas e álbuns de cada gênero' : 'quanto maior o bloco, mais você viu ou leu'}</span>}
                  </header>
                  {!best.length ? (
                    <p className="m-0 text-sm text-muted">{isMusic ? 'Quando as músicas tiverem gênero, os mais ouvidos aparecem aqui.' : 'Quando os filmes, séries e livros vistos ou lidos tiverem gênero, os mais vistos aparecem aqui.'}</p>
                  ) : isMusic ? (
                    <ol className="gx-bars">
                      {best.map(({ g, n, subs }) => (
                        <li key={g.id} style={{ '--c': genreColor(all, g) } as React.CSSProperties}>
                          <button type="button" onClick={() => see(g)}>
                            <b>{g.name}</b>
                            <span className="gx-bar" aria-hidden>
                              <i style={{ width: `${(n / max) * 100}%` }} />
                            </span>
                            <small>
                              {n} {n === 1 ? 'música ou álbum' : 'músicas e álbuns'} · {subsLabel(subs)}
                            </small>
                          </button>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <ol className={cn('gx-map', `is-n${best.length}`)}>
                      {best.map(({ g, n, subs }, i) => (
                        <li key={g.id} style={{ '--c': genreColor(all, g) } as React.CSSProperties}>
                          <button type="button" onClick={() => see(g)}>
                            <b>{g.name}</b>
                            <small>
                              {n} {n === 1 ? 'visto ou lido' : 'vistos ou lidos'}
                            </small>
                            <small>{subsLabel(subs)}</small>
                            {i < 3 && <Fan covers={coversOf(all, g, titles, books)} />}
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                  {/* todos os gêneros à mão, com quantos subgêneros cada um tem */}
                  <div className="gx-all">
                    <h3>Todos os gêneros</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {mine.map((g) => (
                        <button key={g.id} type="button" className="chip chip-sm" style={{ '--p': genreColor(all, g) } as React.CSSProperties} onClick={() => see(g)}>
                          {g.name}
                          <small className="text-muted"> · {subsLabel(subsOf(all, g.id).length)}</small>
                        </button>
                      ))}
                    </div>
                  </div>
                  {favs.length > 0 && (
                    <div className="gx-all">
                      <h3>Favoritos</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {favs.map((g) => (
                          <button key={g.id} type="button" className="chip chip-sm" style={{ '--p': genreColor(all, g) } as React.CSSProperties} onClick={() => see(g)}>
                            ★ {g.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )
            })}
          </>
        )}
      </div>
      <GenreDialog genre={null} draft={draft} onOpenChange={(o) => !o && setDraft(null)} />
    </>
  )
}

function GenresList({ type }: { type: GenreType }) {
  const page = pageByKey(type === 'musica' ? 'generos-musica' : 'generos-midia')!
  const today = todayISO()
  const peek = usePeek((x) => x.open)
  const q = useCollection('genres')
  const raw = q.data ?? EMPTY
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const music = useMusicItems()
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const update = useUpdate('genres')
  const seed = useSeedGenres(raw)
  const [filter, setFilter] = useState<Filter>('tudo')
  const [onlyFav, setOnlyFav] = useState(false)
  const [find, setFind] = useState('')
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
    typeOf(g) === type &&
    (filter === 'tudo' || g.appliesTo.includes(filter)) &&
    (!onlyFav || g.favorite || subsOf(all, g.id).some((s) => s.favorite)) &&
    (!words || [g, ...subsOf(all, g.id)].some((x) => x.name.toLocaleLowerCase('pt-BR').includes(words)))
  // “Minha ordem” dos Gêneros (3.14): o ⋮⋮ vale nas visualizações desta página; não muda a ordem em outros lugares
  const order = useMyOrder('generos')
  const visible = order.apply(tops.filter(pass), (g) => g.id)
  const count = (g: Genre) => genreCount(all, g.id, titles, books, music)
  const toggleFav = (g: Genre) => update.mutate({ id: g.id, patch: { favorite: !g.favorite } })
  // abre a paginazinha do gênero; de lá, “Abrir página” leva à página grande
  const pick = (g: Genre) => peek({ tipo: 'genero', id: g.id })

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
              <button type="button" className="pend-title text-left" onClick={() => pick(g)}>
                {g.name}
              </button>
              <EditPencil title={g.name} onClick={() => (setDraft(null), setEditing(g))} />
            </span>
          ),
        }),
        textCol<Genre>('parent', 'Subgênero de', (g) => (g.parentId ? all.find((x) => x.id === g.parentId)?.name : '')),
        textCol<Genre>('tipo', 'Tipo', (g) => (isMusicGenre(g) ? 'Música' : 'Filmes, séries e livros')),
        textCol<Genre>('applies', 'Vale para', (g) => g.appliesTo.map((k) => MEDIA_KIND_LABELS[k]).join(', ')),
        textCol<Genre>('filmes', 'Filmes', (g) => count(g).filmes, { group: undefined, filter: undefined }),
        textCol<Genre>('series', 'Séries', (g) => count(g).series, { group: undefined, filter: undefined }),
        textCol<Genre>('livros', 'Livros', (g) => count(g).livros, { group: undefined, filter: undefined }),
        textCol<Genre>('musicas', 'Músicas', (g) => count(g).musicas, { group: undefined, filter: undefined }),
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
            <Button size="sm" onClick={() => (setEditing(null), setDraft({ parentId: null, type }))}>
              <Plus /> {type === 'musica' ? 'Gênero de música' : 'Gênero'}
            </Button>
          </div>
        </div>
        <div className="filter-bar">
          {type === 'midia' && (
            <PillGroup active={filter} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar">
              {(['tudo', 'filme', 'serie', 'livro'] as const).map((f) => (
                <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f === 'tudo' ? 'Tudo' : MEDIA_KIND_LABELS[f]}
                </button>
              ))}
            </PillGroup>
          )}
          <FavFilter on={onlyFav} onChange={setOnlyFav} />
          <SearchBox label="Buscar em Gêneros" value={find} onChange={setFind} />
        </div>

        {!isOwn(view) ? (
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
        ) : !tops.some((g) => typeOf(g) === type) ? (
          <div className="card">
            <EmptyState title="Nenhum gênero ainda">
              <p className="m-0">Comece com a lista pronta dos gêneros mais comuns (de filmes, séries e livros, e de música; só os nomes, com os subgêneros) e depois edite, apague ou crie os seus. Ou crie do zero.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button onClick={seed}>Começar com a lista pronta</Button>
                <Button variant="secondary" onClick={() => setDraft({ parentId: null, type: 'midia' })}>
                  Criar gênero
                </Button>
                <Button variant="secondary" onClick={() => setDraft({ parentId: null, type: 'musica' })}>
                  Criar gênero de música
                </Button>
              </div>
            </EmptyState>
          </div>
        ) : view === 'cards' ? (
          SECTIONS.filter((sec) => sec.type === type).map((sec) => {
            const list = visible
            if (!list.length && (filter !== 'tudo' || onlyFav || words)) return <p key={sec.type} className="m-0 text-sm text-muted">Nenhum gênero com esses filtros.</p>
            return (
              <section key={sec.type} className="gn-board" aria-label={sec.label}>
                {list.length ? (
                  <BlockGrid label={sec.label} className={cn('gx-grid', type === 'musica' && 'is-music')} reorder>
                    {list.map((g) => {
                      const c = count(g)
                      const subs = subsOf(all, g.id)
                      const isMusic = sec.type === 'musica'
                      const total = isMusic ? 0 : c.filmes + c.series + c.livros
                      const seen = c.vistos.filmes + c.vistos.series + c.vistos.livros
                      const ids = familyIds(all, g.id)
                      const inGenre = (x: { genreIds: string[]; deletedAt?: string | null }) => !x.deletedAt && x.genreIds.some((i) => ids.has(i))
                      const gAlbums = isMusic ? albums.filter(inGenre) : EMPTY
                      const gTracks = isMusic ? tracks.filter(inGenre) : EMPTY
                      return (
                        <GenreCard
                          key={g.id}
                          title={g.name}
                          color={genreColor(all, g)}
                          music={isMusic}
                          covers={isMusic ? [gAlbums.find((a) => a.cover)?.cover ?? null] : coversOf(all, g, titles, books)}
                          subs={subs.map((x) => x.name)}
                          meta={[
                            isMusic
                              ? `${gTracks.length} ${gTracks.length === 1 ? 'música' : 'músicas'} · ${gAlbums.length} ${gAlbums.length === 1 ? 'álbum' : 'álbuns'}`
                              : total
                                ? `${seen} de ${total} ${seen === 1 ? 'visto ou lido' : 'vistos ou lidos'}`
                                : countLine(c, g.appliesTo),
                            c.media && !isMusic ? `média ${fmtRating(c.media)}★` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          bar={total ? seen / total : null}
                          play={gAlbums.find((a) => a.url) ? `album:${gAlbums.find((a) => a.url)!.id}` : gTracks.find((t) => t.url) ? `track:${gTracks.find((t) => t.url)!.id}` : null}
                          onOpen={() => pick(g)}
                          actions={
                            <>
                              <EditPencil title={g.name} onClick={() => (setDraft(null), setEditing(g))} />
                              <FavButton g={g} onFav={toggleFav} />
                            </>
                          }
                        />
                      )
                    })}
                  </BlockGrid>
                ) : (
                  <p className="m-0 text-sm text-muted">{sec.type === 'musica' ? 'Nenhum gênero de música ainda.' : 'Nenhum gênero de filmes, séries e livros ainda.'}</p>
                )}
              </section>
            )
          })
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
                <TreeRow g={g} all={all} count={count(g)} onFav={toggleFav} onOpen={pick} onEdit={(x) => (setDraft(null), setEditing(x))} />
                {subsOf(all, g.id).map((s) => (
                  <TreeRow key={s.id} sub g={s} all={all} count={count(s)} onFav={toggleFav} onOpen={pick} onEdit={(x) => (setDraft(null), setEditing(x))} />
                ))}
                <div role="listitem" className="c-row-add">
                  <button type="button" className="genre-sub is-add" onClick={() => (setEditing(null), setDraft({ parentId: g.id, type: typeOf(g) }))}>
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

const subsLabel = (n: number) => (n === 0 ? 'sem subgêneros' : n === 1 ? '1 subgênero' : `${n} subgêneros`)

type Cover = { src: string | null; title: string }
/** Três capas do gênero: primeiro as que têm imagem e as mais novas. */
function coversOf(all: Genre[], g: Genre, titles: Title[], books: Book[]): Cover[] {
  const ids = familyIds(all, g.id)
  return [...titles.map((t) => ({ x: t, src: t.poster ?? null, done: t.status === 'finalizado' })), ...books.map((b) => ({ x: b, src: b.cover ?? null, done: b.status === 'lido' }))]
    .filter(({ x }) => !x.deletedAt && x.genreIds.some((i) => ids.has(i)))
    .sort((a, b) => Number(!!b.src) - Number(!!a.src) || Number(b.done) - Number(a.done) || b.x.updatedAt.localeCompare(a.x.updatedAt))
    .slice(0, 3)
    .map(({ x, src }) => ({ src, title: x.title }))
}

function Fan({ covers }: { covers: Cover[] }) {
  if (!covers.length) return null
  return (
    <span className="gx-fan" aria-hidden>
      {covers.map((c, i) => (
        <Poster key={i} src={c.src} title={c.title} />
      ))}
    </span>
  )
}

/** O cartão de cada gênero (23/12): três capas dela em cima, ou o disco saindo da capa; embaixo os números, quantos subgêneros e quais. */
function GenreCard({ title, color, music, covers, subs, meta, bar, play, onOpen, actions, lead, itemProps }: {
  title: string
  color: string
  music: boolean
  covers: (Cover | string | null)[]
  subs: string[]
  meta: string
  bar: number | null
  play: string | null
  onOpen: () => void
  actions: React.ReactNode
  lead?: React.ReactNode
  itemProps?: React.HTMLAttributes<HTMLElement> & { 'data-reorder-id'?: string }
}) {
  const { playing, play: start } = useMusic()
  const on = !!play && playing === play
  return (
    <li {...itemProps} className={cn('gx-card', music && 'is-music', itemProps?.className)} style={{ '--c': color } as React.CSSProperties}>
      {lead}
      <button type="button" className="gx-open" onClick={onOpen} aria-label={`Abrir ${title}`}>
        {music ? (
          <Disc cover={covers[0] as string | null} color={color} glyph={<Music />} spin={on} />
        ) : (
          <span className="gx-top" aria-hidden>
            {covers.length ? (covers as Cover[]).map((c, i) => <Poster key={i} src={c.src} title={c.title} />) : <Clapperboard className="gx-none" />}
          </span>
        )}
        <span className="gx-name">{title}</span>
      </button>
      <span className="gx-acts">{actions}</span>
      <div className="gx-body">
        <small>{meta}</small>
        {bar !== null && (
          <span className="gx-prog" aria-hidden>
            <i style={{ width: `${bar * 100}%` }} />
          </span>
        )}
        <b className="gx-subs">{subsLabel(subs.length)}</b>
        {subs.length > 0 && (
          <span className="gx-chips">
            {subs.slice(0, 4).map((x) => (
              <span key={x}>{x}</span>
            ))}
            {subs.length > 4 && <span>+{subs.length - 4}</span>}
          </span>
        )}
        {play && (
          <button type="button" className="gx-play" aria-pressed={on} onClick={() => start(play as PlayRef)}>
            {on ? <Pause aria-hidden /> : <Play aria-hidden />} {on ? 'Tocando' : 'Tocar o gênero'}
          </button>
        )}
      </div>
    </li>
  )
}

function FavButton({ g, onFav }: { g: Genre; onFav: (g: Genre) => void }) {
  return (
    <button type="button" className={cn('inspo-star', g.favorite && 'is-on')} aria-pressed={g.favorite} aria-label={g.favorite ? `Tirar ${g.name} dos favoritos` : `Favoritar ${g.name}`} onClick={() => onFav(g)}>
      <Star className="h-4 w-4" fill={g.favorite ? 'currentColor' : 'none'} />
    </button>
  )
}

function TreeRow({ g, all, count, onFav, onOpen, onEdit, sub }: { g: Genre; all: Genre[]; count: ReturnType<typeof genreCount>; onFav: (g: Genre) => void; onOpen: (g: Genre) => void; onEdit: (g: Genre) => void; sub?: boolean }) {
  return (
    <ColorRow
      color={genreColor(all, g)}
      title={g.name}
      className={sub ? 'is-sub' : undefined}
      onOpen={() => onOpen(g)}
      chips={[sub ? 'subgênero' : isMusicGenre(g) ? 'gênero de música' : 'gênero', countLine(count, isMusicGenre(g) ? ['musica'] : g.appliesTo)]}
      extra={<FavButton g={g} onFav={onFav} />}
      onEdit={() => onEdit(g)}
    />
  )
}
